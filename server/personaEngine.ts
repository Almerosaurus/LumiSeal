import type {
  Assessment,
  ChatMessage,
  LearningSession,
  ReplyType,
  StudentReply,
} from './types.ts';

const EXAMPLE_KEYWORDS = [
  'contoh',
  'misal',
  'misalnya',
  'seperti',
  'ibarat',
  'umpama',
  'analoginya',
  'kasus',
];

const PHRASE_POOLS: Record<ReplyType, ((topic: string) => string)[]> = {
  clarify: [
    (topic) =>
      `Hmm, aku masih agak bingung di bagian awalnya soal ${topic}. Boleh jelasin lagi dengan kata-kata yang lebih sederhana?`,
    () =>
      'Aku pengin pastikan aku nggak salah tangkap. Maksudnya bagian inti dari penjelasanmu barusan itu apa ya?',
    (topic) =>
      `Kalau aku baru pertama kali dengar tentang ${topic}, istilah terpenting yang perlu aku tahu dulu apa?`,
  ],
  'ask-example': [
    (topic) =>
      `Aku mulai kebayang nih, tapi boleh kasih satu contoh nyata tentang ${topic} di kehidupan sehari-hari?`,
    () =>
      'Biar makin nempel di kepalaku, kira-kira analogi atau contoh konkret dari konsep ini seperti apa ya?',
    () =>
      'Kalau dipakai di situasi nyata, bagian mana yang paling kelihatan cara kerjanya?',
  ],
  'probe-deeper': [
    () =>
      'Wah, menarik! Tapi kenapa hal itu bisa terjadi seperti itu ya, bukan sebaliknya?',
    (topic) =>
      `Kalau ada satu kondisi yang berubah dalam ${topic}, kira-kira apa dampaknya ke hasil akhirnya?`,
    () =>
      'Hubungan antara bagian yang tadi kamu sebut sama langkah berikutnya gimana sih?',
  ],
  'check-understanding': [
    () =>
      'Jadi kalau aku simpulkan, inti prosesnya berjalan berurutan dari penyebab ke akibatnya, betul begitu?',
    (topic) =>
      `Menurut kamu, bagian mana dari ${topic} yang paling sering bikin orang salah paham?`,
    () =>
      'Apakah konsep ini selalu berlaku di semua kondisi, atau ada pengecualiannya juga?',
  ],
  'wrap-up': [
    (topic) =>
      `Makasih banyak sudah sabar jelasin ${topic}! Ada satu hal penting lagi yang menurutmu wajib aku ingat sebelum kita akhiri?`,
    () =>
      'Penjelasanmu bikin aku jauh lebih paham sekarang. Kalau dirangkum dalam satu kalimat kunci, intinya apa nih?',
  ],
};

function hasExampleKeyword(text: string): boolean {
  const lower = text.toLowerCase();
  return EXAMPLE_KEYWORDS.some((kw) => lower.includes(kw));
}

function chooseReplyType(
  userMessages: ChatMessage[],
  lastUserText: string
): ReplyType {
  const trimmed = lastUserText.trim();
  const turnCount = userMessages.length;
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;

  if (wordCount < 10) return 'clarify';
  if (!hasExampleKeyword(trimmed) && turnCount % 2 === 1) return 'ask-example';
  if (turnCount >= 5) return 'wrap-up';
  if (turnCount >= 3) return 'check-understanding';
  return 'probe-deeper';
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

async function tryGeminiReply(
  session: Pick<LearningSession, 'topic' | 'objectives' | 'difficulty'>,
  messages: ChatMessage[]
): Promise<StudentReply | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const historyText = messages
    .map((m) => `${m.sender === 'user' ? 'Pengajar' : 'Lumi'}: ${m.text}`)
    .join('\n');

  const prompt = [
    'Kamu adalah Lumi, murid anjing laut yang penasaran dan hangat.',
    'Kamu BUKAN tutor: jangan pernah menggurui atau memberi jawaban benar.',
    'Balas dalam Bahasa Indonesia singkat (1-3 kalimat) dan ajukan TEPAT SATU pertanyaan terfokus.',
    `Topik: ${session.topic}`,
    `Tujuan belajar: ${session.objectives}`,
    `Tingkat kesulitan: ${session.difficulty}`,
    historyText ? `Riwayat percakapan:\n${historyText}` : 'Belum ada percakapan, sapa pengajar terlebih dahulu.',
  ].join('\n');

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) return null;

    const userMessages = messages.filter((m) => m.sender === 'user');
    const lastText = userMessages[userMessages.length - 1]?.text ?? '';
    return {
      text,
      replyType:
        userMessages.length === 0
          ? 'clarify'
          : chooseReplyType(userMessages, lastText),
    };
  } catch {
    return null;
  }
}

export async function generateStudentReply(
  session: Pick<LearningSession, 'topic' | 'objectives' | 'difficulty'>,
  messages: ChatMessage[]
): Promise<StudentReply> {
  const llmReply = await tryGeminiReply(session, messages);
  if (llmReply) return llmReply;

  const userMessages = messages.filter((m) => m.sender === 'user');
  if (userMessages.length === 0) {
    return {
      replyType: 'clarify',
      text: `Halo! Aku Lumi. Aku penasaran banget belajar tentang "${session.topic}". Boleh mulai jelasin konsep dasarnya dulu?`,
    };
  }

  const lastUserMessage = userMessages[userMessages.length - 1];
  const replyType = chooseReplyType(userMessages, lastUserMessage.text);
  const seed = userMessages.length + lastUserMessage.text.length;
  const pool = PHRASE_POOLS[replyType];
  const text = pool[Math.abs(seed) % pool.length](session.topic);

  return { text, replyType };
}

export async function evaluateTranscript(
  session: Pick<LearningSession, 'topic' | 'objectives' | 'difficulty'>,
  messages: ChatMessage[]
): Promise<Assessment> {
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
