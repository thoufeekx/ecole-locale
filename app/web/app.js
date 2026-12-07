// The only browser script: sign-up, sign-in, sign-out, the tutor chat and its history panel.
// Conversations live only in this browser (localStorage); the server never stores them.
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

// ---------- saved conversations (this browser only) ----------
// One entry per chat: ecole:chat:<user>:<chatId> = { lesson, title, updated, messages: [{role, content}] }
// chatId is the lesson id for a lesson's chat, or "p-<time>" for a free-practice chat.
const CHAT_PREFIX = "ecole:chat:";
const MAX_SAVED = 40; // messages kept per chat
const MAX_CHATS = 30; // chats kept per person

function clearChats() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(CHAT_PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch {}
}
function readChat(key) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(v)) return { lesson: "", title: "", updated: 0, messages: v }; // older format
    return v && Array.isArray(v.messages) ? v : null;
  } catch { return null; }
}
function listChats(user) {
  const out = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith(`${CHAT_PREFIX}${user}:`)) continue;
      const c = readChat(k);
      if (c && c.messages.length) out.push({ id: k.slice(`${CHAT_PREFIX}${user}:`.length), ...c });
    }
  } catch {}
  return out.sort((a, b) => b.updated - a.updated);
}
const chatHref = (c) => (c.id.startsWith("p-") ? `/learn/practice?c=${encodeURIComponent(c.id)}` : `/learn/${encodeURIComponent(c.id)}`);

document.addEventListener("click", async (e) => {
  if (e.target.closest("[data-signout]")) {
    clearChats(); // shared school computers: the next person must not see this conversation
    await post("/api/auth/sign-out", {});
    location.href = "/";
  }
  if (e.target.closest("[data-side-toggle]")) $("#side")?.classList.toggle("open");
});
$("#clear-all-chats")?.addEventListener("click", (e) => {
  clearChats();
  e.target.disabled = true;
  e.target.textContent = "✓";
});

// ---------- the history panel ----------
const side = $("#side");
function renderSide() {
  if (!side) return;
  const list = $("#chat-list", side);
  const user = side.dataset.user;
  const chats = listChats(user);
  list.textContent = "";
  if (!chats.length) {
    const p = document.createElement("p");
    p.className = "muted small side-empty";
    p.textContent = side.dataset.empty;
    list.appendChild(p);
    return;
  }
  for (const c of chats) {
    const row = document.createElement("div");
    row.className = `side-chat ${c.id === side.dataset.active ? "on" : ""}`;
    const a = document.createElement("a");
    a.href = chatHref(c);
    a.className = "side-text";
    a.textContent = c.title || side.dataset.untitled;
    a.title = a.textContent;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "side-del";
    del.textContent = "×";
    del.setAttribute("aria-label", side.dataset.delete);
    del.addEventListener("click", () => {
      try { localStorage.removeItem(`${CHAT_PREFIX}${user}:${c.id}`); } catch {}
      if (c.id === side.dataset.active) location.href = "/learn";
      else renderSide();
    });
    row.append(a, del);
    list.appendChild(row);
  }
}

// ---------- tutor chat ----------
const chat = $("#chat");
const ask = $("#ask");
if (chat && ask) {
  const s = JSON.parse(chat.dataset.strings);
  const user = chat.dataset.user;
  const lessonId = chat.dataset.lesson || undefined;

  // Which chat is this? A lesson has one chat; free practice can have many (?c=p-...).
  const params = new URLSearchParams(location.search);
  let chatId = lessonId;
  if (!chatId) {
    chatId = !params.get("new") && /^p-\d+$/.test(params.get("c") || "") ? params.get("c") : `p-${Date.now()}`;
    history.replaceState(null, "", `/learn/practice?c=${chatId}`); // a reload keeps this chat
  }
  if (side) side.dataset.active = chatId;
  const storeKey = `${CHAT_PREFIX}${user}:${chatId}`;
  const saved = readChat(storeKey) || { lesson: lessonId || "", title: "", updated: 0, messages: [] };
  const messages = saved.messages;
  const clearBtn = $("#clear-chat");

  const save = () => {
    try {
      saved.title = saved.title || (messages.find((m) => m.role === "user")?.content || "").slice(0, 48);
      localStorage.setItem(storeKey, JSON.stringify({ lesson: lessonId || "", title: saved.title, updated: Date.now(), messages: messages.slice(-MAX_SAVED) }));
      listChats(user).slice(MAX_CHATS).forEach((c) => localStorage.removeItem(`${CHAT_PREFIX}${user}:${c.id}`)); // keep the newest
    } catch {}
    renderSide();
  };

  const scroll = (el) => el.scrollIntoView({ block: "end", behavior: "smooth" });
  const mine = (text) => {
    const el = document.createElement("div");
    el.className = "msg me";
    el.textContent = text;
    chat.appendChild(el);
    scroll(el);
  };
  const tutorRow = (cls) => {
    const row = document.createElement("div");
    row.className = "msg-row";
    const av = document.createElement("span");
    av.className = "avatar";
    av.textContent = "É";
    const el = document.createElement("div");
    el.className = `msg tutor ${cls}`;
    row.append(av, el);
    chat.appendChild(row);
    return { row, el };
  };
  const showTutor = (text, note) => {
    const { row, el } = tutorRow("");
    el.lang = "fr";
    el.textContent = text;
    const n = document.createElement("small");
    n.className = "ai-note";
    n.textContent = note;
    el.appendChild(n);
    scroll(row);
  };
  const started = () => {
    $(".starters", chat)?.remove();
    const hero = $("#chat-hero");
    if (hero) hero.hidden = true;
    const card = $("#lesson-card");
    if (card) card.open = false; // the lesson card folds away once the conversation starts
    if (clearBtn) clearBtn.hidden = false;
  };

  // Bring back this chat after a reload, a language switch, or a click in the history panel.
  if (messages.length) {
    started();
    for (const m of messages) m.role === "user" ? mine(m.content) : showTutor(m.content, s.aiNote);
  }
  clearBtn?.addEventListener("click", () => {
    try { localStorage.removeItem(storeKey); } catch {}
    location.href = lessonId ? location.pathname : "/learn/practice?new=1";
  });

  async function send(question) {
    started();
    mine(question);
    // While the tutor works: three bouncing dots and a line that moves on, so the wait never looks frozen.
    const { row: wait, el: pend } = tutorRow("pending");
    pend.setAttribute("role", "status");
    const line = document.createElement("span");
    line.textContent = s.thinking;
    const dots = document.createElement("span");
    dots.className = "dots";
    dots.setAttribute("aria-hidden", "true");
    dots.append(document.createElement("i"), document.createElement("i"), document.createElement("i"));
    pend.append(line, dots);
    scroll(wait);
    const steps = [setTimeout(() => (line.textContent = s.thinking2), 4000), setTimeout(() => (line.textContent = s.thinking3), 11000)];
    const input = $("input", ask);
    input.disabled = true;
    const r = await post("/api/ask", { question, lessonId, history: messages.slice(-6) });
    input.disabled = false;
    input.focus();
    steps.forEach(clearTimeout);
    wait.remove();
    if (r.ok) {
      showTutor(r.body.answer, `${s.aiNote} · ${r.body.seconds} s`);
      messages.push({ role: "user", content: question }, { role: "assistant", content: r.body.answer });
      save();
      const used = $("#used");
      if (used) used.textContent = r.body.used;
    } else {
      const { row, el } = tutorRow("error");
      el.textContent = r.status === 429 ? s.limit : s.error;
      scroll(row);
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
renderSide(); // after the chat above has set which one is active
