import type {
  ChatMessage,
  LearningSession,
  LumiPersonaStyle,
  ReplyType,
  StudentReply,
} from '@/types';
import {
  postJson,
  shouldUseLocalFallback,
  toSessionRequest,
} from './apiClient';
import { parseStudentReply } from './validators';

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

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickFromPool(
  pool: ((topic: string) => string)[],
  seed: number,
  topic: string
): string {
  const index = Math.abs(seed) % pool.length;
  return pool[index](topic);
}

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

  if (wordCount < 10) {
    return 'clarify';
  }
  if (!hasExampleKeyword(trimmed) && turnCount % 2 === 1) {
    return 'ask-example';
  }
  if (turnCount >= 5) {
    return 'wrap-up';
  }
  if (turnCount >= 3) {
    return 'check-understanding';
  }
  return 'probe-deeper';
}

const PERSONA_OPENERS: Record<LumiPersonaStyle, (topic: string) => string> = {
  curious: (topic) =>
    `Halo! Aku Lumi. Aku penasaran banget belajar tentang "${topic}". Boleh mulai jelasin konsep dasarnya dulu?`,
  socratic: (topic) =>
    `Hai! Aku Lumi dengan mode Sokratis. Soal "${topic}", menurutmu prinsip dasar apa yang menjadi fondasi utamanya dan mengapa?`,
  supportive: (topic) =>
    `Halo! Senang sekali belajar "${topic}" bersamamu hari ini. Santai saja, boleh mulai dari gambaran besarnya dulu ya!`,
  'exam-prep': (topic) =>
    `Siap menguji pemahaman "${topic}"! Coba jelaskan definisi intinya secara ringkas dan tepat seperti menjawab soal ujian.`,
};

const PERSONA_SUFFIX: Record<LumiPersonaStyle, string> = {
  curious: '',
  socratic: ' Jelaskan alasan sebab-akibatnya juga ya!',
  supportive: ' Kamu sudah di jalur yang bagus—lanjutkan pelan-pelan!',
  'exam-prep': ' Sertakan syarat atau batas berlakunya juga bila ada.',
};

async function localFallbackReply(
  session: LearningSession,
  messages: ChatMessage[]
): Promise<StudentReply> {
  const userMessages = messages.filter((m) => m.sender === 'user');
  const waitMs = 650 + ((userMessages.length * 137) % 450);
  await delay(waitMs);
  const style: LumiPersonaStyle = session.personaStyle ?? 'curious';

  if (userMessages.length === 0) {
    return {
      replyType: 'clarify',
      text: PERSONA_OPENERS[style](session.topic),
    };
  }

  const lastUserMessage = userMessages[userMessages.length - 1];
  const replyType = chooseReplyType(userMessages, lastUserMessage.text);
  const seed = userMessages.length + lastUserMessage.text.length;
  const baseText = pickFromPool(PHRASE_POOLS[replyType], seed, session.topic);
  const suffix = style === 'curious' ? '' : PERSONA_SUFFIX[style];

  return { text: `${baseText}${suffix}`, replyType };
}

export const StudentService = {
  async reply(
    session: LearningSession,
    messages: ChatMessage[],
    onFallback?: (message: string) => void
  ): Promise<StudentReply> {
    try {
      return await postJson<StudentReply>(
        '/student/reply',
        toSessionRequest(session, messages),
        { validate: parseStudentReply }
      );
    } catch (error) {
      if (!shouldUseLocalFallback(error)) throw error;
      onFallback?.(
        'API LumiSeal tidak tersedia. Respons lokal digunakan dan perubahan akan disinkronkan kembali.'
      );
      return localFallbackReply(session, messages);
    }
  },
};
