import { AssessmentService } from '@/services/assessmentService';
import { StudentService } from '@/services/studentService';
import { makeSession, makeUserMessage } from '../test-utils/fixtures';

async function resolveAfterDelay<T>(promise: Promise<T>): Promise<T> {
  await jest.advanceTimersByTimeAsync(2_000);
  return promise;
}

describe('prototype services', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('student starts with a topic-specific clarification', async () => {
    const session = makeSession({ topic: 'Hukum Ohm' });

    const reply = await resolveAfterDelay(StudentService.reply(session, []));

    expect(reply.replyType).toBe('clarify');
    expect(reply.text).toContain('Hukum Ohm');
  });

  test('student requests an example after a substantial first explanation', async () => {
    const session = makeSession();
    const message = makeUserMessage(
      'Fotosintesis mengubah energi cahaya menjadi energi kimia melalui serangkaian reaksi di dalam daun tumbuhan hijau.'
    );

    const reply = await resolveAfterDelay(StudentService.reply(session, [message]));

    expect(reply.replyType).toBe('ask-example');
  });

  test('student wraps up after five detailed explanations with examples', async () => {
    const session = makeSession();
    const messages = Array.from({ length: 5 }, (_, index) =>
      makeUserMessage(
        `Penjelasan nomor ${index + 1} memakai contoh konkret agar hubungan cahaya dan klorofil dapat dipahami dengan jelas.`,
        `user-${index}`
      )
    );

    const reply = await resolveAfterDelay(StudentService.reply(session, messages));

    expect(reply.replyType).toBe('wrap-up');
  });

  test('assessment reports when no explanation was supplied', async () => {
    const session = makeSession();

    const result = await resolveAfterDelay(
      AssessmentService.evaluate(session, [])
    );

    expect(result.misconceptions).toContain(
      'Belum ada penjelasan yang disampaikan selama sesi berlangsung.'
    );
    expect(result.overall).toBeGreaterThanOrEqual(0);
    expect(result.overall).toBeLessThanOrEqual(100);
  });

  test('detailed relevant explanations score above a very short answer', async () => {
    const session = makeSession();
    const detailedMessages = Array.from({ length: 3 }, (_, index) =>
      makeUserMessage(
        `Contoh ${index + 1}: cahaya ditangkap klorofil lalu membantu tumbuhan membentuk glukosa dan melepaskan oksigen melalui proses yang saling berhubungan.`,
        `detailed-${index}`
      )
    );

    const detailedPromise = AssessmentService.evaluate(session, detailedMessages);
    const briefPromise = AssessmentService.evaluate(session, [
      makeUserMessage('Tumbuhan membuat makanan.'),
    ]);
    const [detailed, brief] = await resolveAfterDelay(
      Promise.all([detailedPromise, briefPromise])
    );

    expect(detailed.overall).toBeGreaterThan(brief.overall);
    expect(detailed.conceptualAccuracy).toBeGreaterThan(brief.conceptualAccuracy);
  });
});
