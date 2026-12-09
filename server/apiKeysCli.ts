import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildUsage,
  generateApiKeyRecord,
  publicApiKey,
} from './apiKeys.ts';
import { JsonStore } from './store.ts';

export interface CliIo {
  stdout: (line: string) => void;
  stderr: (line: string) => void;
}

const DEFAULT_IO: CliIo = {
  stdout: (line) => console.log(line),
  stderr: (line) => console.error(line),
};

function takeFlagValue(
  args: string[],
  index: number,
  flag: string
): { value: string; nextIndex: number } {
  const next = args[index + 1];
  if (next === undefined || next.startsWith('--')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return { value: next, nextIndex: index + 1 };
}

function usageHelp(): string {
  return [
    'Usage:',
    '  npm run api-key -- create --name "<Partner Name>" [--quota 1000] [--data-file <path>]',
    '  npm run api-key -- list [--data-file <path>]',
    '  npm run api-key -- revoke <keyId> [--data-file <path>]',
  ].join('\n');
}

/** Executes the LumiSeal API key management CLI command and returns a process exit code. */
export async function runApiKeysCli(
  argv: string[],
  io: CliIo = DEFAULT_IO
): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === '--help' || command === '-h') {
    io.stdout(usageHelp());
    return 0;
  }

  let dataFile: string | undefined;
  let name: string | undefined;
  let quota = 1000;
  const positional: string[] = [];

  try {
    for (let i = 0; i < rest.length; i += 1) {
      const token = rest[i];
      if (token === '--data-file') {
        const res = takeFlagValue(rest, i, '--data-file');
        dataFile = res.value;
        i = res.nextIndex;
      } else if (token === '--name') {
        const res = takeFlagValue(rest, i, '--name');
        name = res.value;
        i = res.nextIndex;
      } else if (token === '--quota') {
        const res = takeFlagValue(rest, i, '--quota');
        const parsed = Number(res.value);
        if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100_000) {
          throw new Error('--quota must be an integer between 1 and 100000.');
        }
        quota = parsed;
        i = res.nextIndex;
      } else if (token.startsWith('--')) {
        throw new Error(`Unknown flag: ${token}`);
      } else {
        positional.push(token);
      }
    }

    const store = new JsonStore(dataFile);

    if (command === 'create') {
      const cleanName = (name ?? positional[0] ?? '').trim();
      if (cleanName.length < 2 || cleanName.length > 100) {
        throw new Error(
          '--name is required and must be between 2 and 100 characters.'
        );
      }
      const { record, created } = generateApiKeyRecord({
        name: cleanName,
        dailyQuota: quota,
      });
      await store.mutate((data) => {
        data.apiKeys.push(record);
      });

      io.stdout(`Created API key for "${created.name}"`);
      io.stdout(`ID:             ${created.id}`);
      io.stdout(`Prefix:         ${created.keyPrefix}`);
      io.stdout(`Daily Quota:    ${created.dailyQuota}`);
      io.stdout(`API Key:        ${created.apiKey}`);
      io.stdout(`Webhook Secret: ${created.webhookSecret}`);
      io.stdout('Save API Key and Webhook Secret now; they will not be shown again.');
      return 0;
    }

    if (command === 'list') {
      const keys = await store.read((data) =>
        data.apiKeys.map((record) => ({
          ...publicApiKey(record),
          usage: buildUsage(record),
        }))
      );
      if (keys.length === 0) {
        io.stdout('No API keys found.');
        return 0;
      }
      for (const item of keys) {
        const status = item.active ? 'active' : `revoked (${item.revokedAt})`;
        io.stdout(
          `${item.id} | ${item.name} | ${item.keyPrefix}... | ${status} | today ${item.usage.usedToday}/${item.dailyQuota} | total ${item.totalRequests}`
        );
      }
      return 0;
    }

    if (command === 'revoke') {
      const keyId = (positional[0] ?? '').trim();
      if (!keyId) {
        throw new Error('Key ID is required: revoke <keyId>');
      }
      const revoked = await store.mutate((data) => {
        const target = data.apiKeys.find((item) => item.id === keyId);
        if (!target) return null;
        if (!target.revokedAt) {
          target.revokedAt = new Date().toISOString();
        }
        return publicApiKey(target);
      });
      if (!revoked) {
        io.stderr(`API key not found: ${keyId}`);
        return 1;
      }
      io.stdout(`Revoked API key ${revoked.id} (${revoked.name}).`);
      return 0;
    }

    throw new Error(`Unknown command: ${command}`);
  } catch (error) {
    io.stderr(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

const isMain =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  void runApiKeysCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
