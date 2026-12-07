// The public demo: a separate copy of the app (DEMO_MODE=1, its own database) with three shared
//   test accounts anyone can try in one click. The school's real accounts live in another copy and
//   are never reachable from here.
// Shared accounts can be changed by whoever is using them (a teacher can lower the student's limit,
//   IT can turn an account off), so every "Try as ..." click puts that account back as it started.
//   What can't be undone that way (password, email, deleting the account) is refused in server.ts.
import { auth } from "./auth.ts";
import { db } from "./db.ts";

export const DEMO_MODE = process.env.DEMO_MODE === "1";
export const DEMO_PASSWORD = (process.env.DEMO_PASSWORD ?? "").trim();
// On the real site: the demo's address, so /about can link to it. Empty = no demo section.
export const DEMO_URL = (process.env.DEMO_URL ?? "").trim().replace(/\/$/, "");

export const DEMO_ACCOUNTS = {
  student: { email: "student@demo.test", name: "Demo Student", role: "student", dailyLimit: 50 },
  teacher: { email: "teacher@demo.test", name: "Demo Teacher", role: "teacher", dailyLimit: 30 },
  it: { email: "it@demo.test", name: "Demo IT", role: "it", dailyLimit: 30 },
} as const;
export type DemoRole = keyof typeof DEMO_ACCOUNTS;
export const isDemoRole = (r: string): r is DemoRole => Object.hasOwn(DEMO_ACCOUNTS, r);

const demoEmails = new Set<string>(Object.values(DEMO_ACCOUNTS).map((a) => a.email));
export const isDemoAccount = (email?: string | null): boolean => DEMO_MODE && !!email && demoEmails.has(email);

// Create the account if it is missing, then put it back as it started.
export async function resetDemoAccount(role: DemoRole): Promise<void> {
  const a = DEMO_ACCOUNTS[role];
  if (!db.prepare(`SELECT id FROM "user" WHERE email = ?`).get(a.email)) {
    await auth.api.signUpEmail({ body: { name: a.name, email: a.email, password: DEMO_PASSWORD, level: "A1", lang: "en" } as never });
  }
  db.prepare(`UPDATE "user" SET name = ?, role = ?, status = 'approved', level = 'A1', dailyLimit = ? WHERE email = ?`)
    .run(a.name, a.role, a.dailyLimit, a.email);
}

export async function seedDemo(): Promise<void> {
  if (!DEMO_MODE) return;
  if (DEMO_PASSWORD.length < 8) throw new Error("DEMO_MODE=1 needs DEMO_PASSWORD (8 characters or more)");
  for (const role of Object.keys(DEMO_ACCOUNTS) as DemoRole[]) await resetDemoAccount(role);
}
