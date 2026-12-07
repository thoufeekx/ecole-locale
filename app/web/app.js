// The only browser script: sign-up, sign-in, sign-out, and the tutor chat.
// Conversation history lives only in this page; the server never stores it.
const $ = (s, el = document) => el.querySelector(s);

async function post(url, data) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  let body = {};
  try { body = await res.json(); } catch {}
  return { ok: res.ok, status: res.status, body };
}

function authForm(id, url, extra) {
  const form = $(id);
  if (!form) return;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $(".error", form);
    err.hidden = true;
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    const data = Object.fromEntries(new FormData(form));
    const r = await post(url, { ...data, ...extra(form) });
    btn.disabled = false;
    if (r.ok) { location.href = "/"; return; }
    err.textContent = r.body.message || "Something went wrong. Try again.";
    err.hidden = false;
  });
}
// Sign-up: staff (teacher, IT) type the institution code; students pick their level instead.
const typeBox = $("#account-type");
if (typeBox) {
  const sync = () => {
    const type = $("input[name=accountType]:checked", typeBox)?.value || "student";
    $("#code-box").hidden = type === "student";
    $("#code-box input").required = type !== "student";
    $("#level-box").hidden = type !== "student";
  };
  typeBox.addEventListener("change", sync);
  sync();
}
authForm("#signup", "/api/auth/sign-up/email", (f) => ({ lang: f.dataset.lang || "en" }));
authForm("#signin", "/api/auth/sign-in/email", () => ({}));

document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-signout]")) {
    clearChats(); // shared school computers: the next person must not see this conversation
    await post("/api/auth/sign-out", {});
    location.href = "/";
  }
});

// ---------- saved conversations (this browser only) ----------
const CHAT_PREFIX = "ecole:chat:";
function clearChats() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(CHAT_PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch {}
}
$("#clear-all-chats")?.addEventListener("click", (e) => {
  clearChats();
  e.target.disabled = true;
  e.target.textContent = "✓";
});

// ---------- tutor chat ----------
const chat = $("#chat");
const ask = $("#ask");
if (chat && ask) {
  const s = JSON.parse(chat.dataset.strings);
  const lessonKey = chat.dataset.lesson || "practice";
  const lessonId = lessonKey === "practice" ? undefined : lessonKey;
  const storeKey = `${CHAT_PREFIX}${chat.dataset.user}:${lessonKey}`;
  const MAX_SAVED = 40; // messages kept per lesson
  let history = [];
  try { history = JSON.parse(localStorage.getItem(storeKey) || "[]"); } catch { history = []; }
  const save = () => { try { localStorage.setItem(storeKey, JSON.stringify(history.slice(-MAX_SAVED))); } catch {} };
  const clearBtn = $("#clear-chat");

  const bubble = (cls, text) => {
    const el = document.createElement("div");
    el.className = `msg ${cls}`;
    el.textContent = text;
    chat.appendChild(el);
    el.scrollIntoView({ block: "end", behavior: "smooth" });
    return el;
  };

  // Bring back this lesson's conversation after a reload or a language switch.
  const showTutor = (text, note) => {
    const el = bubble("tutor", text);
    el.lang = "fr";
    const n = document.createElement("small");
    n.className = "ai-note";
    n.textContent = note;
    el.appendChild(n);
  };
  if (history.length) {
    $(".starters", chat)?.remove();
    for (const m of history) m.role === "user" ? bubble("me", m.content) : showTutor(m.content, s.aiNote);
    clearBtn.hidden = false;
  }
  clearBtn?.addEventListener("click", () => {
    history = [];
    try { localStorage.removeItem(storeKey); } catch {}
    location.reload();
  });

  async function send(question) {
    $(".starters", chat)?.remove();
    bubble("me", question);
    // While the tutor works: three bouncing dots and a line that moves on, so the wait never looks frozen.
    const wait = bubble("tutor pending", "");
    const line = document.createElement("span");
    line.textContent = s.thinking;
    const dots = document.createElement("span");
    dots.className = "dots";
    dots.setAttribute("aria-hidden", "true");
    dots.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    wait.append(line, dots);
    wait.setAttribute("role", "status");
    const steps = [setTimeout(() => (line.textContent = s.thinking2), 4000), setTimeout(() => (line.textContent = s.thinking3), 11000)];
    const input = $("input", ask);
    input.disabled = true;
    const r = await post("/api/ask", { question, lessonId, history: history.slice(-6) });
    input.disabled = false;
    input.focus();
    steps.forEach(clearTimeout);
    wait.remove();
    if (r.ok) {
      showTutor(r.body.answer, `${s.aiNote} · ${r.body.seconds} s`);
      history.push({ role: "user", content: question }, { role: "assistant", content: r.body.answer });
      save();
      clearBtn.hidden = false;
      const used = $("#used");
      if (used) used.textContent = r.body.used;
    } else {
      bubble("tutor error", r.status === 429 ? s.limit : s.error);
    }
  }

  ask.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("input", ask);
    const q = input.value.trim();
    if (!q) return;
    input.value = "";
    send(q);
  });
  chat.addEventListener("click", (e) => {
    const b = e.target.closest("[data-starter]");
    if (b) send(b.dataset.starter);
  });
}
