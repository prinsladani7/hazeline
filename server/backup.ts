import fs from 'node:fs/promises';
import path from 'node:path';
import { serverConfig } from './config.js';
import { getDatabaseStatus } from './supabaseStore.js';

const LOCAL_DB_PATH = path.resolve(process.cwd(), 'data', 'hazeline-db.json');
const BACKUP_DIR = path.resolve(process.cwd(), 'data', 'backups');

export interface BackupResult {
  filename: string;
  date: string;
  bytes: number;
  dailyRows: number;
  hourlyRows: number;
  prunedOldBackups: number;
}

/**
 * Writes a daily JSON snapshot of stored weather/smog data and enforces backup retention.
 */
export async function createDailyBackupSnapshot(): Promise<BackupResult> {
  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const date = new Date().toISOString().slice(0, 10);
  const filename = `hazeline-backup-${date}.json`;
  const targetPath = path.join(BACKUP_DIR, filename);

  let localData: unknown = { daily: {}, hourly: {}, cities: {} };
  try {
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    localData = JSON.parse(raw);
  } catch {
    // Empty initial DB
  }

  const dbStatus = await getDatabaseStatus();
  const payload = JSON.stringify(
    {
      backedUpAt: new Date().toISOString(),
      databaseStatus: dbStatus,
      snapshot: localData,
    },
    null,
    2,
  );

  await fs.writeFile(targetPath, payload, 'utf8');

  // Prune backups older than retention window
  const files = await fs.readdir(BACKUP_DIR);
  const cutoffMs =
    Date.now() - serverConfig.backupRetentionDays * 86_400_000;
  let pruned = 0;

  for (const file of files) {
    if (!file.startsWith('hazeline-backup-') || !file.endsWith('.json')) continue;
    const full = path.join(BACKUP_DIR, file);
    const stat = await fs.stat(full);
    if (stat.mtimeMs < cutoffMs) {
      await fs.unlink(full);
      pruned += 1;
    }
  }

  return {
    filename,
    date,
    bytes: Buffer.byteLength(payload, 'utf8'),
    dailyRows: dbStatus.storedDailyRows,
    hourlyRows: dbStatus.storedHourlyRows,
    prunedOldBackups: pruned,
  };
}

/**
 * Schedules automated daily backups (non-blocking unref timer).
 */
export function scheduleDailyBackups(): NodeJS.Timeout {
  void createDailyBackupSnapshot().catch((err) => {
    console.warn('[HazeLine] Initial daily backup skipped:', err);
  });

  const timer = setInterval(() => {
    void createDailyBackupSnapshot()
      .then((res) => {
        console.log(
          `[HazeLine] Daily backup created: ${res.filename} (${res.dailyRows} days, ${res.hourlyRows} hours)`,
        );
      })
      .catch((err) => {
        console.warn('[HazeLine] Daily backup failed:', err);
      });
  }, 24 * 60 * 60 * 1000);

  timer.unref();
  return timer;
}

