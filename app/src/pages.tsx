// The menus on the table: every screen, made on the server as plain HTML.
// No front-end framework: one CSS file and one small script keep the app light.
import type { Child } from "hono/jsx";
import { raw } from "hono/html";
import type { Lang, Level, Person } from "./auth.ts";
import { LEVELS } from "./auth.ts";
import type { Lesson } from "./curriculum.ts";
import { t } from "./i18n.ts";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// A fingerprint of the CSS and JS, added to their links: a new version gets a new link,
//   so browsers never keep using an old copy after an update (NOTES 23).
const ASSET_V = createHash("sha256")
  .update(readFileSync(new URL("../web/style.css", import.meta.url))).update(readFileSync(new URL("../web/app.js", import.meta.url)))
  .digest("hex").slice(0, 10);

function Layout(props: { lang: Lang; person?: Person | null; title: string; children: Child }) {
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
            {person && <a href="/settings">{t(lang, "settings")}</a>}
            <form method="post" action="/lang" class="lang">
              <button name="lang" value="en" class={lang === "en" ? "on" : ""} aria-pressed={lang === "en"}>EN</button>
              <button name="lang" value="fr" class={lang === "fr" ? "on" : ""} aria-pressed={lang === "fr"}>FR</button>
            </form>
            {person && <button class="ghost" data-signout>{t(lang, "signOut")}</button>}
          </nav>
        </header>
        <main>{props.children}</main>
        <footer class="foot">{t(lang, "footer")}</footer>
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
    </Layout>
  );
}

export function SignUp({ lang, as }: { lang: Lang; as?: string }) {
  const pick = as === "teacher" || as === "it" ? as : "student";
  return (
    <Layout lang={lang} title={t(lang, "createAccount")}>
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
    </Layout>
  );
}

export function SignIn({ lang }: { lang: Lang }) {
  return (
    <Layout lang={lang} title={t(lang, "signIn")}>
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

export function StudentHome(p: { lang: Lang; person: Person; lessons: Lesson[]; done: Set<string>; used: number }) {
  const { lang, person } = p;
  const count = p.lessons.filter((l) => p.done.has(l.id)).length;
  return (
    <Layout lang={lang} person={person} title={t(lang, "lessons")}>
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
        <a href="/learn/practice" class="lesson-row free">
          <span class="num">?</span>
          <span><strong>{t(lang, "freePractice")}</strong><br /><small class="muted">{t(lang, "freePracticeBody")}</small></span>
        </a>
        <p class="muted small">{p.used} / {person.dailyLimit} {t(lang, "questionsToday")}</p>
      </section>
    </Layout>
  );
}

export function LessonPage(p: { lang: Lang; person: Person; lesson?: Lesson; isDone: boolean; used: number }) {
  const { lang, person, lesson } = p;
  const strings = { thinking: t(lang, "thinking"), thinking2: t(lang, "thinking2"), thinking3: t(lang, "thinking3"), aiNote: t(lang, "aiNote"), error: t(lang, "errorTryAgain"), limit: t(lang, "limitReached") };
  const starters = lesson ? lesson.starters.map((s) => s[lang]) : [];
  return (
    <Layout lang={lang} person={person} title={lesson ? lesson.title[lang] : t(lang, "freePractice")}>
      <section class="page">
        <a href="/learn" class="muted small">← {t(lang, "back")}</a>
        <div class="page-head">
          <h1>{lesson ? lesson.title[lang] : t(lang, "freePractice")}</h1>
          <span class="chip accent">{person.level}</span>
        </div>
        {lesson && (
          <div class="card">
            <h3>{t(lang, "whatYouLearn")}</h3>
            <p>{lesson.goal[lang]}</p>
            <h3>{t(lang, "keyPhrases")}</h3>
            <table class="phrases">
              {lesson.phrases.map((ph) => <tr><td lang="fr">{ph.fr}</td><td class="muted">{ph.en}</td></tr>)}
            </table>
            <form method="post" action={`/learn/${lesson.id}/done`}>
              <button class={`btn ${p.isDone ? "" : "primary"}`} disabled={p.isDone}>{p.isDone ? `✓ ${t(lang, "done")}` : t(lang, "markDone")}</button>
            </form>
          </div>
        )}
        <h2>{t(lang, "practice")}</h2>
        {/* The conversation is kept in this browser only (never on the server), per person and lesson,
            so a reload or a language switch doesn't lose it. Signing out wipes it (shared school computers). */}
        <div id="chat" class="chat" data-user={person.id} data-lesson={lesson?.id ?? "practice"} data-strings={JSON.stringify(strings)}>
          <div class="starters">
            {starters.map((s) => <button class="chip-btn" data-starter={s}>{s}</button>)}
          </div>
        </div>
        <form id="ask" class="ask">
          <input name="q" autocomplete="off" placeholder={t(lang, "askPlaceholder")} maxlength={800} required />
          <button class="btn primary" type="submit">{t(lang, "send")}</button>
        </form>
        <p class="row muted small chat-foot">
          <span><span id="used">{p.used}</span> / {person.dailyLimit} {t(lang, "questionsToday")}</span>
          <button type="button" class="ghost" id="clear-chat" hidden>{t(lang, "clearChat")}</button>
        </p>
      </section>
    </Layout>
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

const usd = (n: number) => `$${n < 0.01 ? n.toFixed(4) : n.toFixed(2)}`;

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
export type TrafficDay = { day: string; pages: number; signins: number; signinFails: number; signups: number; badCodes: number; questions: number };
export type AccountRow = { id: string; name: string; email: string; role: string; status: string; level: string; createdAt: string | number; questions: number; lastSeen: string | number | null };
type ItData = { traffic: TrafficDay[]; totals: { q: number; cost: number; ms: number }; byLevel: { level: string; q: number; cost: number }[]; accounts: AccountRow[] };

const shortDate = (v: string | number | null) => {
  if (v === null || v === undefined || v === "") return "—";
  const d = new Date(typeof v === "number" ? v : String(v));
  return isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 16).replace("T", " ");
};

export function System(p: { lang: Lang; person: Person; h: Health; it?: ItData }) {
  const { lang, person, h, it } = p;
  const state = (ok: boolean) => <span class={ok ? "ok" : "bad"}>{t(lang, ok ? "running" : "down")}</span>;
  const max = it ? Math.max(1, ...it.traffic.map((d) => d.pages)) : 1;
  return (
    <Layout lang={lang} person={person} title={t(lang, "system")}>
      <section class={it ? "page wide" : "page"}>
        <h1>{t(lang, "system")}</h1>
        <div class="rows">
          <div class="row-item"><span>{t(lang, "model")} · Qwen3-4B (4-bit, llama.cpp)</span>{state(h.model)}</div>
          <div class="row-item"><span>{t(lang, "gateway")}</span>{state(h.gateway)}</div>
          <div class="row-item"><span>{t(lang, "memory")}</span><span>{h.memUsedGb.toFixed(1)} / {h.memTotalGb.toFixed(1)} GB</span></div>
          <div class="row-item"><span>{t(lang, "avgWait")}</span><span>{h.avgWaitS.toFixed(1)} s</span></div>
          <div class="row-item"><span>{t(lang, "answers")}</span><span>{h.answersToday}</span></div>
        </div>

        {it && (
          <>
            <h2>{t(lang, "data")}</h2>
            <div class="metrics">
              <div class="metric"><small>{t(lang, "accounts")}</small><b>{it.accounts.length}</b></div>
              <div class="metric"><small>{t(lang, "questions")}</small><b>{it.totals.q}</b></div>
              <div class="metric"><small>{t(lang, "totalCost")}</small><b>{usd(it.totals.cost)}</b></div>
            </div>
            <div class="rows gap-top">
              {["student", "teacher", "it"].map((r) => (
                <div class="row-item"><span>{t(lang, r === "student" ? "aStudent" : r === "teacher" ? "aTeacher" : "anIt")}</span>
                  <span class="muted small">{STATUS_KEYS.map((st) => `${t(lang, st)} ${it.accounts.filter((a) => a.role === r && a.status === st).length}`).join(" · ")}</span></div>
              ))}
              {it.byLevel.map((l) => (
                <div class="row-item"><span>{t(lang, "level")} {l.level}</span><span class="muted small">{l.q} q · {usd(l.cost)}</span></div>
              ))}
            </div>

            <h2>{t(lang, "traffic")} <span class="muted small">· {t(lang, "last14")}</span></h2>
            <div class="table-wrap">
              <table class="data">
                <thead><tr><th>{t(lang, "day")}</th><th>{t(lang, "pageViews")}</th><th></th><th>{t(lang, "signIns")}</th><th>{t(lang, "failedSignIns")}</th><th>{t(lang, "signUps")}</th><th>{t(lang, "wrongCodes")}</th><th>{t(lang, "questions")}</th></tr></thead>
                <tbody>
                  {it.traffic.map((d) => (
                    <tr>
                      <td>{d.day.slice(5)}</td><td>{d.pages}</td>
                      <td class="bar-cell"><progress max={max} value={d.pages}>{d.pages}</progress></td>
                      <td>{d.signins}</td><td class={d.signinFails > 10 ? "bad" : ""}>{d.signinFails}</td><td>{d.signups}</td>
                      <td class={d.badCodes > 0 ? "bad" : ""}>{d.badCodes}</td><td>{d.questions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 id="accounts">{t(lang, "accounts")}</h2>
            <div class="rows">
              {it.accounts.map((a) => (
                <div class="row-item">
                  <span><strong>{a.name}</strong> <span class="muted small">· {a.email} · {t(lang, "joined")} {shortDate(a.createdAt)} · {t(lang, "lastSeen")} {shortDate(a.lastSeen)} · {a.questions} q</span></span>
                  {a.id === person.id ? <span class="chip accent">{t(lang, "you")}</span> : (
                    <form method="post" action={`/system/accounts/${a.id}`} class="row inline">
                      <select name="role" aria-label={t(lang, "role")}>
                        {(["student", "teacher", "it"] as const).map((r) => <option value={r} selected={a.role === r}>{t(lang, r === "student" ? "aStudent" : r === "teacher" ? "aTeacher" : "anIt")}</option>)}
                      </select>
                      <select name="status" aria-label={t(lang, "status")}>
                        {STATUS_KEYS.map((st) => <option value={st} selected={a.status === st}>{t(lang, st)}</option>)}
                      </select>
                      <button class="btn">{t(lang, "save")}</button>
                    </form>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
        <p class="muted small">{t(lang, "privacy")}</p>
      </section>
    </Layout>
  );
}

const STATUS_KEYS = ["pending", "approved", "rejected", "disabled"] as const;
