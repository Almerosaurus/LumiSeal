import { AssessmentService, StudentService } from '@/services';
import { getApiBaseUrl, postJson } from '@/services/apiClient';
import {
  createMockAssessment,
  createMockMessage,
  createMockSession,
} from '../test-utils/fixtures';

describe('API client and domain services', () => {
  const originalFetch = globalThis.fetch;
  const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    delete process.env.EXPO_PUBLIC_API_URL;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_API_URL;
    } else {
      process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
    }
    jest.restoreAllMocks();
  });

  it('resolves default and configured API base URL without trailing slashes', () => {
    expect(getApiBaseUrl()).toBe('https://navyseal.stei.site/api');
    process.env.EXPO_PUBLIC_API_URL = 'https://example.com/api///';
    expect(getApiBaseUrl()).toBe('https://example.com/api');
  });

  it('posts JSON payload and throws on non-OK HTTP status', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    }) as unknown as typeof fetch;

    const result = await postJson<{ ok: boolean }>('/health', { ping: 1 });
    expect(result).toEqual({ ok: true });

    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 400,
    }) as unknown as typeof fetch;

    await expect(postJson('/student/reply', {})).rejects.toThrow('HTTP 400');
  });

  it('returns API reply from StudentService when fetch succeeds', async () => {
    const apiReply = { text: 'Bisa kasih contoh nyata?', replyType: 'ask-example' };
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => apiReply,
    }) as unknown as typeof fetch;

    const reply = await StudentService.reply(createMockSession(), []);
    expect(reply).toEqual(apiReply);
  });

  it('falls back to local StudentService reply when API fails', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

    const session = createMockSession({ topic: 'Fotosintesis' });
    const opening = await StudentService.reply(session, []);
    expect(opening.replyType).toBe('clarify');
    expect(opening.text).toContain('Fotosintesis');

    const followUp = await StudentService.reply(session, [
      createMockMessage({ text: 'Singkat saja' }),
    ]);
    expect(followUp.replyType).toBe('clarify');
    expect(followUp.text.length).toBeGreaterThan(0);
  });

  it('selects ask-example, probe-deeper, check-understanding, and wrap-up reply types in local fallback', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'));
    const session = createMockSession({ topic: 'Fotosintesis' });
    const longNoExample =
      'Fotosintesis mengubah energi cahaya matahari menjadi glukosa dan oksigen di dalam kloroplas daun hijau.';
    const longWithExample =
      'Fotosintesis mengubah cahaya menjadi glukosa, misalnya pada daun bayam yang terkena sinar matahari pagi.';

    const askExample = await StudentService.reply(session, [
      createMockMessage({ id: 'm1', text: longNoExample }),
    ]);
    expect(askExample.replyType).toBe('ask-example');

    const probeDeeper = await StudentService.reply(session, [
      createMockMessage({ id: 'm1', text: longWithExample }),
      createMockMessage({ id: 'm2', text: longWithExample }),
    ]);
    expect(probeDeeper.replyType).toBe('probe-deeper');

    const checkUnderstanding = await StudentService.reply(session, [
      createMockMessage({ id: 'm1', text: longWithExample }),
      createMockMessage({ id: 'm2', text: longWithExample }),
      createMockMessage({ id: 'm3', text: longWithExample }),
    ]);
    expect(checkUnderstanding.replyType).toBe('check-understanding');

    const wrapUp = await StudentService.reply(session, [
      createMockMessage({ id: 'm1', text: longWithExample }),
      createMockMessage({ id: 'm2', text: longWithExample }),
      createMockMessage({ id: 'm3', text: longWithExample }),
      createMockMessage({ id: 'm4', text: longWithExample }),
      createMockMessage({ id: 'm5', text: longWithExample }),
    ]);
    expect(wrapUp.replyType).toBe('wrap-up');
  });

  it('returns API evaluation from AssessmentService when fetch succeeds and falls back locally on failure', async () => {
    const apiAssessment = createMockAssessment({ overall: 91 });
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => apiAssessment,
    }) as unknown as typeof fetch;

    const session = createMockSession();
    const messages = [createMockMessage()];

    const remoteResult = await AssessmentService.evaluate(session, messages);
    expect(remoteResult).toEqual(apiAssessment);

    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'));
    const fallbackResult = await AssessmentService.evaluate(session, messages);
    expect(fallbackResult.overall).toBeGreaterThanOrEqual(0);
    expect(fallbackResult.overall).toBeLessThanOrEqual(100);
    expect(fallbackResult.recommendations.length).toBeGreaterThan(0);
  });

  it('reports empty-transcript misconception in local AssessmentService fallback', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Offline'));
    const result = await AssessmentService.evaluate(createMockSession(), []);
    expect(result.misconceptions).toContain(
      'Belum ada penjelasan yang disampaikan selama sesi berlangsung.'
    );
    expect(result.recommendations.length).toBeGreaterThan(0);
  });
});
