import { copyFile, readFile, rename, writeFile } from 'node:fs/promises';
import { compactDatabase, resolveDataFilePath } from './store.ts';
import type { Database } from './types.ts';

const dataFile = resolveDataFilePath();
const backupSuffix = `.backup-${Date.now()}.json`;
const backupFile = /\.json$/i.test(dataFile)
  ? dataFile.replace(/\.json$/i, backupSuffix)
  : `${dataFile}${backupSuffix}`;
const temporaryFile = `${dataFile}.${process.pid}.compact.tmp`;

try {
  const raw = await readFile(dataFile, 'utf8');
  const parsed = JSON.parse(raw) as Database;
  const compacted = compactDatabase(parsed);

  await copyFile(dataFile, backupFile);
  await writeFile(temporaryFile, JSON.stringify(compacted), 'utf8');
  await rename(temporaryFile, dataFile);

  const before = Buffer.byteLength(raw);
  const after = Buffer.byteLength(JSON.stringify(compacted));
  console.log(`Backup created: ${backupFile}`);
  console.log(`Compacted ${dataFile}: ${before} -> ${after} bytes`);
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
    console.log(`No data file found at ${dataFile}; nothing to compact.`);
  } else {
    throw error;
  }
}
