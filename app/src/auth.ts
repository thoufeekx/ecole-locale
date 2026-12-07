// The front-door lock: accounts, passwords and sessions, by Better Auth (MIT).
// We never handle passwords ourselves. We add five fields to each account:
//   role   student | teacher | it      (set by us: staff need the institution code)
//   status pending | approved | rejected | disabled (teacher approves students; IT can disable anyone)
//   level  A1 | A2 | B1 | B2           (chosen at sign-up, the teacher can change it)
//   lang   en | fr                     (interface language)
//   dailyLimit                          (questions per day, set by the teacher)
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { getMigrations } from "better-auth/db/migration";
import { timingSafeEqual } from "node:crypto";
import { db } from "./db.ts";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
// Staff accounts are created with an institution code, one per role, set by the school in .env.
//   Teacher code -> teacher account, approved at once. IT code -> IT account, approved at once.
//   No code -> student account, waiting for a teacher's approval.
//   An email alone proves nothing on a public site (we send no confirmation emails), so the code is the proof.
const CODES = { teacher: (process.env.TEACHER_CODE ?? "").trim(), it: (process.env.IT_CODE ?? "").trim() };
function codeMatches(role: "teacher" | "it", given: unknown): boolean {
  const want = CODES[role];
  if (!want) return false; // no code set = staff sign-up closed for that role
  const a = Buffer.from(String(given ?? "").trim()), b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}
// Guessing guard: 5 wrong codes from one address = locked out for 15 minutes. Kept in memory only.
const fails = new Map<string, { n: number; until: number }>();
const LOCK_AFTER = 5, LOCK_MS = 15 * 60 * 1000;
export function clientIp(h?: Headers | null): string {
  return h?.get("x-client-ip") || h?.get("cf-connecting-ip") || "local";
}
function lockedOut(ip: string): boolean {
  const f = fails.get(ip);
  if (!f) return false;
  if (f.until && Date.now() > f.until) { fails.delete(ip); return false; }
  return f.n >= LOCK_AFTER;
}
function recordFail(ip: string): void {
  const f = fails.get(ip) ?? { n: 0, until: 0 };
  f.n += 1;
  if (f.n >= LOCK_AFTER) f.until = Date.now() + LOCK_MS;
  fails.set(ip, f);
}

export const LEVELS = ["A1", "A2", "B1", "B2"] as const;
export type Level = (typeof LEVELS)[number];
export type Lang = "en" | "fr";

export const auth = betterAuth({
  database: db,
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL,
  // The public address, plus localhost for checks on the machine itself.
  trustedOrigins: [...new Set([baseURL, "http://localhost:3000"])],
  // Behind the tunnel every request comes from Cloudflare: read the visitor's real address
  //   (set by our Worker, which the app insists on, see server.ts) so rate limits are per person.
  advanced: { ipAddress: { ipAddressHeaders: ["x-client-ip", "cf-connecting-ip"] } },
  emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
  // Slow down password guessing: on always, not only in production mode. Sign-in and sign-up get
  //   Better Auth's own stricter limits on top (a few tries per 10 seconds per address).
  rateLimit: { enabled: true, window: 60, max: 100, storage: "memory" },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "student", input: false },
      status: { type: "string", defaultValue: "pending", input: false },
      level: { type: "string", defaultValue: "A1", input: true },
      lang: { type: "string", defaultValue: "en", input: true },
      dailyLimit: { type: "number", defaultValue: 30, input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // Decide the role here, on the server: a person can't make themselves a teacher.
        before: async (user, ctx) => {
          const u = user as typeof user & { level?: string; lang?: string };
          const level = (LEVELS as readonly string[]).includes(u.level ?? "") ? u.level : "A1";
          const lang = u.lang === "fr" ? "fr" : "en";
          const body = (ctx?.body ?? {}) as { accountType?: unknown; code?: unknown };
          const type = body.accountType === "teacher" || body.accountType === "it" ? body.accountType : "student";
          if (type === "student") return { data: { ...u, level, lang, role: "student", status: "pending" } };
          const ip = clientIp(ctx?.headers ?? ctx?.request?.headers);
          // (Refused attempts are counted in server.ts: a count written here would be undone along with the sign-up.)
          if (lockedOut(ip)) {
            throw new APIError("TOO_MANY_REQUESTS", { message: "Too many wrong codes. Try again in 15 minutes." });
          }
          if (!codeMatches(type, body.code)) {
            recordFail(ip);
            throw new APIError("FORBIDDEN", { message: "That institution code is not right." });
          }
          return { data: { ...u, level, lang, role: type, status: "approved" } };
        },
      },
    },
  },
});

// Create or update Better Auth's tables at start-up (safe to run every time).
export async function migrate(): Promise<void> {
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
}

export type Person = {
  id: string; name: string; email: string;
  role: "student" | "teacher" | "it"; status: "pending" | "approved" | "rejected" | "disabled";
  level: Level; lang: Lang; dailyLimit: number;
};

// Who is this request from? null when nobody is signed in.
export async function currentPerson(headers: Headers): Promise<Person | null> {
  const session = await auth.api.getSession({ headers });
  return session ? (session.user as unknown as Person) : null;
}
