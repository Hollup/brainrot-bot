import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'processed.db');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  _db = new Database(DB_PATH);

  _db.exec(`
    CREATE TABLE IF NOT EXISTS processed_mentions (
      mention_id TEXT PRIMARY KEY,
      processed_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS processed_parents (
      parent_id TEXT PRIMARY KEY,
      reply_tweet_id TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_counts (
      date TEXT PRIMARY KEY,
      count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  return _db;
}

export function getParentReply(parentId: string): string | null {
  const row = getDb()
    .prepare('SELECT reply_tweet_id FROM processed_parents WHERE parent_id = ?')
    .get(parentId) as { reply_tweet_id: string } | undefined;
  return row?.reply_tweet_id ?? null;
}

export function saveParentReply(parentId: string, replyTweetId: string): void {
  getDb()
    .prepare(
      'INSERT OR IGNORE INTO processed_parents (parent_id, reply_tweet_id, created_at) VALUES (?, ?, ?)'
    )
    .run(parentId, replyTweetId, Date.now());
}

export function hasMention(mentionId: string): boolean {
  const db = getDb();
  const row = db.prepare('SELECT 1 FROM processed_mentions WHERE mention_id = ?').get(mentionId);
  return !!row;
}

export function saveMention(mentionId: string): void {
  getDb()
    .prepare('INSERT OR IGNORE INTO processed_mentions (mention_id, processed_at) VALUES (?, ?)')
    .run(mentionId, Date.now());
}

export function getDailyCount(): number {
  const date = new Date().toISOString().slice(0, 10);
  const row = getDb()
    .prepare('SELECT count FROM daily_counts WHERE date = ?')
    .get(date) as { count: number } | undefined;
  return row?.count ?? 0;
}

export function incrementDailyCount(): void {
  const date = new Date().toISOString().slice(0, 10);
  getDb().prepare(`
    INSERT INTO daily_counts (date, count) VALUES (?, 1)
    ON CONFLICT(date) DO UPDATE SET count = count + 1
  `).run(date);
}

export function getMeta(key: string): string | null {
  const row = getDb()
    .prepare('SELECT value FROM meta WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row?.value ?? null;
}

export function setMeta(key: string, value: string): void {
  getDb().prepare(`
    INSERT INTO meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}
