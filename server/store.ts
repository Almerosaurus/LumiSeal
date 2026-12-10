import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { Database } from './types.ts';

const DEFAULT_DATA_FILE = fileURLToPath(
  new URL('./data/lumiseal.json', import.meta.url)
);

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
  };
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
      const draft = structuredClone(this.data as Database);
      const result = await mutator(draft);
      await this.persist(draft);
      this.data = draft;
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
            !Array.isArray(parsed.partnerSessions))
        ) {
          throw new Error('Invalid LumiSeal data file.');
        }
        const users = parsed.users.map((user) => {
          const nextUser = { ...user };
          delete (nextUser as unknown as Record<string, unknown>).ruasUserId;
          return nextUser;
        });
        const sessions = parsed.sessions.map((record) => {
          const nextSession = { ...record.session };
          delete (nextSession as unknown as Record<string, unknown>).ruasCertification;
          delete (nextSession as unknown as Record<string, unknown>).ruasCertificationPending;
          return {
            ...record,
            session: nextSession,
          };
        });
        this.data = {
          version: 1,
          users,
          accessTokens: parsed.accessTokens,
          refreshTokens: parsed.refreshTokens,
          sessions,
          apiKeys: parsed.apiKeys ?? [],
          partnerSessions: parsed.partnerSessions ?? [],
        };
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
      await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, {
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
