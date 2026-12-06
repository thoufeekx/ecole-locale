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
});

const STAFF_CODE = process.env.STAFF_CODE ?? "";
if (STAFF_CODE) await step("nobody can take the teacher's email without the staff code", async () => {
  const thief = client();
  const r = await thief("/api/auth/sign-up/email", { method: "POST", json: { name: "Thief", email: "teacher@ecole.test", password: "thief-pass-1234", code: "wrong" } });
  assert.equal(r.status, 403, r.text);
});

await step("security headers are on every page", async () => {
  const res = await fetch(BASE + "/");
  assert.match(res.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
  assert.equal(res.headers.get("x-frame-options"), "DENY");
});

await step("teacher signs up and lands on the class page", async () => {
  const r = await teacher("/api/auth/sign-up/email", { method: "POST", json: { name: "Prof Test", email: "teacher@ecole.test", password: "teacher-pass-123", level: "A1", lang: "en", ...(STAFF_CODE ? { code: STAFF_CODE } : {}) } });
  assert.equal(r.status, 200, r.text);
  const home = await teacher("/");
  assert.equal(home.location, "/teacher");
});

await step("student signs up and waits for approval", async () => {
  const r = await student("/api/auth/sign-up/email", { method: "POST", json: { name: "Amira Test", email: `amira-${stamp}@ecole.test`, password: "student-pass-123", level: "A1", lang: "en" } });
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

await step("the interface switches to French", async () => {
  await student("/lang", { method: "POST", form: { lang: "fr" } });
  const r = await student("/learn");
  assert.match(r.text, /Saluer et se présenter/);
});

await step("a post from another site is refused", async () => {
  const res = await fetch(`${BASE}/lang`, { method: "POST", headers: { Origin: "https://evil.example", "Content-Type": "application/x-www-form-urlencoded" }, body: "lang=fr", redirect: "manual" });
  assert.equal(res.status, 403);
});

console.log(process.exitCode ? "\nSome steps failed." : "\nAll steps passed.");
