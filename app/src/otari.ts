// The waiter: takes the student's question to the cash register (Otari), which counts it
// under the student's id, passes it to the chef, and brings back the answer and its cost.
import type { Level } from "./auth.ts";
import type { Lesson } from "./curriculum.ts";

const OTARI_URL = process.env.OTARI_URL ?? "http://otari:8000/api/v1";
const OTARI_KEY = process.env.OTARI_SERVICE_KEY ?? "";
const MODEL = process.env.OTARI_MODEL ?? "llamacpp:qwen3-4b";

// How the tutor talks at each level (decided with Thoufeek, NOTES 19).
const LEVEL_RULES: Record<Level, string> = {
  A1: "The student is a complete beginner (A1). Explain in simple English. Teach at most one or two French words or one short phrase per answer, always with the English translation. Keep answers under 80 words. End with one tiny practice question.",
  A2: "The student is at A2. Explain in English. Give short French example sentences with English translations, and invite the student to write one French sentence. When they write French, show the corrected sentence and explain the mistake in one line. Keep answers under 120 words.",
  B1: "The student is at B1. Answer in simple French. Put the English meaning of hard words in brackets. When they write French, show the corrected version, then explain briefly in French. Keep answers under 150 words.",
  B2: "The student is at B2. Answer in natural French. Use English only if they ask. Correct mistakes precisely and name the grammar rule. Keep answers under 180 words.",
};

export function tutorInstructions(level: Level, lesson?: Lesson): string {
  const parts = [
    "You are a patient French tutor for adults learning French in Québec.",
    LEVEL_RULES[level],
    "Stay on learning French. Never invent a grammar rule: if you are not sure, say so and suggest asking the teacher.",
  ];
  if (lesson) {
    parts.push(
      `Today's lesson: ${lesson.title.en}. Focus: ${lesson.focus}.`,
      `Key phrases: ${lesson.phrases.map((p) => `${p.fr} (${p.en})`).join("; ")}.`,
      "Keep the practice on this lesson.",
    );
  }
  parts.push("/no_think"); // Qwen3's switch: answer directly, no thinking out loud (NOTES 18)
  return parts.join("\n");
}

export type Turn = { role: "user" | "assistant"; content: string };
export type Answer = { text: string; promptTokens: number; completionTokens: number; costUsd: number; ms: number };

export async function askTutor(args: { userId: string; level: Level; lesson?: Lesson; history: Turn[]; question: string }): Promise<Answer> {
  const messages = [
    { role: "system", content: tutorInstructions(args.level, args.lesson) },
    ...args.history.slice(-6),   // the last 3 exchanges are enough context for a small model
    { role: "user", content: args.question },
  ];
  const started = Date.now();
  const res = await fetch(`${OTARI_URL}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${OTARI_KEY}` },
    body: JSON.stringify({ model: MODEL, user: args.userId, messages, max_tokens: 300, temperature: 0.3 }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`otari ${res.status}: ${detail.slice(0, 200)}`);
  }
  const data = await res.json() as {
    choices: { message: { content: string } }[];
    usage: { prompt_tokens: number; completion_tokens: number; cost_usd?: string | number };
  };
  const raw = data.choices[0]?.message?.content ?? "";
  return {
    text: raw.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^\s*<\/think>/, "").trim(),
    promptTokens: data.usage.prompt_tokens,
    completionTokens: data.usage.completion_tokens,
    costUsd: Number(data.usage.cost_usd ?? 0),
    ms: Date.now() - started,
  };
}
