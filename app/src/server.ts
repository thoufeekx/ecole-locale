// The maître d': every request comes here first and is sent to the right table.
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { readFileSync } from "node:fs";
import { auth, currentPerson, migrate, LEVELS, type Lang, type Level, type Person } from "./auth.ts";
import { countTraffic, db, lessonsDone, markLessonDone, questionsToday, saveAnswer } from "./db.ts";
import { lessonById, lessonsFor } from "./curriculum.ts";
import { askTutor, type Turn } from "./otari.ts";
import { DEMO_ACCOUNTS, DEMO_MODE, DEMO_PASSWORD, isDemoAccount, isDemoRole, resetDemoAccount, seedDemo } from "./demo.ts";
import { About, Disabled, Landing, LessonPage, Settings, SignIn, SignUp, StudentHome, System, Teacher, Waiting, type AccountRow, type RecentAnswer, type StudentRow, type TrafficDay } from "./pages.tsx";

await migrate();
await seedDemo(); // demo copy only: the three shared test accounts
const app = new Hono<{ Variables: { person: Person | null; lang: Lang } }>();

// Browser safety rules on every page: only our own scripts, styles and forms; no framing;
//   no referrer sent to other sites; HTTPS only. (One CSS file, one JS file, no outside requests: see pages.tsx.)
app.use("*", secureHeaders({
  contentSecurityPolicy: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"], imgSrc: ["'self'", "data:"],
    connectSrc: ["'self'"], formAction: ["'self'"], frameAncestors: ["'none'"], baseUri: ["'none'"], objectSrc: ["'none'"],
  },
  referrerPolicy: "same-origin",   // our own pages only (the language switch returns you to the same page)
  xFrameOptions: "DENY",
}));

// Public traffic must come through our Worker on the public address (deploy/worker.js).
//   Anything that reached us through Cloudflare (it adds cf-ray) without the Worker's key gets a 404,
//   so the tunnel's hidden origin name can't be used as a back door. Local requests are not affected.
const PROXY_KEY = process.env.PROXY_KEY ?? "";
app.use("*", async (c, next) => {
  if (PROXY_KEY && c.req.header("cf-ray") && c.req.header("x-proxy-key") !== PROXY_KEY) return c.text("Not found", 404);
  await next();
});

// The door lock's own routes (sign-up, sign-in, sign-out).
//   We count sign-ins, failed sign-ins and sign-ups for the IT page (counts only).
app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const path = c.req.path;
  // Demo copy: a shared test account may sign in and out, nothing else (no new password, email or deletion),
  //   so it keeps working for the next visitor.
  if (DEMO_MODE && c.req.method === "POST" && !/\/(sign-in\/email|sign-up\/email|sign-out)$/.test(path)) {
    const p = await currentPerson(c.req.raw.headers);
    if (p && isDemoAccount(p.email)) return c.json({ message: "This is a shared demo account: it can't be changed." }, 403);
  }
  const res = await auth.handler(c.req.raw);
  if (c.req.method === "POST" && path.endsWith("/sign-in/email")) countTraffic(res.ok ? "signin" : "signin_fail");
  if (c.req.method === "POST" && path.endsWith("/sign-up/email")) {
    if (res.ok) countTraffic("signup");
    // Wrong or locked-out institution codes. Counted here, after Better Auth has rolled back the sign-up.
    else if (res.status === 403 || (res.status === 429 && (await res.clone().text()).includes("wrong codes"))) countTraffic("bad_code");
  }
  return res;
});

app.use("/static/*", async (c, next) => { await next(); c.header("Cache-Control", "public, max-age=31536000, immutable"); });
app.use("/static/*", serveStatic({ root: "./web", rewriteRequestPath: (p) => p.replace(/^\/static/, "") }));
app.get("/health", (c) => c.text("ok"));

// Our own forms only accept posts from our own pages.
app.use("*", csrf({ origin: [...new Set([process.env.BETTER_AUTH_URL ?? "http://localhost:3000", "http://localhost:3000"])] }));

// Who is this, and which language? (a signed-in person's choice wins over the cookie)
app.use("*", async (c, next) => {
  const person = await currentPerson(c.req.raw.headers);
  c.set("person", person);
  c.set("lang", (person?.lang ?? getCookie(c, "lang")) === "fr" ? "fr" : "en");
  if (c.req.method === "GET") countTraffic("page");
  // A disabled account sees one page and can do nothing else (it can still switch language).
  if (person?.status === "disabled" && c.req.path !== "/lang") return c.html(Disabled({ lang: c.get("lang"), person }), 403);
  await next();
});

app.post("/lang", async (c) => {
  const lang: Lang = (await c.req.parseBody()).lang === "fr" ? "fr" : "en";
  setCookie(c, "lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "Lax" });
  const person = c.get("person");
  if (person) db.prepare(`UPDATE "user" SET lang = ? WHERE id = ?`).run(lang, person.id);
  return c.redirect(c.req.header("referer") ?? "/");
});

// Send each person to their own home.
app.get("/", (c) => {
  const p = c.get("person");
  if (!p) return c.html(Landing({ lang: c.get("lang") }));
  if (p.role === "teacher") return c.redirect("/teacher");
  if (p.role === "it") return c.redirect("/system");
  return c.redirect("/learn");
});
app.get("/about", (c) => c.html(About({ lang: c.get("lang"), person: c.get("person") })));
app.get("/signup", (c) => c.html(SignUp({ lang: c.get("lang"), as: c.req.query("as") })));
app.get("/signin", (c) => c.html(SignIn({ lang: c.get("lang") })));

// Demo copy only: "Try as a student / teacher / IT" signs you in to that shared account in one click,
//   after putting the account back as it started (someone before you may have changed it).
app.get("/demo/:role", async (c) => {
  const role = c.req.param("role");
  if (!DEMO_MODE || !isDemoRole(role)) return c.notFound();
  await resetDemoAccount(role);
  const res = await auth.api.signInEmail({ body: { email: DEMO_ACCOUNTS[role].email, password: DEMO_PASSWORD }, headers: c.req.raw.headers, asResponse: true });
  if (!res.ok) return c.text("The demo sign-in did not work. Try again in a minute.", 503);
  countTraffic("signin");
  const headers = new Headers({ Location: role === "student" ? "/learn/a1-1" : "/" });
  for (const cookie of res.headers.getSetCookie()) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 302, headers });
});

// ---------- settings (everyone signed in) ----------
app.get("/settings", (c) => {
  const p = c.get("person");
  if (!p) return c.redirect("/signin");
  return c.html(Settings({ lang: c.get("lang"), person: p, saved: c.req.query("saved") === "1" }));
});
app.post("/settings", async (c) => {
  const p = c.get("person");
  if (!p) return c.redirect("/signin");
  const form = await c.req.parseBody();
  const lang: Lang = form.lang === "fr" ? "fr" : "en";
  setCookie(c, "lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "Lax" });
  db.prepare(`UPDATE "user" SET lang = ? WHERE id = ?`).run(lang, p.id);
  // Students choose their own level (what they study); staff have no level.
  if (p.role === "student" && (LEVELS as readonly string[]).includes(String(form.level)))
    db.prepare(`UPDATE "user" SET level = ? WHERE id = ? AND role = 'student'`).run(String(form.level), p.id);
  return c.redirect("/settings?saved=1");
});

// ---------- students ----------
function student(c: { get: (k: "person") => Person | null }): Person | null {
  const p = c.get("person");
  return p && p.role === "student" ? p : null;
}

app.get("/learn", (c) => {
  const p = student(c);
  if (!p) return c.redirect("/");
  if (p.status !== "approved") return c.html(Waiting({ lang: c.get("lang"), person: p }));
  return c.html(StudentHome({ lang: c.get("lang"), person: p, lessons: lessonsFor(p.level), done: lessonsDone(p.id), used: questionsToday(p.id) }));
});

app.get("/learn/:id", (c) => {
  const p = student(c);
  if (!p) return c.redirect("/");
  if (p.status !== "approved") return c.redirect("/learn");
  const id = c.req.param("id");
  const lesson = id === "practice" ? undefined : lessonById(id);
  if (id !== "practice" && !lesson) return c.notFound();
  const done = lessonsDone(p.id);
  return c.html(LessonPage({ lang: c.get("lang"), person: p, lesson, isDone: lesson ? done.has(lesson.id) : false, used: questionsToday(p.id), lessons: lessonsFor(p.level), done }));
});

app.post("/learn/:id/done", (c) => {
  const p = student(c);
  const lesson = lessonById(c.req.param("id"));
  if (p && p.status === "approved" && lesson) markLessonDone(p.id, lesson.id);
  return c.redirect(`/learn/${c.req.param("id")}`);
});

app.post("/api/ask", async (c) => {
  const p = student(c);
  if (!p || p.status !== "approved") return c.json({ error: "forbidden" }, 403);
  const used = questionsToday(p.id);
  if (used >= p.dailyLimit) return c.json({ error: "limit", used }, 429);
  const body = await c.req.json<{ question?: string; lessonId?: string; history?: Turn[] }>();
  const question = (body.question ?? "").trim().slice(0, 800);
  if (!question) return c.json({ error: "empty" }, 400);
  const lesson = body.lessonId ? lessonById(body.lessonId) : undefined;
  const history = (body.history ?? [])
    .filter((h) => (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
    .map((h) => ({ role: h.role, content: h.content.slice(0, 1500) }));
  try {
    const a = await askTutor({ userId: p.id, level: p.level, lesson, history, question });
    saveAnswer({ userId: p.id, level: p.level, lessonId: lesson?.id ?? null, promptTokens: a.promptTokens, completionTokens: a.completionTokens, costUsd: a.costUsd, ms: a.ms });
    return c.json({ answer: a.text, seconds: Math.round(a.ms / 100) / 10, used: used + 1 });
  } catch (err) {
    console.error("ask failed:", (err as Error).message);
    return c.json({ error: "tutor" }, 502);
  }
});

// ---------- teacher ----------
function teacher(c: { get: (k: "person") => Person | null }): Person | null {
  const p = c.get("person");
  return p && p.role === "teacher" ? p : null;
}

app.get("/teacher", (c) => {
  const p = teacher(c);
  if (!p) return c.redirect("/");
  const rows = db.prepare(`
    SELECT u.id, u.name, u.email, u.level, u.status, u.dailyLimit,
           COUNT(a.id) AS questions, COALESCE(SUM(a.cost_usd), 0) AS cost,
           (SELECT COUNT(*) FROM lesson_done d WHERE d.user_id = u.id) AS lessons
    FROM "user" u LEFT JOIN answer a ON a.user_id = u.id
    WHERE u.role = 'student'
    GROUP BY u.id ORDER BY u.createdAt DESC`).all() as StudentRow[];
  const month = db.prepare(`SELECT COUNT(*) AS q, COALESCE(SUM(cost_usd), 0) AS cost FROM answer WHERE created_at >= date('now', 'start of month')`).get() as { q: number; cost: number };
  return c.html(Teacher({ lang: c.get("lang"), person: p, rows, monthQuestions: month.q, monthCost: month.cost }));
});

app.post("/teacher/:id/:action", async (c) => {
  if (!teacher(c)) return c.redirect("/");
  const id = c.req.param("id");
  const action = c.req.param("action");
  if (action === "approve" || action === "reject") {
    db.prepare(`UPDATE "user" SET status = ? WHERE id = ? AND role = 'student'`).run(action === "approve" ? "approved" : "rejected", id);
  } else if (action === "settings") {
    const form = await c.req.parseBody();
    const level = (LEVELS as readonly string[]).includes(String(form.level)) ? (form.level as Level) : null;
    const limit = Math.max(0, Math.min(500, Number(form.dailyLimit) || 0));
    if (level) db.prepare(`UPDATE "user" SET level = ?, dailyLimit = ? WHERE id = ? AND role = 'student'`).run(level, limit, id);
  }
  return c.redirect("/teacher");
});

// ---------- IT ----------
async function up(url: string): Promise<boolean> {
  try { return (await fetch(url, { signal: AbortSignal.timeout(3000) })).ok; } catch { return false; }
}

app.get("/system", async (c) => {
  const p = c.get("person");
  if (!p || (p.role !== "it" && p.role !== "teacher")) return c.redirect("/");
  const mem = Object.fromEntries(readFileSync("/proc/meminfo", "utf8").split("\n").filter(Boolean)
    .map((l) => { const [k, v] = l.split(":"); return [k, parseInt(v, 10) / 1024 / 1024]; }));
  const today = db.prepare(`SELECT COUNT(*) AS n, COALESCE(AVG(ms), 0) AS ms FROM answer WHERE created_at >= date('now')`).get() as { n: number; ms: number };
  const h = {
    model: await up(process.env.MODEL_HEALTH_URL ?? "http://model-server-light:8000/health"),
    gateway: await up(`${process.env.OTARI_URL ?? "http://otari:8000/api/v1"}/health`), // Otari's health lives under /api/v1 (NOTES 25)
    memUsedGb: mem.MemTotal - mem.MemAvailable, memTotalGb: mem.MemTotal,
    avgWaitS: today.ms / 1000, answersToday: today.n,
  };
  if (p.role !== "it") return c.html(System({ lang: c.get("lang"), person: p, h }));

  // IT only: traffic, data, accounts.
  const traffic = db.prepare(`
    WITH days(day) AS (SELECT date('now', '-' || value || ' days') FROM json_each('[0,1,2,3,4,5,6,7,8,9,10,11,12,13]'))
    SELECT d.day,
      COALESCE((SELECT n FROM traffic t WHERE t.day = d.day AND kind = 'page'), 0)        AS pages,
      COALESCE((SELECT n FROM traffic t WHERE t.day = d.day AND kind = 'signin'), 0)      AS signins,
      COALESCE((SELECT n FROM traffic t WHERE t.day = d.day AND kind = 'signin_fail'), 0) AS signinFails,
      COALESCE((SELECT n FROM traffic t WHERE t.day = d.day AND kind = 'signup'), 0)      AS signups,
      COALESCE((SELECT n FROM traffic t WHERE t.day = d.day AND kind = 'bad_code'), 0)    AS badCodes,
      (SELECT COUNT(*) FROM answer a WHERE date(a.created_at) = d.day)                    AS questions,
      (SELECT COALESCE(AVG(ms), 0) FROM answer a WHERE date(a.created_at) = d.day)        AS avgMs,
      (SELECT COALESCE(SUM(cost_usd), 0) FROM answer a WHERE date(a.created_at) = d.day)  AS cost
    FROM days d ORDER BY d.day DESC`).all() as TrafficDay[];
  // The trace: the last 20 answers, what they cost and how long they took. No names, no text.
  const recent = db.prepare(`SELECT created_at AS at, level, lesson_id AS lesson, prompt_tokens AS tin, completion_tokens AS tout, ms, cost_usd AS cost
    FROM answer ORDER BY id DESC LIMIT 20`).all() as RecentAnswer[];
  const totals = db.prepare(`SELECT COUNT(*) AS q, COALESCE(SUM(cost_usd), 0) AS cost, COALESCE(AVG(ms), 0) AS ms FROM answer`).get() as { q: number; cost: number; ms: number };
  const byLevel = db.prepare(`SELECT level, COUNT(*) AS q, COALESCE(SUM(cost_usd), 0) AS cost FROM answer GROUP BY level ORDER BY level`).all() as { level: string; q: number; cost: number }[];
  const accounts = db.prepare(`
    SELECT u.id, u.name, u.email, u.role, u.status, u.level, u.createdAt,
           (SELECT COUNT(*) FROM answer a WHERE a.user_id = u.id) AS questions,
           (SELECT MAX(s.updatedAt) FROM session s WHERE s.userId = u.id) AS lastSeen
    FROM "user" u ORDER BY u.createdAt DESC`).all() as AccountRow[];
  return c.html(System({ lang: c.get("lang"), person: p, h, it: { traffic, totals, byLevel, accounts, recent } }));
});

// IT changes any account's role or status. Not their own (so the school can't lock itself out).
const ROLES = ["student", "teacher", "it"] as const;
const STATUSES = ["pending", "approved", "rejected", "disabled"] as const;
app.post("/system/accounts/:id", async (c) => {
  const p = c.get("person");
  if (!p || p.role !== "it") return c.redirect("/");
  const id = c.req.param("id");
  if (id === p.id) return c.redirect("/system#accounts");
  const form = await c.req.parseBody();
  const role = (ROLES as readonly string[]).includes(String(form.role)) ? String(form.role) : null;
  const status = (STATUSES as readonly string[]).includes(String(form.status)) ? String(form.status) : null;
  if (role && status) {
    db.prepare(`UPDATE "user" SET role = ?, status = ? WHERE id = ?`).run(role, status, id);
    if (status === "disabled") db.prepare(`DELETE FROM session WHERE userId = ?`).run(id); // signed out everywhere
  }
  return c.redirect("/system#accounts");
});

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" });
console.log(`École locale listening on :${port}`);
