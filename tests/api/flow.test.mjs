// End-to-end test of the whole flow through the real stack (app -> Otari -> llama.cpp).
// Runs against a throwaway app instance with its own empty database. No dependencies: Node 22 only.
// Usage: BASE=http://ecole-app-test:3000 node tests/api/flow.test.mjs
import assert from "node:assert/strict";

const BASE = process.env.BASE ?? "http://127.0.0.1:3001";
const ORIGIN = process.env.ORIGIN ?? BASE;
const stamp = Date.now();

let clients = 0;
function client() {
  const jar = new Map();
  const ip = `10.9.0.${++clients}`; // each test person has their own address, like real visitors (rate limits are per address)
  return async function req(path, { method = "GET", json, form } = {}) {
    const headers = { Origin: ORIGIN, "x-client-ip": ip, Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join("; ") };
    let body;
    if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
    if (form) { headers["Content-Type"] = "application/x-www-form-urlencoded"; body = new URLSearchParams(form).toString(); }
    const res = await fetch(BASE + path, { method, headers, body, redirect: "manual" });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    const text = await res.text();
    return { status: res.status, location: res.headers.get("location"), text, json: () => JSON.parse(text) };
  };
}

const step = async (name, fn) => {
  const t = Date.now();
  try { await fn(); console.log(`ok   ${name} (${Date.now() - t} ms)`); }
  catch (e) { console.log(`FAIL ${name}: ${e.message}`); process.exitCode = 1; throw e; }
};

const teacher = client();
const student = client();
let studentId;

await step("home page renders in English", async () => {
  const r = await client()("/");
  assert.equal(r.status, 200);
  assert.match(r.text, /^<!DOCTYPE html>/);
  assert.match(r.text, /Create account/);
  assert.match(r.text, /\/static\/style\.css\?v=[0-9a-f]{10}/, "styles carry a version, so updates reach every browser");
  assert.match(r.text, /class="home-arch"[\s\S]*Model Gateway/, "the landing page shows Cairn's stack");
  for (const path of ["/signup", "/signin"]) {
    const page = await client()(path);
    assert.match(page.text, /class="auth-arch"[\s\S]*Model Gateway/, `${path} shows the stack next to the form`);
  }
});

const TEACHER_CODE = process.env.TEACHER_CODE ?? "11112222";
const IT_CODE = process.env.IT_CODE ?? "33334444";
const signup = (c, who, extra = {}) => c("/api/auth/sign-up/email", { method: "POST", json: { password: "long-pass-1234", level: "A1", lang: "en", ...who, ...extra } });

await step("the How it's built page maps the app onto Cairn's architecture", async () => {
  const r = await client()("/about");
  assert.equal(r.status, 200);
  assert.match(r.text, /Model Gateway/);
  assert.match(r.text, /Hardware-to-Model Selector/);
  assert.match(r.text, /Selected/, "the tested-parts table marks the pick");
  assert.match(r.text, /Starter recipes/, "the roadmap table is there");
});

await step("security headers are on every page", async () => {
  const res = await fetch(BASE + "/");
  assert.match(res.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
});

await step("a wrong institution code does not make a teacher", async () => {
  const r = await signup(client(), { name: "Fake Prof", email: `fake-${stamp}@ecole.test` }, { accountType: "teacher", code: "00000000" });
  assert.equal(r.status, 403, r.text);
  assert.match(r.text, /institution code/);
});

await step("five wrong codes lock that address out, even with the right code after", async () => {
  const guesser = client();
  for (let i = 0; i < 5; i++) {
    const r = await signup(guesser, { name: "Guess", email: `guess-${i}-${stamp}@ecole.test` }, { accountType: "teacher", code: String(10000000 + i) });
    assert.equal(r.status, 403, `try ${i + 1}: ${r.text}`);
    await new Promise((ok) => setTimeout(ok, 10500)); // Better Auth allows 3 tries, then 10 quiet seconds
  }
  const r = await signup(guesser, { name: "Guess", email: `guess-ok-${stamp}@ecole.test` }, { accountType: "teacher", code: TEACHER_CODE });
  assert.equal(r.status, 429, r.text);
  assert.match(r.text, /wrong codes/);
});

await step("teacher signs up with the institution code and lands on the class page", async () => {
  const r = await signup(teacher, { name: "Prof Test", email: `prof-${stamp}@ecole.test` }, { accountType: "teacher", code: TEACHER_CODE });
  assert.equal(r.status, 200, r.text);
  const home = await teacher("/");
  assert.equal(home.location, "/teacher");
});

await step("student signs up and waits for approval", async () => {
  const r = await signup(student, { name: "Amira Test", email: `amira-${stamp}@ecole.test` });
  assert.equal(r.status, 200, r.text);
  const learn = await student("/learn");
  assert.match(learn.text, /Your teacher will approve your account/);
});

await step("a pending student cannot ask the tutor", async () => {
  const r = await student("/api/ask", { method: "POST", json: { question: "Hello?" } });
  assert.equal(r.status, 403);
});

await step("a student cannot make themselves a teacher", async () => {
  const sneaky = client();
  await sneaky("/api/auth/sign-up/email", { method: "POST", json: { name: "Sneaky", email: `sneaky-${stamp}@ecole.test`, password: "sneaky-pass-123", role: "teacher", status: "approved" } });
  const home = await sneaky("/");
  assert.equal(home.location, "/learn", "still a student");
  const learn = await sneaky("/learn");
  assert.match(learn.text, /Your teacher will approve your account/, "still waiting");
});

await step("picking Teacher without a code is refused", async () => {
  const r = await signup(client(), { name: "No Code", email: `nocode-${stamp}@ecole.test` }, { accountType: "teacher" });
  assert.equal(r.status, 403, r.text);
});

await step("a student cannot open the teacher page", async () => {
  const r = await student("/teacher");
  assert.equal(r.location, "/");
});

await step("teacher sees the student waiting and approves them", async () => {
  const page = await teacher("/teacher");
  const row = page.text.split('class="row-item"').find((r) => r.includes("Amira Test"));
  const m = row?.match(/action="\/teacher\/([^/"]+)\/approve"/);
  assert.ok(m, "an Approve button for the student");
  studentId = m[1];
  const r = await teacher(`/teacher/${studentId}/approve`, { method: "POST", form: {} });
  assert.equal(r.status, 302);
});

await step("approved student sees five A1 lessons", async () => {
  const r = await student("/learn");
  assert.match(r.text, /Say hello and introduce yourself/);
  assert.equal((r.text.match(/class="lesson-row"/g) ?? []).length, 5);
  assert.match(r.text, /id="chat-list"/, "the history panel is there");
});

let answer;
await step("student asks the tutor inside lesson A1-1 (through Otari)", async () => {
  const r = await student("/api/ask", { method: "POST", json: { question: "How do I say my name in French?", lessonId: "a1-1", history: [] } });
  assert.equal(r.status, 200, r.text);
  answer = r.json();
  assert.ok(answer.answer.length > 10, "a real answer");
  assert.ok(!/<think>/.test(answer.answer), "no thinking out loud");
  assert.equal(answer.used, 1);
  console.log(`     answer in ${answer.seconds} s: ${answer.answer.slice(0, 140).replace(/\n/g, " ")}`);
});

await step("student marks the lesson done", async () => {
  const r = await student("/learn/a1-1/done", { method: "POST", form: {} });
  assert.equal(r.status, 302);
  const page = await student("/learn");
  assert.match(page.text, /1\/5/);
});

await step("teacher sees the question and its cost", async () => {
  const r = await teacher("/teacher");
  assert.match(r.text, /1 lessons/);
  assert.match(r.text, /1 q/);
});

await step("teacher sets a daily limit of 1, and the student is stopped", async () => {
  await teacher(`/teacher/${studentId}/settings`, { method: "POST", form: { level: "A1", dailyLimit: "1" } });
  const r = await student("/api/ask", { method: "POST", json: { question: "One more?" } });
  assert.equal(r.status, 429);
});

await step("a student changes their own level in Settings", async () => {
  const r = await student("/settings", { method: "POST", form: { level: "B1", lang: "en" } });
  assert.equal(r.location, "/settings?saved=1");
  const home = await student("/learn");
  assert.match(home.text, /Level B1/);
  await student("/settings", { method: "POST", form: { level: "Z9", lang: "en" } });
  assert.match((await student("/learn")).text, /Level B1/, "a made-up level is ignored");
  await student("/settings", { method: "POST", form: { level: "A1", lang: "en" } });
});

await step("the interface switches to French", async () => {
  await student("/lang", { method: "POST", form: { lang: "fr" } });
  const r = await student("/learn");
  assert.match(r.text, /Saluer et se présenter/);
});

await step("a post from another site is refused", async () => {
  const res = await fetch(`${BASE}/lang`, { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/x-www-form-urlencoded" }, body: "lang=fr", redirect: "manual" });
  assert.equal(res.status, 403);
});

const it = client();
await step("IT signs up with the IT code and sees health, data, traffic and accounts", async () => {
  const r = await signup(it, { name: "IT Test", email: `it-${stamp}@ecole.test` }, { accountType: "it", code: IT_CODE });
  assert.equal(r.status, 200, r.text);
  assert.equal((await it("/")).location, "/system");
  const page = await it("/system");
  assert.match(page.text, /Is it working\?/);
  assert.match(page.text, /Last 20 answers/);
  assert.match(page.text, /<svg /, "charts are drawn");
  assert.match(page.text, /Wrong codes/);
  assert.match(page.text, /<td class="bad">[1-9]\d*<\/td>/, "today's wrong-code attempts are counted");
  assert.match(page.text, /Amira Test/);
});

await step("the teacher sees health only, not accounts", async () => {
  const page = await teacher("/system");
  assert.equal(page.status, 200);
  assert.doesNotMatch(page.text, /Amira Test/);
  const r = await teacher(`/system/accounts/${studentId}`, { method: "POST", form: { role: "teacher", status: "approved" } });
  assert.equal(r.location, "/");
});

await step("IT turns the student's account off: signed out and blocked", async () => {
  const r = await it(`/system/accounts/${studentId}`, { method: "POST", form: { role: "student", status: "disabled" } });
  assert.equal(r.status, 302);
  const ask = await student("/api/ask", { method: "POST", json: { question: "Still there?" } });
  assert.notEqual(ask.status, 200);
  const signin = client();
  await signin("/api/auth/sign-in/email", { method: "POST", json: { email: `amira-${stamp}@ecole.test`, password: "long-pass-1234" } });
  const page = await signin("/learn");
  assert.equal(page.status, 403);
  assert.match(page.text, /This account is turned off|Ce compte est désactivé/); // the student chose French earlier
});

await step("IT cannot change their own account (no lock-out)", async () => {
  const page = await it("/system");
  const myId = page.text.split('class="row-item"').find((r) => r.includes("IT Test"));
  assert.ok(myId && !myId.includes("/system/accounts/"), "no form on your own row");
});

console.log(process.exitCode ? "\nSome steps failed." : "\nAll steps passed.");
