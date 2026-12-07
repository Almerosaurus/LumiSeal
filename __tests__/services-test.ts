import { ApiError, postJson } from '@/services/apiClient';
import { AssessmentService } from '@/services/assessmentService';
import { StudentService } from '@/services/studentService';
import {
  makeAssessment,
  makeSession,
  makeUserMessage,
} from '../test-utils/fixtures';

jest.mock('@/services/apiClient', () => ({
  ...jest.requireActual('@/services/apiClient'),
  postJson: jest.fn(),
}));

const mockedPostJson = postJson as jest.MockedFunction<typeof postJson>;

async function resolveAfterDelay<T>(promise: Promise<T>): Promise<T> {
  await jest.advanceTimersByTimeAsync(2_000);
  return promise;
}

describe('student and assessment services', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockedPostJson.mockReset();
    mockedPostJson.mockRejectedValue(new ApiError('network', 'Offline'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test('uses a validated production student reply and sends only the API DTO', async () => {
    const session = makeSession();
    mockedPostJson.mockResolvedValue({
      text: 'Boleh beri contoh?',
      replyType: 'ask-example',
    });

    const reply = await StudentService.reply(session, []);

    expect(reply).toEqual({
      text: 'Boleh beri contoh?',
      replyType: 'ask-example',
    });
    expect(mockedPostJson).toHaveBeenCalledWith(
      '/student/reply',
      {
        session: {
          id: session.id,
          topic: session.topic,
          objectives: session.objectives,
          difficulty: session.difficulty,
        },
        messages: [],
      },
      { validate: expect.any(Function) }
    );
  });

  test('uses a validated production assessment', async () => {
    const assessment = makeAssessment(91);
    mockedPostJson.mockResolvedValue(assessment);

    await expect(
      AssessmentService.evaluate(makeSession(), [])
    ).resolves.toEqual(assessment);
    expect(mockedPostJson).toHaveBeenCalledWith(
      '/assessment/evaluate',
      expect.any(Object),
      { validate: expect.any(Function) }
    );
  });

  test('does not hide client or auth errors behind local fallback', async () => {
    mockedPostJson.mockRejectedValue(
      new ApiError('http', 'Payload tidak valid', 400)
    );

    await expect(StudentService.reply(makeSession(), [])).rejects.toMatchObject({
      kind: 'http',
      status: 400,
    });
  });

  test('reports when network fallback is used', async () => {
    const onFallback = jest.fn();
    const promise = StudentService.reply(makeSession(), [], onFallback);
    await resolveAfterDelay(promise);
    expect(onFallback).toHaveBeenCalledWith(
      expect.stringContaining('Respons lokal digunakan')
    );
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
