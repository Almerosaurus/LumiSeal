import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Database } from './types.ts';

const DEFAULT_DATA_FILE = fileURLToPath(
  new URL('./data/lumiseal.json', import.meta.url)
);

const MAX_SESSIONS_PER_USER = 50;
const MAX_MESSAGES_PER_SESSION = 200;
const MAX_OUTBOX_ITEMS = 100;
const COMPLETED_PARTNER_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

/** Resolves the persistent JSON store path, ignoring blank env strings. */
export function resolveDataFilePath(
  filePath?: string,
  envValue: string | undefined = process.env.LUMISEAL_DATA_FILE
): string {
  const configuredPath = filePath?.trim() || envValue?.trim();
  return resolve(configuredPath || DEFAULT_DATA_FILE);
}

function emptyDatabase(): Database {
  return {
    version: 1,
    users: [],
    accessTokens: [],
    refreshTokens: [],
    sessions: [],
    apiKeys: [],
    partnerSessions: [],
    ruasCertificationOutbox: [],
  };
}

function timestamp(value: unknown): number {
  if (typeof value !== 'string') return Number.POSITIVE_INFINITY;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

/**
 * Applies bounded retention while preserving accounts and active work.
 * This runs on startup and before every durable write.
 */
export function compactDatabase(data: Database): Database {
  const now = Date.now();
  const compacted = structuredClone(data);
  compacted.accessTokens = compacted.accessTokens.filter(
    (record) => timestamp(record.expiresAt) > now
  );
  compacted.refreshTokens = compacted.refreshTokens.filter(
    (record) => !record.revokedAt && timestamp(record.expiresAt) > now
  );

  const sessionsByUser = new Map<string, Database['sessions']>();
  for (const record of compacted.sessions) {
    const records = sessionsByUser.get(record.userId) ?? [];
    records.push(record);
    sessionsByUser.set(record.userId, records);
  }
  compacted.sessions = Array.from(sessionsByUser.values()).flatMap((records) =>
    records
      .sort((a, b) => b.session.createdAt.localeCompare(a.session.createdAt))
      .slice(0, MAX_SESSIONS_PER_USER)
      .map((record) => ({
        ...record,
        session: {
          ...record.session,
          messages: record.session.messages.slice(-MAX_MESSAGES_PER_SESSION),
        },
      }))
  );

  compacted.partnerSessions = compacted.partnerSessions.filter((record) => {
    if (record.status === 'pending') return true;
    const updatedAt = timestamp(record.updatedAt || record.createdAt);
    return now - updatedAt < COMPLETED_PARTNER_RETENTION_MS;
  });

  compacted.ruasCertificationOutbox = compacted.ruasCertificationOutbox
    .sort((a, b) =>
      (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
    )
    .slice(0, MAX_OUTBOX_ITEMS);

  return compacted;
}

export class JsonStore {
  private readonly filePath: string;
  private data: Database | undefined;
  private loading: Promise<void> | undefined;
  private queue: Promise<void> = Promise.resolve();

  constructor(filePath?: string) {
    this.filePath = resolveDataFilePath(filePath);
  }

  async read<T>(reader: (data: Database) => T): Promise<T> {
    await this.queue;
    await this.load();
    return reader(this.data as Database);
  }

  mutate<T>(mutator: (data: Database) => T | Promise<T>): Promise<T> {
    const operation = this.queue.then(async () => {
      await this.load();
      const draft = compactDatabase(this.data as Database);
      const result = await mutator(draft);
      const compacted = compactDatabase(draft);
      await this.persist(compacted);
      this.data = compacted;
      return result;
    });

    this.queue = operation.then(
      () => undefined,
      () => undefined
    );
    return operation;
  }

  private async load(): Promise<void> {
    if (this.data) return;
    if (this.loading) return this.loading;

    this.loading = (async () => {
      try {
        const raw = await readFile(this.filePath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<Database>;
        if (
          parsed.version !== 1 ||
          !Array.isArray(parsed.users) ||
          !Array.isArray(parsed.accessTokens) ||
          !Array.isArray(parsed.refreshTokens) ||
          !Array.isArray(parsed.sessions) ||
          (parsed.apiKeys !== undefined && !Array.isArray(parsed.apiKeys)) ||
          (parsed.partnerSessions !== undefined &&
            !Array.isArray(parsed.partnerSessions)) ||
          (parsed.ruasCertificationOutbox !== undefined &&
            !Array.isArray(parsed.ruasCertificationOutbox))
        ) {
          throw new Error('Invalid LumiSeal data file.');
        }
        const nextData: Database = {
          version: 1,
          users: parsed.users,
          accessTokens: parsed.accessTokens,
          refreshTokens: parsed.refreshTokens,
          sessions: parsed.sessions,
          apiKeys: parsed.apiKeys ?? [],
          partnerSessions: parsed.partnerSessions ?? [],
          ruasCertificationOutbox: parsed.ruasCertificationOutbox ?? [],
        };
        const compacted = compactDatabase(nextData);
        if (raw !== JSON.stringify(compacted)) {
          await this.persist(compacted);
        }
        this.data = compacted;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        this.data = emptyDatabase();
      }
    })();

    try {
      await this.loading;
    } finally {
      this.loading = undefined;
    }
  }

  private async persist(data: Database): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporaryPath, JSON.stringify(data), {
        encoding: 'utf8',
        mode: 0o600,
      });
      await rename(temporaryPath, this.filePath);
    } catch (error) {
      try {
        await unlink(temporaryPath);
      } catch {
        // Preserve the original storage error.
      }
      throw error;
    }
  }
}
