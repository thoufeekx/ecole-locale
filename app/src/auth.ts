// The front-door lock: accounts, passwords and sessions, by Better Auth (MIT).
// We never handle passwords ourselves. We add five fields to each account:
//   role   student | teacher | it      (set by us, never by the person signing up)
//   status pending | approved | rejected (a teacher approves students)
//   level  A1 | A2 | B1 | B2           (chosen at sign-up, the teacher can change it)
//   lang   en | fr                     (interface language)
//   dailyLimit                          (questions per day, set by the teacher)
import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { getMigrations } from "better-auth/db/migration";
import { timingSafeEqual } from "node:crypto";
import { db } from "./db.ts";

const baseURL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const teacherEmail = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
const itEmail = (process.env.IT_EMAIL ?? "").trim().toLowerCase();
// On a public address an email alone proves nothing (we send no confirmation emails), so the
//   teacher and IT accounts can only be created with the secret sign-up code: /signup?code=...
const staffCode = (process.env.STAFF_SIGNUP_CODE ?? "").trim();
function codeOk(given: unknown): boolean {
  if (!staffCode) return true; // local use, no code set
  const a = Buffer.from(String(given ?? "")), b = Buffer.from(staffCode);
  return a.length === b.length && timingSafeEqual(a, b);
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
          const email = u.email.toLowerCase();
          const level = (LEVELS as readonly string[]).includes(u.level ?? "") ? u.level : "A1";
          const lang = u.lang === "fr" ? "fr" : "en";
          const isStaff = (teacherEmail && email === teacherEmail) || (itEmail && email === itEmail);
          if (isStaff && !codeOk((ctx?.body as { code?: unknown } | undefined)?.code))
            throw new APIError("FORBIDDEN", { message: "This email needs the staff sign-up link." });
          if (teacherEmail && email === teacherEmail)
            return { data: { ...u, level, lang, role: "teacher", status: "approved" } };
          if (itEmail && email === itEmail)
            return { data: { ...u, level, lang, role: "it", status: "approved" } };
          return { data: { ...u, level, lang, role: "student", status: "pending" } };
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
  role: "student" | "teacher" | "it"; status: "pending" | "approved" | "rejected";
  level: Level; lang: Lang; dailyLimit: number;
};

// Who is this request from? null when nobody is signed in.
export async function currentPerson(headers: Headers): Promise<Person | null> {
  const session = await auth.api.getSession({ headers });
  return session ? (session.user as unknown as Person) : null;
}
