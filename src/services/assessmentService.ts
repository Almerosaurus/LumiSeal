import type { Assessment, ChatMessage, LearningSession } from '@/types';
import {
  postJson,
  shouldUseLocalFallback,
  toSessionRequest,
} from './apiClient';
import { parseAssessment } from './validators';

export interface IAssessmentService {
  evaluate(
    session: LearningSession,
    messages: ChatMessage[],
    onFallback?: (message: string) => void
  ): Promise<Assessment>;
}

const EXAMPLE_KEYWORDS = [
  'contoh',
  'misal',
  'misalnya',
  'seperti',
  'ibarat',
  'umpama',
  'kasus',
];

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function localFallbackEvaluate(
  session: LearningSession,
  messages: ChatMessage[]
): Promise<Assessment> {
  await delay(700);

  const userMessages = messages.filter((m) => m.sender === 'user');
  const combinedText = userMessages.map((m) => m.text).join(' ').trim();
  const totalWords = combinedText ? combinedText.split(/\s+/).length : 0;
  const lowerText = combinedText.toLowerCase();

  const exampleHits = EXAMPLE_KEYWORDS.filter((kw) =>
    lowerText.includes(kw)
  ).length;

  const objectiveWords = session.objectives
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 4);
  const matchedObjectives = objectiveWords.filter((w) =>
    lowerText.includes(w)
  ).length;
  const objectiveRatio =
    objectiveWords.length > 0 ? matchedObjectives / objectiveWords.length : 0.5;

  const conceptualAccuracy = clampScore(
    45 + Math.min(30, userMessages.length * 7) + objectiveRatio * 22
  );
  const completeness = clampScore(
    35 + Math.min(35, totalWords * 0.45) + objectiveRatio * 25
  );
  const clarity = clampScore(
    48 + Math.min(32, userMessages.length * 6) + (totalWords >= 25 ? 12 : 4)
  );
  const useOfExamples = clampScore(
    35 + exampleHits * 18 + (userMessages.length >= 2 ? 12 : 0)
  );

  const overall = clampScore(
    (conceptualAccuracy + completeness + clarity + useOfExamples) / 4
  );

  const misconceptions: string[] = [];
  if (userMessages.length === 0) {
    misconceptions.push(
      'Belum ada penjelasan yang disampaikan selama sesi berlangsung.'
    );
  } else {
    if (totalWords < 18) {
      misconceptions.push(
        `Penjelasan tentang ${session.topic} masih terlalu singkat sehingga hubungan sebab-akibat antarbagian belum terlihat jelas.`
      );
    }
    if (objectiveWords.length > 0 && objectiveRatio < 0.25) {
      misconceptions.push(
        `Sebagian poin inti pada tujuan belajar ${session.topic} belum terhubung dalam alur penjelasan.`
      );
    }
  }

  const conceptsToImprove: string[] = [];
  if (completeness < 70) {
    conceptsToImprove.push(
      `Cakupan poin pada tujuan belajar "${session.topic}" masih bisa diperdalam.`
    );
  }
  if (useOfExamples < 70) {
    conceptsToImprove.push(
      'Penggunaan contoh konkret atau analogi sehari-hari untuk memperjelas konsep.'
    );
  }
  if (conceptsToImprove.length === 0) {
    conceptsToImprove.push(
      'Menghubungkan konsep utama dengan kasus lanjutan atau pengecualian.'
    );
  }

  const recommendations: string[] = [];
  if (overall >= 80) {
    recommendations.push(
      'Penjelasan sudah terstruktur, jelas, dan mudah dipahami. Pertahankan alur penjelasan bertahap seperti ini.'
    );
  } else if (overall >= 60) {
    recommendations.push(
      'Alur penjelasan sudah cukup baik. Tambahkan satu contoh nyata di setiap poin utama agar makin kuat.'
    );
  } else {
    recommendations.push(
      'Mulailah dengan menjelaskan definisi inti dalam 1-2 kalimat sederhana, lalu lengkapi dengan contoh sederhana.'
    );
  }

  return {
    overall,
    conceptualAccuracy,
    completeness,
    clarity,
    useOfExamples,
    misconceptions,
    conceptsToImprove,
    recommendations,
  };
}

export const AssessmentService: IAssessmentService = {
  async evaluate(
    session: LearningSession,
    messages: ChatMessage[],
    onFallback?: (message: string) => void
  ): Promise<Assessment> {
    try {
      return await postJson<Assessment>(
        '/assessment/evaluate',
        toSessionRequest(session, messages),
        { validate: parseAssessment }
      );
    } catch (error) {
      if (!shouldUseLocalFallback(error)) throw error;
      onFallback?.(
        'API penilaian tidak tersedia. Penilaian lokal digunakan dan sesi akan disinkronkan kembali.'
      );
      return localFallbackEvaluate(session, messages);
    }
  },
};
