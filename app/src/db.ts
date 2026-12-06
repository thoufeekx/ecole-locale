// The reservation book: one SQLite file on the data volume.
// Better Auth creates and owns its own tables (user, session, account, verification).
// This file owns only what is ours: one row per tutor answer (for limits and cost),
// and which lessons each student finished. Question and answer texts are never stored.
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";

const dataDir = process.env.DATA_DIR ?? "/data";
mkdirSync(dataDir, { recursive: true });

export const db = new Database(`${dataDir}/ecole.db`);
db.pragma("journal_mode = WAL");   // readers never wait for a writer
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS answer (
    id                INTEGER PRIMARY KEY,
    user_id           TEXT    NOT NULL,
    level             TEXT    NOT NULL,              -- A1, A2, B1, B2 at the time of the question
    lesson_id         TEXT,                          -- the lesson it was asked in, if any
    created_at        TEXT    NOT NULL DEFAULT (datetime('now')),
    prompt_tokens     INTEGER NOT NULL,
    completion_tokens INTEGER NOT NULL,
    cost_usd          REAL    NOT NULL,              -- as Otari counted it
    ms                INTEGER NOT NULL               -- how long the student waited
  );
  CREATE INDEX IF NOT EXISTS answer_user_day ON answer (user_id, created_at);

  -- Traffic for the IT page: counts per day and kind, nothing else (no addresses, no names).
  --   kinds: page, signin, signin_fail, signup, bad_code
  CREATE TABLE IF NOT EXISTS traffic (
    day  TEXT    NOT NULL,
    kind TEXT    NOT NULL,
    n    INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, kind)
  );

  CREATE TABLE IF NOT EXISTS lesson_done (
    user_id   TEXT NOT NULL,
    lesson_id TEXT NOT NULL,
    done_at   TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, lesson_id)
  );
`);

// How many questions a student asked today (for the daily limit).
export function questionsToday(userId: string): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM answer WHERE user_id = ? AND created_at >= date('now')`)
    .get(userId) as { n: number };
  return row.n;
}

// Save one answer after Otari returns it.
export function saveAnswer(a: {
  userId: string; level: string; lessonId: string | null;
  promptTokens: number; completionTokens: number; costUsd: number; ms: number;
}): void {
  db.prepare(
    `INSERT INTO answer (user_id, level, lesson_id, prompt_tokens, completion_tokens, cost_usd, ms)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(a.userId, a.level, a.lessonId, a.promptTokens, a.completionTokens, a.costUsd, a.ms);
}

// Lessons: mark one finished, and list what a student finished.
export function markLessonDone(userId: string, lessonId: string): void {
  db.prepare(`INSERT OR IGNORE INTO lesson_done (user_id, lesson_id) VALUES (?, ?)`).run(userId, lessonId);
}

export function lessonsDone(userId: string): Set<string> {
  const rows = db.prepare(`SELECT lesson_id FROM lesson_done WHERE user_id = ?`).all(userId) as { lesson_id: string }[];
  return new Set(rows.map((r) => r.lesson_id));
}

const bump = db.prepare(`INSERT INTO traffic (day, kind, n) VALUES (date('now'), ?, 1)
  ON CONFLICT (day, kind) DO UPDATE SET n = n + 1`);
export function countTraffic(kind: "page" | "signin" | "signin_fail" | "signup" | "bad_code"): void {
  bump.run(kind);
}
