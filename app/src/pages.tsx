// The menus on the table: every screen, made on the server as plain HTML.
// No front-end framework: one CSS file and one small script keep the app light.
import type { Child } from "hono/jsx";
import { raw } from "hono/html";
import type { Lang, Level, Person } from "./auth.ts";
import { LEVELS } from "./auth.ts";
import type { Lesson } from "./curriculum.ts";
import { t } from "./i18n.ts";
import { DEMO_ACCOUNTS, DEMO_MODE, DEMO_PASSWORD, DEMO_URL } from "./demo.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// A fingerprint of the CSS and JS, added to their links: a new version gets a new link,
//   so browsers never keep using an old copy after an update (NOTES 23).
const ASSET_V = createHash("sha256")
  .update(readFileSync(new URL("../web/style.css", import.meta.url))).update(readFileSync(new URL("../web/app.js", import.meta.url)))
  .digest("hex").slice(0, 10);

function Layout(props: { lang: Lang; person?: Person | null; title: string; children: Child; shell?: boolean }) {
  const { lang, person } = props;
  return (
    <>
    {raw("<!DOCTYPE html>")}
    {/* translate="no": browsers must not auto-translate a French lesson into English (NOTES 21). */}
    <html lang={lang} translate="no">
      <head>
        <meta charset="utf-8" />
        <meta name="google" content="notranslate" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${props.title} · École locale`}</title>
        <link rel="stylesheet" href={`/static/style.css?v=${ASSET_V}`} />
        <script src={`/static/app.js?v=${ASSET_V}`} defer></script>
      </head>
      <body>
        <header class="top">
          <a class="brand" href="/"><span class="mark">É</span> École locale</a>
          <nav class="top-actions">
            {person && (person.role === "teacher" || person.role === "it") && (
              <>
                {person.role === "teacher" && <a href="/teacher">{t(lang, "myClass")}</a>}
                <a href="/system">{t(lang, "system")}</a>
              </>
            )}
            <a href="/about" class="nav-about">{t(lang, "howBuilt")}</a>
            {person && <a href="/settings">{t(lang, "settings")}</a>}
            <form method="post" action="/lang" class="lang">
              <button name="lang" value="en" class={lang === "en" ? "on" : ""} aria-pressed={lang === "en"}>EN</button>
              <button name="lang" value="fr" class={lang === "fr" ? "on" : ""} aria-pressed={lang === "fr"}>FR</button>
            </form>
            {person && <button class="ghost" data-signout>{t(lang, "signOut")}</button>}
          </nav>
        </header>
        {DEMO_MODE && (
          <div class="demo-bar">{lang === "fr"
            ? "Copie de démonstration : sa propre base de données, des comptes de test partagés. Rien ici ne touche les vrais comptes de l'école."
            : "Demo copy: its own database and shared test accounts. Nothing here touches the school's real accounts."}{" "}
            <a href="/about#try">{lang === "fr" ? "Changer de rôle" : "Switch role"}</a></div>
        )}
        {props.shell ? props.children : <main>{props.children}</main>}
        {!props.shell && <footer class="foot">{t(lang, "footer")} · <a href="/about">{t(lang, "howBuilt")}</a></footer>}
      </body>
    </html>
    </>
  );
}

export function Landing({ lang }: { lang: Lang }) {
  return (
    <Layout lang={lang} title={t(lang, "tagline")}>
      <section class="hero">
        <p class="eyebrow">{t(lang, "tagline")}</p>
        <h1>{t(lang, "heroTitle")}</h1>
        <p class="lead">{t(lang, "heroBody")}</p>
        <div class="row">
          <a class="btn primary" href="/signup">{t(lang, "createAccount")}</a>
          <a class="btn" href="/signin">{t(lang, "signIn")}</a>
        </div>
        <div class="levels">
          {LEVELS.map((l) => <span class="chip">{l}</span>)}
        </div>
      </section>
      <TryDemo lang={lang} />
      <section class="home-arch">
        <p class="eyebrow">{t(lang, "aboutEyebrow")}</p>
        <h2>{lang === "fr" ? "Comment c'est construit : la pile de Cairn, case par case" : "How it's built: Cairn's stack, box by box"}</h2>
        <p class="muted">{lang === "fr"
          ? "Chaque case est une couche de l'architecture de référence de Cairn (Mozilla.ai × Mila), et ce qui la remplit ici. Le serveur de modèle a été choisi après 4 montages testés sur ce portable : llama.cpp + Qwen3-4B, 3,35 Go, français 4,25/5."
          : "Each box is a layer of Cairn's reference architecture (Mozilla.ai × Mila), and what fills it here. The model server was picked after testing 4 setups on this laptop: llama.cpp + Qwen3-4B, 3.35 GB, French 4.25/5."}</p>
        <Stack lang={lang} />
        <div class="row">
          <a class="btn primary" href="/about">{lang === "fr" ? "Voir les tests et la feuille de route →" : "See the tests and the roadmap →"}</a>
          <a class="btn" href="/signup">{t(lang, "createAccount")}</a>
        </div>
      </section>
    </Layout>
  );
}

export function SignUp({ lang, as }: { lang: Lang; as?: string }) {
  const pick = as === "teacher" || as === "it" ? as : "student";
  return (
    <Layout lang={lang} title={t(lang, "createAccount")}>
      <div class="auth-split">
      <section class="card narrow">
        <h1>{t(lang, "createAccount")}</h1>
        <form id="signup" class="stack" data-lang={lang}>
          <fieldset class="level-pick" id="account-type">
            <legend>{t(lang, "iAm")}</legend>
            <label class="pill"><input type="radio" name="accountType" value="student" checked={pick === "student"} /> {t(lang, "aStudent")}</label>
            <label class="pill"><input type="radio" name="accountType" value="teacher" checked={pick === "teacher"} /> {t(lang, "aTeacher")}</label>
            <label class="pill"><input type="radio" name="accountType" value="it" checked={pick === "it"} /> {t(lang, "anIt")}</label>
          </fieldset>
          <label id="code-box" hidden={pick === "student"}>{t(lang, "institutionCode")}
            <input name="code" inputmode="numeric" autocomplete="off" maxlength={32} />
            <small>{t(lang, "codeHelp")}</small></label>
          <label>{t(lang, "name")}<input name="name" required autocomplete="name" /></label>
          <label>{t(lang, "email")}<input name="email" type="email" required autocomplete="email" placeholder="name@school.ca" /></label>
          <label>{t(lang, "password")}<input name="password" type="password" required minlength={8} autocomplete="new-password" />
            <small>{t(lang, "passwordHint")}</small></label>
          <fieldset class="level-pick" id="level-box" hidden={pick !== "student"}>
            <legend>{t(lang, "yourLevel")}</legend>
            {LEVELS.map((l, i) => (
              <label class="pill"><input type="radio" name="level" value={l} checked={i === 0} /> {l}</label>
            ))}
            <small>{t(lang, "levelHelp")}</small>
          </fieldset>
          <p class="error" role="alert" hidden></p>
          <button class="btn primary wide" type="submit">{t(lang, "createAccount")}</button>
        </form>
        <p class="muted">{t(lang, "haveAccount")} <a href="/signin">{t(lang, "signIn")}</a></p>
      </section>
      <AuthAside lang={lang} />
      </div>
    </Layout>
  );
}

export function SignIn({ lang }: { lang: Lang }) {
  return (
    <Layout lang={lang} title={t(lang, "signIn")}>
      <div class="auth-split">
      <section class="card narrow">
        <h1>{t(lang, "signIn")}</h1>
        <form id="signin" class="stack">
          <label>{t(lang, "email")}<input name="email" type="email" required autocomplete="email" /></label>
          <label>{t(lang, "password")}<input name="password" type="password" required autocomplete="current-password" /></label>
          <p class="error" role="alert" hidden></p>
          <button class="btn primary wide" type="submit">{t(lang, "signIn")}</button>
        </form>
        <p class="muted">{t(lang, "noAccount")} <a href="/signup">{t(lang, "createAccount")}</a></p>
      </section>
      <AuthAside lang={lang} />
      </div>
    </Layout>
  );
}

export function Waiting({ lang, person }: { lang: Lang; person: Person }) {
  const rejected = person.status === "rejected";
  return (
    <Layout lang={lang} person={person} title={t(lang, rejected ? "rejectedTitle" : "waitingTitle")}>
      <section class="card narrow center">
        <div class="badge-big">{rejected ? "×" : "…"}</div>
        <h1>{t(lang, rejected ? "rejectedTitle" : "waitingTitle")}</h1>
        <p class="muted">{t(lang, rejected ? "rejectedBody" : "waitingBody")}</p>
      </section>
    </Layout>
  );
}

export function Disabled({ lang, person }: { lang: Lang; person: Person }) {
  return (
    <Layout lang={lang} person={person} title={t(lang, "disabledTitle")}>
      <section class="card narrow center">
        <div class="badge-big">×</div>
        <h1>{t(lang, "disabledTitle")}</h1>
        <p class="muted">{t(lang, "disabledBody")}</p>
      </section>
    </Layout>
  );
}

// The student's app shell, like a chat app: a side panel (new chat, lessons, past chats) and the main area.
//   Past chats live in this browser only; app.js fills the "Your chats" list from it.
function StudentShell(p: { lang: Lang; person: Person; lessons: Lesson[]; done: Set<string>; used: number; active?: string; title: string; children: Child }) {
  const { lang, person } = p;
  return (
    <Layout lang={lang} person={person} title={p.title} shell>
      <div class="app">
        <aside class="side" id="side" data-user={person.id} data-active={p.active ?? ""} data-empty={t(lang, "noChats")} data-untitled={t(lang, "freePractice")} data-delete={t(lang, "deleteChat")}>
          <a class="btn primary wide" href="/learn/practice?new=1">+ {t(lang, "newChat")}</a>
          <a href="/learn" class={`side-item ${p.active === "home" ? "on" : ""}`}>⌂ {t(lang, "myLessons")}</a>
          <p class="side-h">{t(lang, "lessons")} · {person.level} <a href="/settings" class="side-h-link">{t(lang, "change")}</a></p>
          {p.lessons.map((l, i) => (
            <a href={`/learn/${l.id}`} class={`side-item ${p.active === l.id ? "on" : ""}`}>
              <span class={`dot ${p.done.has(l.id) ? "done" : ""}`}>{p.done.has(l.id) ? "✓" : i + 1}</span>
              <span class="side-text">{l.title[lang]}</span>
            </a>
          ))}
          <p class="side-h">{t(lang, "yourChats")}</p>
          <div id="chat-list" class="chat-list"></div>
          <p class="side-foot muted small"><span id="used">{p.used}</span> / {person.dailyLimit} {t(lang, "questionsToday")}</p>
        </aside>
        <div class="app-main">
          <button type="button" class="ghost side-toggle" data-side-toggle aria-controls="side">☰ {t(lang, "menu")}</button>
          {p.children}
        </div>
      </div>
    </Layout>
  );
}

export function StudentHome(p: { lang: Lang; person: Person; lessons: Lesson[]; done: Set<string>; used: number }) {
  const { lang, person } = p;
  const count = p.lessons.filter((l) => p.done.has(l.id)).length;
  return (
    <StudentShell {...p} active="home" title={t(lang, "lessons")}>
      <section class="page">
        <div class="page-head">
          <h1>{t(lang, "hello")}, {person.name.split(" ")[0]}</h1>
          <a href="/settings" class="chip accent" title={t(lang, "changeLevel")}>{t(lang, "level")} {person.level} ✎</a>
        </div>
        <h2>{t(lang, "lessons")} <span class="muted">{count}/{p.lessons.length}</span></h2>
        <ol class="lesson-list">
          {p.lessons.map((l, i) => (
            <li>
              <a href={`/learn/${l.id}`} class="lesson-row">
                <span class={`num ${p.done.has(l.id) ? "done" : ""}`}>{p.done.has(l.id) ? "✓" : i + 1}</span>
                <span><strong>{l.title[lang]}</strong><br /><small class="muted">{l.goal[lang]}</small></span>
              </a>
            </li>
          ))}
        </ol>
        <a href="/learn/practice?new=1" class="lesson-row free">
          <span class="num">?</span>
          <span><strong>{t(lang, "freePractice")}</strong><br /><small class="muted">{t(lang, "freePracticeBody")}</small></span>
        </a>
      </section>
    </StudentShell>
  );
}

export function LessonPage(p: { lang: Lang; person: Person; lesson?: Lesson; isDone: boolean; used: number; lessons: Lesson[]; done: Set<string> }) {
  const { lang, person, lesson } = p;
  const strings = { thinking: t(lang, "thinking"), thinking2: t(lang, "thinking2"), thinking3: t(lang, "thinking3"), aiNote: t(lang, "aiNote"), error: t(lang, "errorTryAgain"), limit: t(lang, "limitReached") };
  const starters = lesson ? lesson.starters.map((s) => s[lang]) : [
    { en: "How do I introduce myself?", fr: "Comment je me présente ?" },
    { en: "Explain tu and vous", fr: "Explique tu et vous" },
    { en: "Correct my sentence: je suis allé au magasin hier", fr: "Corrige ma phrase : je suis allé au magasin hier" },
  ].map((s) => s[lang]);
  return (
    <StudentShell {...p} active={lesson?.id ?? "practice"} title={lesson ? lesson.title[lang] : t(lang, "freePractice")}>
      <section class="chat-page">
        <div class="chat-col">
          {lesson ? (
            <details class="lesson-card" id="lesson-card" open>
              <summary>
                <span class="chip accent">{lesson.level}</span>
                <strong>{lesson.title[lang]}</strong>
                {p.isDone && <span class="ok small">✓ {t(lang, "done")}</span>}
              </summary>
              <p class="muted">{lesson.goal[lang]}</p>
              <table class="phrases">
                {lesson.phrases.map((ph) => <tr><td lang="fr">{ph.fr}</td><td class="muted">{ph.en}</td></tr>)}
              </table>
              <form method="post" action={`/learn/${lesson.id}/done`}>
                <button class={`btn ${p.isDone ? "" : "primary"}`} disabled={p.isDone}>{p.isDone ? `✓ ${t(lang, "done")}` : t(lang, "markDone")}</button>
              </form>
            </details>
          ) : (
            <div class="chat-hero" id="chat-hero">
              <span class="avatar big">É</span>
              <h1>{t(lang, "practiceTitle")}</h1>
              <p class="muted">{t(lang, "freePracticeBody")}</p>
            </div>
          )}
          {/* The conversation is kept in this browser only (never on the server), per person and chat,
              so a reload, a language switch or coming back later doesn't lose it. Signing out wipes it. */}
          <div id="chat" class="chat" data-user={person.id} data-lesson={lesson?.id ?? ""} data-strings={JSON.stringify(strings)}>
            <div class="starters">
              {starters.map((s) => <button type="button" class="chip-btn" data-starter={s}>{s}</button>)}
            </div>
          </div>
        </div>
        <div class="composer-wrap">
          <form id="ask" class="composer">
            <input name="q" autocomplete="off" placeholder={t(lang, "askPlaceholder")} maxlength={800} required />
            <button class="send" type="submit" aria-label={t(lang, "send")}>↑</button>
          </form>
          <p class="composer-note muted">
            <span>{t(lang, "aiNote")}</span>
            <button type="button" class="link-btn" id="clear-chat" hidden>{t(lang, "clearChat")}</button>
          </p>
        </div>
      </section>
    </StudentShell>
  );
}

export function Settings(p: { lang: Lang; person: Person; saved: boolean }) {
  const { lang, person } = p;
  return (
    <Layout lang={lang} person={person} title={t(lang, "settings")}>
      <section class="card narrow">
        <h1>{t(lang, "settings")}</h1>
        <p class="muted">{person.name} · {person.email}</p>
        <form method="post" action="/settings" class="stack">
          {person.role === "student" && (
            <fieldset class="level-pick">
              <legend>{t(lang, "yourLevel")}</legend>
              {LEVELS.map((l) => (
                <label class="pill"><input type="radio" name="level" value={l} checked={person.level === l} /> {l}</label>
              ))}
              <small>{t(lang, "levelSettingsHelp")}</small>
            </fieldset>
          )}
          <fieldset class="level-pick">
            <legend>{t(lang, "interfaceLang")}</legend>
            <label class="pill"><input type="radio" name="lang" value="en" checked={lang === "en"} /> English</label>
            <label class="pill"><input type="radio" name="lang" value="fr" checked={lang === "fr"} /> Français</label>
          </fieldset>
          {p.saved && <p class="ok" role="status">✓ {t(lang, "saved")}</p>}
          <button class="btn primary wide">{t(lang, "save")}</button>
        </form>
        {person.role === "student" && (
          <>
            <h3>{t(lang, "chatHistory")}</h3>
            <p class="muted small">{t(lang, "chatHistoryHelp")}</p>
            <button type="button" class="btn" id="clear-all-chats">{t(lang, "clearAllChats")}</button>
          </>
        )}
      </section>
    </Layout>
  );
}

export type StudentRow = {
  id: string; name: string; email: string; level: Level; status: string;
  dailyLimit: number; questions: number; cost: number; lessons: number;
};

const usd = (n: number) => `$${n === 0 ? "0" : n < 0.01 ? n.toFixed(6) : n.toFixed(2)}`; // fractions of a cent stay visible

export function Teacher(p: { lang: Lang; person: Person; rows: StudentRow[]; monthQuestions: number; monthCost: number }) {
  const { lang, person } = p;
  const pending = p.rows.filter((r) => r.status === "pending");
  const others = p.rows.filter((r) => r.status !== "pending");
  return (
    <Layout lang={lang} person={person} title={t(lang, "myClass")}>
      <section class="page wide">
        <h1>{t(lang, "myClass")}</h1>
        <div class="metrics">
          <div class="metric"><small>{t(lang, "students")}</small><b>{p.rows.filter((r) => r.status === "approved").length}</b></div>
          <div class="metric"><small>{t(lang, "questions")}</small><b>{p.monthQuestions}</b></div>
          <div class="metric"><small>{t(lang, "monthCost")}</small><b>{usd(p.monthCost)}</b></div>
        </div>

        <h2>{t(lang, "pending")} <span class="muted">({pending.length})</span></h2>
        {pending.length === 0 ? <p class="muted">{t(lang, "noPending")}</p> : (
          <div class="rows">
            {pending.map((r) => (
              <div class="row-item">
                <span><strong>{r.name}</strong> <span class="muted">· {r.email} · {r.level}</span></span>
                <span class="row">
                  <form method="post" action={`/teacher/${r.id}/reject`}><button class="btn">{t(lang, "reject")}</button></form>
                  <form method="post" action={`/teacher/${r.id}/approve`}><button class="btn primary">{t(lang, "approve")}</button></form>
                </span>
              </div>
            ))}
          </div>
        )}

        <h2>{t(lang, "allStudents")}</h2>
        {others.length === 0 ? <p class="muted">{t(lang, "noStudents")}</p> : (
          <div class="rows">
            {others.map((r) => (
              <div class="row-item">
                <span><strong>{r.name}</strong> <span class="muted">· {r.status === "rejected" ? t(lang, "reject") : r.level}</span></span>
                <span class="row muted small">
                  <span>{r.lessons} {t(lang, "lessonsDone")}</span>
                  <span>{r.questions} q</span>
                  <span>{usd(r.cost)}</span>
                  <form method="post" action={`/teacher/${r.id}/settings`} class="row inline">
                    <select name="level" aria-label={t(lang, "level")}>
                      {LEVELS.map((l) => <option value={l} selected={l === r.level}>{l}</option>)}
                    </select>
                    <input name="dailyLimit" type="number" min={0} max={500} value={r.dailyLimit} aria-label={t(lang, "dailyLimit")} />
                    <button class="btn">{t(lang, "save")}</button>
                  </form>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </Layout>
  );
}

export type Health = { model: boolean; gateway: boolean; memUsedGb: number; memTotalGb: number; avgWaitS: number; answersToday: number };
export type TrafficDay = { day: string; pages: number; signins: number; signinFails: number; signups: number; badCodes: number; questions: number; avgMs: number; cost: number };
export type AccountRow = { id: string; name: string; email: string; role: string; status: string; level: string; createdAt: string | number; questions: number; lastSeen: string | number | null };
export type RecentAnswer = { at: string; level: string; lesson: string | null; tin: number; tout: number; ms: number; cost: number };
type ItData = { traffic: TrafficDay[]; totals: { q: number; cost: number; ms: number }; byLevel: { level: string; q: number; cost: number }[]; accounts: AccountRow[]; recent: RecentAnswer[] };

const shortDate = (v: string | number | null) => {
  if (v === null || v === undefined || v === "") return "—";
  const d = new Date(typeof v === "number" ? v : String(v).replace(" ", "T") + (String(v).includes("Z") || String(v).includes("T") ? "" : "Z"));
  return isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 16).replace("T", " ");
};

// A small bar chart drawn on the server (no chart library, nothing loaded from outside).
function Bars(p: { title: string; hint: string; days: TrafficDay[]; value: (d: TrafficDay) => number; fmt: (n: number) => string }) {
  const days = [...p.days].reverse(); // oldest on the left
  const vals = days.map(p.value);
  const max = Math.max(...vals, 0);
  const W = 14 * 24, H = 90;
  const today = vals[vals.length - 1] ?? 0;
  return (
    <div class="chart">
      <div class="chart-head"><strong>{p.title}</strong><b>{p.fmt(today)}</b></div>
      <small class="muted">{p.hint}</small>
      <svg viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={`${p.title}: ${days.map((d, i) => `${d.day.slice(5)} ${p.fmt(vals[i])}`).join(", ")}`}>
        <line x1="0" y1={H} x2={W} y2={H} class="axis" />
        {days.map((d, i) => {
          const h = max > 0 ? Math.max(vals[i] > 0 ? 3 : 0, (vals[i] / max) * (H - 6)) : 0;
          return (
            <g>
              <rect x={i * 24 + 4} y={H - h} width="16" height={h} rx="3" class={i === days.length - 1 ? "bar today" : "bar"}><title>{`${d.day}: ${p.fmt(vals[i])}`}</title></rect>
              {i % 2 === (days.length - 1) % 2 && <text x={i * 24 + 12} y={H + 13} text-anchor="middle" class="tick">{d.day.slice(8)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function System(p: { lang: Lang; person: Person; h: Health; it?: ItData }) {
  const { lang, person, h, it } = p;
  const L = (k: Parameters<typeof t>[1]) => t(lang, k);
  const memPct = h.memTotalGb > 0 ? Math.round((h.memUsedGb / h.memTotalGb) * 100) : 0;
  const allOk = h.model && h.gateway;
  const today = it?.traffic[0];
  return (
    <Layout lang={lang} person={person} title={L("system")}>
      <section class={it ? "page wide dash" : "page"}>
        <div class="page-head">
          <h1>{L("system")}</h1>
          <span class={`chip ${allOk ? "chip-ok" : "chip-bad"}`}>{allOk ? `● ${L("allGood")}` : `● ${L("somethingWrong")}`}</span>
        </div>

        <h2>{L("isItWorking")}</h2>
        <div class="tiles">
          <div class="tile"><small>{L("tileModel")}</small><b class={h.model ? "ok" : "bad"}>{h.model ? L("awake") : L("asleep")}</b><span class="muted small">{L("tileModelHint")}</span></div>
          <div class="tile"><small>{L("tileGateway")}</small><b class={h.gateway ? "ok" : "bad"}>{h.gateway ? L("counting") : L("notCounting")}</b><span class="muted small">{L("tileGatewayHint")}</span></div>
          <div class="tile"><small>{L("tileMemory")}</small><b class={memPct > 90 ? "bad" : ""}>{h.memUsedGb.toFixed(1)} / {h.memTotalGb.toFixed(1)} GB</b>
            <progress max="100" value={memPct}>{memPct}%</progress><span class="muted small">{L("tileMemoryHint")}</span></div>
          <div class="tile"><small>{L("tileWait")}</small><b>{h.answersToday ? `${h.avgWaitS.toFixed(1)} s` : "—"}</b><span class="muted small">{h.answersToday} {L("answersTodayHint")}</span></div>
        </div>

        {it && today && (
          <>
            <h2>{L("todayTitle")}</h2>
            <div class="tiles">
              <div class="tile"><small>{L("pageViews")}</small><b>{today.pages}</b><span class="muted small">{L("pageViewsHint")}</span></div>
              <div class="tile"><small>{L("signIns")}</small><b>{today.signins}</b><span class="muted small">{today.signinFails} {L("failedHint")}</span></div>
              <div class="tile"><small>{L("signUps")}</small><b>{today.signups}</b><span class="muted small">{L("signUpsHint")}</span></div>
              <div class={`tile ${today.badCodes > 0 ? "tile-warn" : ""}`}><small>{L("wrongCodes")}</small><b class={today.badCodes > 0 ? "bad" : ""}>{today.badCodes}</b>
                <span class="muted small">{today.badCodes > 0 ? L("wrongCodesWarn") : L("wrongCodesOk")}</span></div>
            </div>

            <h2>{L("last14Title")}</h2>
            <div class="charts">
              <Bars title={L("chartVisits")} hint={L("chartVisitsHint")} days={it.traffic} value={(d) => d.pages} fmt={(n) => String(n)} />
              <Bars title={L("chartQuestions")} hint={L("chartQuestionsHint")} days={it.traffic} value={(d) => d.questions} fmt={(n) => String(n)} />
              <Bars title={L("chartWait")} hint={L("chartWaitHint")} days={it.traffic} value={(d) => d.avgMs / 1000} fmt={(n) => (n ? `${n.toFixed(1)} s` : "—")} />
              <Bars title={L("chartCost")} hint={L("chartCostHint")} days={it.traffic} value={(d) => d.cost} fmt={usd} />
            </div>

            <h2>{L("moneyTitle")}</h2>
            <div class="tiles">
              <div class="tile"><small>{L("accounts")}</small><b>{it.accounts.length}</b>
                <span class="muted small">{["student", "teacher", "it"].map((r) => `${it.accounts.filter((a) => a.role === r).length} ${L(r === "student" ? "aStudent" : r === "teacher" ? "aTeacher" : "anIt").toLowerCase()}`).join(" · ")}</span></div>
              <div class="tile"><small>{L("questions")}</small><b>{it.totals.q}</b><span class="muted small">{L("allTime")}</span></div>
              <div class="tile"><small>{L("totalCost")}</small><b>{usd(it.totals.cost)}</b><span class="muted small">{L("costHint")}</span></div>
              <div class="tile"><small>{L("byLevel")}</small><b>{it.byLevel.length ? it.byLevel.map((l) => `${l.level} ${l.q}`).join(" · ") : "—"}</b><span class="muted small">{L("byLevelHint")}</span></div>
            </div>

            <h2>{L("traceTitle")}</h2>
            <p class="muted small">{L("traceHint")}</p>
            <div class="table-wrap">
              <table class="data">
                <thead><tr><th>{L("when")}</th><th>{L("level")}</th><th>{L("lessonCol")}</th><th>{L("questionSize")}</th><th>{L("answerSize")}</th><th>{L("waited")}</th><th>{L("cost")}</th></tr></thead>
                <tbody>
                  {it.recent.length === 0 ? <tr><td colspan={7} class="muted">{L("noAnswersYet")}</td></tr> : it.recent.map((r) => (
                    <tr>
                      <td>{shortDate(r.at)}</td><td>{r.level}</td><td>{r.lesson ?? L("freePractice")}</td>
                      <td>{r.tin}</td><td>{r.tout}</td><td class={r.ms > 20000 ? "bad" : ""}>{(r.ms / 1000).toFixed(1)} s</td><td>{usd(r.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details class="more">
              <summary>{L("trafficTable")}</summary>
              <div class="table-wrap">
                <table class="data">
                  <thead><tr><th>{L("day")}</th><th>{L("pageViews")}</th><th>{L("signIns")}</th><th>{L("failedSignIns")}</th><th>{L("signUps")}</th><th>{L("wrongCodes")}</th><th>{L("questions")}</th></tr></thead>
                  <tbody>
                    {it.traffic.map((d) => (
                      <tr>
                        <td>{d.day.slice(5)}</td><td>{d.pages}</td><td>{d.signins}</td><td class={d.signinFails > 10 ? "bad" : ""}>{d.signinFails}</td><td>{d.signups}</td>
                        <td class={d.badCodes > 0 ? "bad" : ""}>{d.badCodes}</td><td>{d.questions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            <h2 id="accounts">{L("accounts")}</h2>
            <p class="muted small">{L("accountsHint")}</p>
            <div class="rows">
              {it.accounts.map((a) => (
                <div class="row-item">
                  <span><strong>{a.name}</strong> <span class="muted small">· {a.email} · {L("joined")} {shortDate(a.createdAt)} · {L("lastSeen")} {shortDate(a.lastSeen)} · {a.questions} q</span></span>
                  {a.id === person.id ? <span class="chip accent">{L("you")}</span> : (
                    <form method="post" action={`/system/accounts/${a.id}`} class="row inline">
                      <select name="role" aria-label={L("role")}>
                        {(["student", "teacher", "it"] as const).map((r) => <option value={r} selected={a.role === r}>{L(r === "student" ? "aStudent" : r === "teacher" ? "aTeacher" : "anIt")}</option>)}
                      </select>
                      <select name="status" aria-label={L("status")}>
                        {STATUS_KEYS.map((st) => <option value={st} selected={a.status === st}>{L(st)}</option>)}
                      </select>
                      <button class="btn">{L("save")}</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        <p class="muted small">{L("privacy")}</p>
      </section>
    </Layout>
  );
}

const STATUS_KEYS = ["pending", "approved", "rejected", "disabled"] as const;

// ---------- How it's built: École locale drawn on Cairn's reference stack (Mozilla.ai x Mila) ----------
// Same layers and boxes as Cairn's stack page; each box says what fills it here, coloured by state.
type Tx = { en: string; fr: string };
type State = "yes" | "part" | "no";
type Box = { state: State; short: Tx; what: Tx };
const NO_TOOLS: Tx = { en: "Not needed: the tutor calls no tools", fr: "Pas utile : aucun outil" };
const NO_TOOLS_WHY: Tx = {
  en: "Left out on purpose: the tutor talks, it calls no tools. On 8 GB, every extra service costs memory and is one more way in.",
  fr: "Laissé de côté exprès : le tuteur parle, il n'utilise pas d'outils. Sur 8 Go, chaque service coûte de la mémoire et ouvre une porte de plus.",
};
const BOX: Record<string, Box> = {
  "Local Tool Server": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Sandbox": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Semantic Search System": { state: "no", short: { en: "Not needed yet", fr: "Pas encore utile" },
    what: { en: "Not needed yet: 12 lessons fit in the prompt.", fr: "Pas encore utile : 12 leçons tiennent dans le prompt." } },
  "Agent Memory System": { state: "yes", short: { en: "Chats kept in the student's browser", fr: "Discussions dans le navigateur" },
    what: { en: "Each chat is kept in the student's own browser, never on the server, and wiped on sign-out. Lesson progress in SQLite.", fr: "Chaque discussion reste dans le navigateur de l'élève, jamais sur le serveur, effacée à la déconnexion. Progrès en SQLite." } },
  "Model Gateway": { state: "yes", short: { en: "Otari (Mozilla.ai)", fr: "Otari (Mozilla.ai)" },
    what: { en: "Otari: every question goes through it. One key and one budget per student, cost per answer.", fr: "Otari : chaque question passe par lui. Une clé et un budget par élève, coût par réponse." } },
  "Model Server": { state: "yes", short: { en: "llama.cpp · Qwen3-4B 4-bit", fr: "llama.cpp · Qwen3-4B 4 bits" },
    what: { en: "llama.cpp with Qwen3-4B in 4-bit, 3.35 GB of memory. Picked after testing Cairn's vLLM CPU recipe (table below).", fr: "llama.cpp avec Qwen3-4B en 4 bits, 3,35 Go de mémoire. Choisi après avoir testé la recette vLLM CPU de Cairn (tableau plus bas)." } },
  "Tool Gateway": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Tool Server": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Skill Registry": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Prompt Registry": { state: "part", short: { en: "Tutor rules + lessons, in git", fr: "Règles + leçons, dans git" },
    what: { en: "Tutor rules per level (A1 to B2) and the 12-lesson curriculum, versioned in git.", fr: "Règles du tuteur par niveau et programme de 12 leçons, versionnés dans git." } },
  "Model Registry": { state: "part", short: { en: "model/*.yaml + Otari prices", fr: "model/*.yaml + prix Otari" },
    what: { en: "Model files in model/*.yaml and per-model pricing in Otari; one line swaps the model.", fr: "Modèles dans model/*.yaml et prix par modèle dans Otari ; une ligne change le modèle." } },
  "Tool Registry": { state: "no", short: NO_TOOLS, what: NO_TOOLS_WHY },
  "Identity and Access Management": { state: "yes", short: { en: "Better Auth · 3 roles · institution codes", fr: "Better Auth · 3 rôles · codes" },
    what: { en: "Better Auth. Roles: student, teacher, IT. Staff need an institution code; students wait for a teacher. Lock-out after 5 wrong codes.", fr: "Better Auth. Rôles élève, prof, TI. Code d'établissement pour le personnel ; les élèves attendent un prof. Blocage après 5 mauvais codes." } },
  "Guardrails": { state: "part", short: { en: "Daily limits · budget · \"AI helper\" label", fr: "Limites · budget · « aide IA »" },
    what: { en: "Daily question limit, daily budget, short answers, tutor rules per level, \"AI helper\" label, strict browser security headers. No PII filter yet.", fr: "Limite par jour, budget par jour, réponses courtes, règles par niveau, étiquette « aide IA », en-têtes de sécurité stricts. Pas encore de filtre de données personnelles." } },
  "Registry Scanners": { state: "no", short: { en: "Not yet", fr: "Pas encore" },
    what: { en: "Not yet: the model file comes from Qwen's official page, checked by hand.", fr: "Pas encore : le modèle vient de la page officielle de Qwen, vérifié à la main." } },
  "Telemetry Collection": { state: "yes", short: { en: "Daily counts · container logs", fr: "Comptes par jour · journaux" },
    what: { en: "Visits, sign-ins, failed sign-ins, wrong codes per day: counts only, no addresses. Container logs in Dozzle (local only).", fr: "Visites, connexions, échecs, mauvais codes par jour : des comptes seulement. Journaux dans Dozzle (local)." } },
  "Cost & Usage Analytics": { state: "yes", short: { en: "Cost per student, per day, per level", fr: "Coût par élève, jour, niveau" },
    what: { en: "Otari counts tokens and cost per answer; the teacher sees cost per student, IT sees cost per day and per level.", fr: "Otari compte jetons et coût par réponse ; le prof voit le coût par élève, la TI par jour et par niveau." } },
  "Agent Tracing": { state: "part", short: { en: "Last 20 answers on the IT page", fr: "20 dernières réponses (TI)" },
    what: { en: "Each answer: level, lesson, tokens in and out, wait time, cost. No names, no text. Shown on the IT page.", fr: "Chaque réponse : niveau, leçon, jetons, attente, coût. Ni nom ni texte. Sur la page TI." } },
  "Admin Console": { state: "yes", short: { en: "Teacher page + IT page", fr: "Page prof + page TI" },
    what: { en: "Teacher page (approve students, levels, limits, cost) and IT page (health, charts, accounts).", fr: "Page prof (approuver, niveaux, limites, coût) et page TI (santé, graphiques, comptes)." } },
  "Deployment & Lifecycle": { state: "yes", short: { en: "Docker Compose · Cloudflare tunnel", fr: "Docker Compose · tunnel" },
    what: { en: "Docker Compose with memory caps and restart rules. Public through a Cloudflare Tunnel: no open port at the school.", fr: "Docker Compose avec limites de mémoire. Public par un tunnel Cloudflare : aucun port ouvert à l'école." } },
  "Policy & Tenancy": { state: "part", short: { en: "Budget per student · one school", fr: "Budget par élève · une école" },
    what: { en: "Per-student budget and rate limit in Otari, daily limits set by the teacher. One school per install.", fr: "Budget et limite par élève dans Otari, limites fixées par le prof. Une école par installation." } },
  "Hardware-to-Model Selector": { state: "part", short: { en: "Measured by hand on this laptop", fr: "Mesuré à la main" },
    what: { en: "Measured by hand on this 2016 laptop: 4 model setups for memory, speed and French (table below).", fr: "Mesuré à la main sur ce portable de 2016 : 4 montages pour la mémoire, la vitesse et le français (tableau plus bas)." } },
};

// Cairn's stack, in the order its page draws it.
const SERVER_GROUPS: { name: string; boxes: string[] }[] = [
  { name: "Agent Runtime", boxes: ["Local Tool Server", "Sandbox"] },
  { name: "Persistence", boxes: ["Semantic Search System", "Agent Memory System"] },
  { name: "Model Access", boxes: ["Model Gateway", "Model Server"] },
  { name: "Tool Access", boxes: ["Tool Gateway", "Tool Server"] },
];
const ROWS: { name: string; boxes: string[] }[] = [
  { name: "Security", boxes: ["Identity and Access Management", "Guardrails", "Registry Scanners"] },
  { name: "Observability", boxes: ["Telemetry Collection", "Cost & Usage Analytics", "Agent Tracing"] },
  { name: "Control Plane", boxes: ["Admin Console", "Deployment & Lifecycle", "Policy & Tenancy", "Hardware-to-Model Selector"] },
];
const REGISTRY = ["Skill Registry", "Prompt Registry", "Model Registry", "Tool Registry"];

// Cairn's way: define what the layer must do, test parts against it, pick the best fit. Our tests, on this laptop (NOTES.md 7-17).
type Check = { ok: boolean | null; v: Tx };
const TESTED: { name: string; how: Tx; mem: Check; fr: Check; speed: Check; picked?: boolean }[] = [
  { name: "vLLM (CPU) + MiniCPM5-1B", how: { en: "Cairn's CPU recipe, as published", fr: "Recette CPU de Cairn, telle quelle" },
    mem: { ok: false, v: { en: "spills to disk (1.1 GB swap)", fr: "déborde sur disque (1,1 Go)" } },
    fr: { ok: false, v: { en: "1/5: wrong meaning", fr: "1/5 : sens faux" } },
    speed: { ok: true, v: { en: "5.9 tok/s", fr: "5,9 jetons/s" } } },
  { name: "vLLM (CPU) + Qwen3-1.7B", how: { en: "Same oven, a French-capable chef", fr: "Même four, un chef qui parle français" },
    mem: { ok: false, v: { en: "killed 3 times, even at 6 GB", fr: "tué 3 fois, même à 6 Go" } },
    fr: { ok: null, v: { en: "never got to answer", fr: "n'a jamais répondu" } },
    speed: { ok: null, v: { en: "-", fr: "-" } } },
  { name: "vLLM (CPU) + Qwen3-0.6B", how: { en: "Same oven, smaller chef", fr: "Même four, chef plus petit" },
    mem: { ok: true, v: { en: "5.85 of 6 GB: just fits", fr: "5,85 sur 6 Go : tout juste" } },
    fr: { ok: false, v: { en: "2.25/5: false grammar rules", fr: "2,25/5 : règles fausses" } },
    speed: { ok: true, v: { en: "2.9 to 5.7 tok/s", fr: "2,9 à 5,7 jetons/s" } } },
  { name: "llama.cpp + Qwen3-4B (4-bit)", how: { en: "Light oven, bigger chef", fr: "Four léger, chef plus grand" },
    mem: { ok: true, v: { en: "3.35 GB", fr: "3,35 Go" } },
    fr: { ok: true, v: { en: "4.25/5", fr: "4,25/5" } },
    speed: { ok: true, v: { en: "3.6 to 5.1 tok/s", fr: "3,6 à 5,1 jetons/s" } }, picked: true },
];

// Cairn's roadmap, "Now" column, and where École locale stands on each item.
const ROADMAP: { item: string; cairn: Tx; state: State; here: Tx; layer: string }[] = [
  { item: "Single-node deployment", cairn: { en: "Install the stack on one machine.", fr: "Installer la pile sur une machine." }, state: "yes",
    here: { en: "The whole product on one 2016 laptop: docker compose up.", fr: "Tout le produit sur un portable de 2016 : docker compose up." }, layer: "Control Plane" },
  { item: "Model gateway", cairn: { en: "Every model through one API, with keys and quotas.", fr: "Tous les modèles par une API, avec clés et quotas." }, state: "yes",
    here: { en: "Otari, one key and budget per student, cost on the teacher page.", fr: "Otari, une clé et un budget par élève, coût sur la page prof." }, layer: "Model Access" },
  { item: "Starter recipes", cairn: { en: "Serve a model on your hardware with a ready-made configuration.", fr: "Servir un modèle sur son matériel avec une configuration prête." }, state: "yes",
    here: { en: "Ran the CPU recipe, measured it, and wrote a small-machine version (4 setups tested).", fr: "Recette CPU lancée, mesurée, et version petite machine écrite (4 montages testés)." }, layer: "Model Access" },
  { item: "Basic access and network security", cairn: { en: "Sign in with SSO, isolate container traffic, serve over HTTPS.", fr: "Connexion SSO, trafic isolé entre conteneurs, HTTPS." }, state: "part",
    here: { en: "Sign-in with roles (no SSO yet), private container network, HTTPS through Cloudflare, no open port.", fr: "Connexion avec rôles (pas encore de SSO), réseau privé, HTTPS par Cloudflare, aucun port ouvert." }, layer: "Security" },
  { item: "Operator console", cairn: { en: "Monitor and operate the stack from Grafana dashboards.", fr: "Surveiller la pile avec des tableaux Grafana." }, state: "part",
    here: { en: "Its own IT page in plain words instead of Grafana: lighter on 8 GB.", fr: "Une page TI en mots simples au lieu de Grafana : plus léger sur 8 Go." }, layer: "Control Plane" },
];

// Cairn's stack with École's parts in each box. Full on /about; compact (names only) next to the forms and on the landing page.
export function Stack({ lang, compact }: { lang: Lang; compact?: boolean }) {
  const fr = lang === "fr";
  const label = { yes: t(lang, "archYes"), part: t(lang, "archPart"), no: t(lang, "archNo") };
  const count = (s: State) => Object.values(BOX).filter((b) => b.state === s).length;
  const Cell = ({ name }: { name: string }) => {
    const b = BOX[name];
    return (
      <div class={`cbox ${b.state}`} title={`${b.short[lang]}. ${b.what[lang]}`}>
        <span>{name}</span>
        {!compact && <small>{b.short[lang]}</small>}
      </div>
    );
  };
  return (
    <div class={compact ? "stack-wrap compact" : "stack-wrap"}>
      <div class="legend">
        <span class="arch-state yes">{label.yes} · {count("yes")}</span>
        <span class="arch-state part">{label.part} · {count("part")}</span>
        <span class="arch-state no">{label.no} · {count("no")}</span>
      </div>
      <div class="stack-ends">
        <span>↑ {fr ? "Côté client" : "Client side"}: <b>{fr ? "le navigateur" : "the browser"}</b></span>
        <span class="stack-api">API Endpoint: <b>/api/ask → Otari</b></span>
        <span>↓ {fr ? "Côté serveur" : "Server side"}: <b>{fr ? "le portable de l'école" : "the school's laptop"}</b></span>
      </div>
      <div class="srv">
        <div class="sgrid">
          {SERVER_GROUPS.map((g) => (
            <div class="sgroup">
              <h3>{g.name}</h3>
              <div class="cboxes">{g.boxes.map((n) => <Cell name={n} />)}</div>
            </div>
          ))}
        </div>
        <div class={`srow n${REGISTRY.length}`}>
          <h3>Registry</h3>
          {REGISTRY.map((n) => <Cell name={n} />)}
        </div>
      </div>
      <p class="stack-note">{fr ? "S'applique à toutes les couches" : "Applies to all layers"}</p>
      {ROWS.map((r) => (
        <div class={`srow n${r.boxes.length}`}>
          <h3>{r.name}</h3>
          {r.boxes.map((n) => <Cell name={n} />)}
        </div>
      ))}
    </div>
  );
}

// "Try it yourself": one click into the demo copy as a student, a teacher or IT, plus a 3-step test case.
//   Shown on the real site when DEMO_URL is set, and on the demo copy itself.
export function TryDemo({ lang }: { lang: Lang }) {
  if (!DEMO_MODE && !DEMO_URL) return null;
  const base = DEMO_MODE ? "" : DEMO_URL;
  const fr = lang === "fr";
  const cards: { role: keyof typeof DEMO_ACCOUNTS; title: string; does: string }[] = [
    { role: "student", title: fr ? "Élève" : "Student",
      does: fr ? "Ouvrir une leçon, poser une question au tuteur, changer de niveau dans Réglages." : "Open a lesson, ask the tutor, switch level A1 to B2 in Settings." },
    { role: "teacher", title: fr ? "Prof" : "Teacher",
      does: fr ? "Approuver les élèves, régler niveau et limite par jour, voir le coût par élève." : "Approve students, set level and daily limit, see the cost per student." },
    { role: "it", title: fr ? "TI" : "IT",
      does: fr ? "Santé du portable, trafic, coût par jour, 20 dernières réponses, désactiver un compte." : "Laptop health, traffic, cost per day, the last 20 answers, turn an account off." },
  ];
  return (
    <section class="try" id="try">
      <p class="eyebrow">{fr ? "Essayez-le en vrai" : "Try the real thing"}</p>
      <h2>{fr ? "La démo tourne sur le portable, maintenant" : "The demo runs on the laptop, right now"}</h2>
      <p class="muted">{fr
        ? "Une copie séparée de l'appli, avec sa propre base de données. Un clic vous connecte avec un compte de test ; chaque clic remet le compte comme au départ."
        : "A separate copy of the app with its own database. One click signs you in to a test account; every click puts that account back as it started."}</p>
      <div class="try-cards">
        {cards.map((c) => (
          <div class="try-card">
            <h3>{c.title}</h3>
            <p>{c.does}</p>
            <a class="btn primary" href={`${base}/demo/${c.role}`}>{fr ? `Essayer en ${c.title.toLowerCase()} →` : `Try as ${c.role === "it" ? "IT" : c.title.toLowerCase()} →`}</a>
            {DEMO_PASSWORD && <p class="creds"><code>{DEMO_ACCOUNTS[c.role].email}</code> · <code>{DEMO_PASSWORD}</code></p>}
          </div>
        ))}
      </div>
      <div class="test-case">
        <h3>{fr ? "Le test en 3 minutes" : "The 3-minute test case"}</h3>
        <ol>
          <li><b>{fr ? "Élève" : "Student"}</b>: {fr
            ? "dans « Saluer et se présenter », demandez « How do I say my name in French? ». La réponse vient du modèle sur le portable de 2016 (environ 10 secondes)."
            : "in \"Say hello and introduce yourself\", ask \"How do I say my name in French?\". The answer comes from the model on the 2016 laptop (about 10 seconds)."}</li>
          <li><b>{fr ? "Prof" : "Teacher"}</b>: {fr
            ? "la question est comptée sous Demo Student, avec son coût (l'électricité seulement)."
            : "the question is counted under Demo Student, with its cost (electricity only)."}</li>
          <li><b>IT</b>: {fr
            ? "elle apparaît dans « 20 dernières réponses » : jetons, attente, coût. Ni nom ni texte."
            : "it shows in \"Last 20 answers\": tokens, wait and cost. No name and no text."}</li>
        </ol>
        <p class="muted small">{fr
          ? "Vous pouvez aussi créer votre propre compte élève sur la démo : le prof de démo l'approuve."
          : "You can also create your own student account on the demo: the demo teacher approves it."}</p>
      </div>
    </section>
  );
}

// Beside the sign-up and sign-in forms: what you are signing in to.
function AuthAside({ lang }: { lang: Lang }) {
  const fr = lang === "fr";
  return (
    <aside class="auth-arch">
      <p class="eyebrow">{t(lang, "aboutEyebrow")}</p>
      <h2>{fr ? "Ce qui tourne derrière ce formulaire" : "What runs behind this form"}</h2>
      <p class="muted small">{fr
        ? "Tout tourne sur un portable de 2016 (8 Go) à l'école, le modèle IA compris : aucune question n'est envoyée à une entreprise d'IA."
        : "All of it runs on a 2016 laptop (8 GB) at the school, the AI model included: no question is sent to an outside AI company."}</p>
      <Stack lang={lang} compact />
      <a class="btn" href="/about">{fr ? "Voir les tests et la feuille de route →" : "See the tests and the roadmap →"}</a>
    </aside>
  );
}

export function About({ lang, person }: { lang: Lang; person: Person | null }) {
  const L = (k: Parameters<typeof t>[1]) => t(lang, k);
  const T = (x: Tx) => x[lang];
  const fr = lang === "fr";
  const label = { yes: L("archYes"), part: L("archPart"), no: L("archNo") };
  const Mark = ({ c }: { c: Check }) => (
    <td><span class={c.ok === true ? "mark ok" : c.ok === false ? "mark bad" : "mark"}>{c.ok === true ? "✓" : c.ok === false ? "✗" : "–"}</span> {T(c.v)}</td>
  );
  return (
    <Layout lang={lang} person={person} title={L("howBuilt")}>
      <section class="page wide about">
        <p class="eyebrow">{L("aboutEyebrow")}</p>
        <h1>{L("aboutTitle")}</h1>
        <p class="lead">{fr
          ? "La pile de référence de Cairn, case par case. Vert : construit ici. Ambre : en partie. Pointillés : laissé de côté exprès."
          : "Cairn's reference stack, box by box. Green: built here. Amber: partly. Dashed: left out on purpose."}</p>

        <TryDemo lang={lang} />

        <h2 class="about-h">{fr ? "La pile de Cairn, remplie" : "Cairn's stack, filled in"}</h2>
        <Stack lang={lang} />

        <h2 class="about-h">{fr ? "Choisir le serveur de modèle : testé comme Cairn le fait" : "Picking the model server: tested the way Cairn does it"}</h2>
        <p class="muted">{fr
          ? "Cairn définit ce qu'une couche doit faire, teste des pièces open source contre ça, et garde la meilleure. Ici, le besoin : tenir dans 8 Go sans déborder, un français juste, des réponses lisibles. Mesuré sur ce portable le 6 décembre."
          : "Cairn defines what a layer must do, tests open source parts against it, and keeps the best fit. Here the need is: fit in 8 GB without spilling, French a learner can trust, answers fast enough to read. Measured on this laptop on 6 December."}</p>
        <div class="table-scroll">
          <table class="ctable">
            <thead><tr>
              <th>{fr ? "Montage" : "Setup"}</th>
              <th>{fr ? "Tient en mémoire" : "Fits in memory"}</th>
              <th>{fr ? "Français juste" : "French is right"}</th>
              <th>{fr ? "Vitesse" : "Speed"}</th>
              <th></th>
            </tr></thead>
            <tbody>
              {TESTED.map((r) => (
                <tr class={r.picked ? "picked" : ""}>
                  <td><b>{r.name}</b><br /><small class="muted">{T(r.how)}</small></td>
                  <Mark c={r.mem} /><Mark c={r.fr} /><Mark c={r.speed} />
                  <td>{r.picked ? <span class="selected">{fr ? "Choisi" : "Selected"}</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 class="about-h">{fr ? "La feuille de route de Cairn (colonne « Now »), ici" : "Cairn's roadmap (the \"Now\" column), here"}</h2>
        <div class="table-scroll">
          <table class="ctable">
            <thead><tr>
              <th>{fr ? "Élément" : "Item"}</th>
              <th>{fr ? "Dans École locale" : "In École locale"}</th>
              <th>{fr ? "Couche" : "Layer"}</th>
            </tr></thead>
            <tbody>
              {ROADMAP.map((r) => (
                <tr>
                  <td><b>{r.item}</b><br /><small class="muted">{T(r.cairn)}</small></td>
                  <td><span class={`arch-state ${r.state}`}>{label[r.state]}</span> {T(r.here)}</td>
                  <td>{r.layer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 class="about-h">{fr ? "Le chemin d'une question" : "The path of one question"}</h2>
        <div class="flow">
          <span>{L("flowStudent")}</span><span>→</span><span>Cloudflare Worker</span><span>→</span><span>Tunnel</span><span>→</span>
          <span>{L("flowApp")}</span><span>→</span><span>Otari</span><span>→</span><span>llama.cpp · Qwen3-4B</span>
        </div>
        <div class="facts">
          <div class="fact"><b>2016</b><small>{L("factLaptop")}</small></div>
          <div class="fact"><b>8 GB</b><small>{L("factMemory")}</small></div>
          <div class="fact"><b>3.35 GB</b><small>{L("factModel")}</small></div>
          <div class="fact"><b>0</b><small>{L("factPorts")}</small></div>
        </div>

        <details class="more">
          <summary>{fr ? "Chaque case en mots simples" : "Every box in plain words"}</summary>
          <div class="table-scroll">
            <table class="ctable">
              <thead><tr><th>{fr ? "Case de Cairn" : "Cairn box"}</th><th>{fr ? "État" : "State"}</th><th>{fr ? "Ce qui la remplit ici" : "What fills it here"}</th></tr></thead>
              <tbody>
                {Object.entries(BOX).map(([name, b]) => (
                  <tr><td><b>{name}</b></td><td><span class={`arch-state ${b.state}`}>{label[b.state]}</span></td><td>{T(b.what)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <p class="muted small">{L("aboutFoot")} <a href="https://github.com/thoufeekx/ecole-locale">github.com/thoufeekx/ecole-locale</a></p>
      </section>
    </Layout>
  );
}
