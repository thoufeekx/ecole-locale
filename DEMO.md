# Demo: École locale in 5 minutes

> **Live demo anyone can try:** https://ecole-demo.thoufeekxlabs.com, or the "Try as student / teacher / IT" buttons on https://ecole.thoufeekxlabs.com/about.
> It's a separate copy with its own database, so the real accounts are never exposed. Each click resets that test account. In the call, share /about and let Jérôme click.

Live: https://ecole.thoufeekxlabs.com · Code: https://github.com/thoufeekx/ecole-locale
Runs on a 2016 laptop with 8 GB of memory, at home, behind a Cloudflare Tunnel (no open port).
Staff codes are not in this file: they are in the laptop's `.env`.

## Before the call (2 minutes)
- Open three tabs, already signed in: a **student**, the **teacher**, the **IT** account.
- Open https://ecole.thoufeekxlabs.com/about in a fourth tab.
- Ask the tutor one question so the model is warm (the first answer after a while is slower).

## The story (say this first, 30 seconds)
"Small schools can't afford AI tutors, and the ones they can buy send student data to someone else's cloud.
I took Cairn's stack and built a French tutor that runs on the school's own old laptop. Here it is, live."

## 1. How it's built (1 minute): tab /about
- "This is Cairn's reference architecture. Each box shows what fills it in my app."
- Model Gateway = **Otari**: every question goes through it, with a budget and cost per student.
- Model Server: "I ran Cairn's vLLM recipe first and measured it. On 8 GB it got killed for lack of memory,
  so I kept Otari and moved to llama.cpp with Qwen3-4B 4-bit: 3.35 GB, French scored 4.25/5."
- The grey boxes: "Left out on purpose. A tutor calls no tools; on 8 GB every extra service costs memory and is one more way in."

## 2. Student (1.5 minutes)
- Side panel: lessons for their level, their past chats, New chat. Like ChatGPT, for one school.
- Open lesson 1, tap a starter question. Point at the thinking dots, then the answer: English first at A1, French examples.
- Switch to **FR**: the chat is still there. "Chats live in the student's own browser, never on the server."
- Settings: the student picks A1 to B2.

## 3. Teacher (45 seconds)
- New students wait for approval: approve one.
- Each student's lessons done, questions asked and **cost**, set per student by Otari.
- Change a level or a daily limit.

## 4. IT (45 seconds)
- "Is it working?" in plain words: model awake, cost counter counting, memory, waiting time.
- Charts for 14 days: visits, questions, waiting time, cost.
- Last 20 answers: size, wait, cost, no names and no text.
- Accounts: change a role, or turn an account off (signed out everywhere).

## 5. What I'd tell the Cairn team (30 seconds)
From NOTES.md, the three that matter most:
1. The CPU recipe holds the model at full size across three processes: on 8 GB only a sub-1B model fits,
   and the memory kill shows only in the kernel log (Docker says "not killed").
2. Otari doesn't pass per-request settings like `chat_template_kwargs` to the model server.
3. Otari prints a bootstrap key in plain text in its log, where any log viewer shows it.

## If something breaks
- Page says "Back in a moment": the laptop is restarting; it retries every 10 seconds.
- Answer is slow: the first one after a pause can take 15 to 20 s; then about 7 to 11 s.
