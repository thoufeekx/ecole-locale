// The maître d': every request comes here first and is sent to the right table.
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { secureHeaders } from "hono/secure-headers";
import { readFileSync } from "node:fs";
import { auth, currentPerson, migrate, LEVELS, type Lang, type Level, type Person } from "./auth.ts";
import { db, lessonsDone, markLessonDone, questionsToday, saveAnswer } from "./db.ts";
import { lessonById, lessonsFor } from "./curriculum.ts";
import { askTutor, type Turn } from "./otari.ts";
import { Landing, LessonPage, SignIn, SignUp, StudentHome, System, Teacher, Waiting, type StudentRow } from "./pages.tsx";

await migrate();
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
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

app.use("/static/*", serveStatic({ root: "./web", rewriteRequestPath: (p) => p.replace(/^\/static/, "") }));
app.get("/health", (c) => c.text("ok"));

// Our own forms only accept posts from our own pages.
app.use("*", csrf({ origin: [...new Set([process.env.BETTER_AUTH_URL ?? "http://localhost:3000", "http://localhost:3000"])] }));

// Who is this, and which language? (a signed-in person's choice wins over the cookie)
app.use("*", async (c, next) => {
  const person = await currentPerson(c.req.raw.headers);
  c.set("person", person);
  c.set("lang", (person?.lang ?? getCookie(c, "lang")) === "fr" ? "fr" : "en");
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
app.get("/signup", (c) => c.html(SignUp({ lang: c.get("lang"), code: c.req.query("code")?.slice(0, 100) })));
app.get("/signin", (c) => c.html(SignIn({ lang: c.get("lang") })));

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
  return c.html(LessonPage({ lang: c.get("lang"), person: p, lesson, isDone: lesson ? lessonsDone(p.id).has(lesson.id) : false, used: questionsToday(p.id) }));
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
  const otariBase = (process.env.OTARI_URL ?? "http://otari:8000/api/v1").replace(/\/api\/v1$/, "");
  const h = {
    model: await up(process.env.MODEL_HEALTH_URL ?? "http://model-server-light:8000/health"),
    gateway: await up(`${otariBase}/health`),
    memUsedGb: mem.MemTotal - mem.MemAvailable, memTotalGb: mem.MemTotal,
    avgWaitS: today.ms / 1000, answersToday: today.n,
  };
  return c.html(System({ lang: c.get("lang"), person: p, h }));
});

const port = Number(process.env.PORT ?? 3000);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" });
console.log(`École locale listening on :${port}`);
