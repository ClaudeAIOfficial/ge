// DogeGuide server: serves the chat UI and widget, and streams answers: from Claude
// (grounded in /knowledge) when an API key is set, otherwise from preset answers (lib/presets.js).
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import path from "node:path";
import { appendFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { knowledgeFromDocs, buildIndex } from "./lib/kb.js";
import knowledgeDocs from "./lib/knowledge.generated.js";
import { buildSystemPrompt } from "./lib/prompt.js";
import { answerWithPresets } from "./lib/presets.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = process.env;
const PORT = Number(env.PORT || 3000);
const MODEL = env.MODEL || "claude-haiku-5-5";
const MAX_TOKENS = Number(env.MAX_TOKENS || 700);
const RATE_LIMIT = Number(env.RATE_LIMIT_PER_MIN || 20);
const FULL_CONTEXT_CHARS = Number(env.FULL_CONTEXT_CHARS || 30000);
const FRAME_ANCESTORS = env.FRAME_ANCESTORS || "*";
const PRESET_DELAY_MS = Number(env.PRESET_DELAY_MS ?? 28);
// On Vercel only /tmp is writable (and it is temporary); elsewhere votes go to ./data.
const ON_VERCEL = Boolean(env.VERCEL);
const FEEDBACK_FILE = env.FEEDBACK_FILE || (ON_VERCEL ? "/tmp/dogeguide-feedback.jsonl" : path.join(__dirname, "data", "feedback.jsonl"));
// ANSWER_MODE: "auto" (AI if a key is set, else presets), "presets" (never call the API) or "ai".
const ANSWER_MODE = (env.ANSWER_MODE || "auto").toLowerCase();
const live = ANSWER_MODE !== "presets" && Boolean(env.ANTHROPIC_API_KEY);
if (ANSWER_MODE === "ai" && !live) console.warn("ANSWER_MODE=ai but ANTHROPIC_API_KEY is not set: using preset answers.");
const client = live ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : null;

// Knowledge is bundled into the code (no disk reads), and a broken knowledge file can't take the site down.
let kb;
try { kb = knowledgeFromDocs(knowledgeDocs); }
catch (err) { console.error("Knowledge failed to load, continuing without it:", err.message); kb = buildIndex([]); }
console.log(`Loaded ${kb.chunks.length} knowledge sections (${kb.totalChars} chars). Mode: ${live ? `AI (${MODEL})` : "preset answers (no API key needed)"}`);

const app = express();
if (env.TRUST_PROXY) app.set("trust proxy", Number(env.TRUST_PROXY) || env.TRUST_PROXY);
else if (ON_VERCEL) app.set("trust proxy", true); // real visitor IPs for rate limiting
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb" }));
app.use((req, res, next) => {
  res.setHeader("Content-Security-Policy", `frame-ancestors ${FRAME_ANCESTORS}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use(express.static(path.join(__dirname, "public"), { maxAge: "1h" }));

// Simple in-memory rate limit per IP (use a shared store if you run several instances).
const hits = new Map();
setInterval(() => { const now = Date.now(); for (const [ip, h] of hits) if (h.reset < now) hits.delete(ip); }, 60_000).unref();
function rateLimited(ip) {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) { hits.set(ip, { count: 1, reset: now + 60_000 }); return false; }
  h.count += 1;
  return h.count > RATE_LIMIT;
}

export function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length < 1) return "messages must be a non-empty array";
  if (messages.length > 20) messages = messages.slice(-20);
  const clean = [];
  for (const m of messages) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return "each message needs a role (user|assistant) and string content";
    const content = m.content.trim().slice(0, 2000);
    if (!content) continue;
    const last = clean[clean.length - 1];
    if (last && last.role === m.role) last.content += "\n\n" + content;
    else clean.push({ role: m.role, content });
  }
  while (clean.length && clean[0].role !== "user") clean.shift();
  if (!clean.length || clean[clean.length - 1].role !== "user") return "the last message must be from the user";
  return clean;
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, mode: live ? "live" : "presets", model: live ? MODEL : null, sections: kb.chunks.length });
});

// Helpful / Not helpful votes, appended one JSON line per vote to FEEDBACK_FILE.
app.post("/api/feedback", async (req, res) => {
  if (rateLimited(req.ip)) return res.status(429).json({ error: "Too many requests." });
  const { vote, question, answer } = req.body || {};
  if (vote !== "up" && vote !== "down") return res.status(400).json({ error: "vote must be up or down" });
  const entry = { time: new Date().toISOString(), vote, question: String(question || "").slice(0, 500), answer: String(answer || "").slice(0, 2000) };
  try {
    await mkdir(path.dirname(FEEDBACK_FILE), { recursive: true });
    await appendFile(FEEDBACK_FILE, JSON.stringify(entry) + "\n");
  } catch (err) { console.error("feedback write failed", err.message); }
  console.log(`feedback ${vote} q="${entry.question.slice(0, 80)}"`);
  res.json({ ok: true });
});

app.post("/api/chat", async (req, res) => {
  if (rateLimited(req.ip)) return res.status(429).json({ error: "Too many questions. Please wait a minute and try again." });
  const messages = validateMessages(req.body?.messages);
  if (typeof messages === "string") return res.status(400).json({ error: messages });

  const question = messages[messages.length - 1].content;
  const recent = messages.filter((m) => m.role === "user").slice(-2).map((m) => m.content).join(" ");
  const matches = kb.search(recent, 5);
  const contextChunks = kb.totalChars <= FULL_CONTEXT_CHARS ? kb.chunks : matches;
  const context = contextChunks.map((c) => `[${c.title}]\n${c.text}`).join("\n\n");
  const sources = [...new Set(matches.slice(0, 3).map((c) => c.doc))];

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();
  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);
  const started = Date.now();

  // Types a preset answer out in small chunks so it reads like a live reply.
  const streamPreset = async () => {
    const { text, sources: presetSources } = answerWithPresets(messages, kb);
    const parts = text.match(/\S+\s*/g) || [text];
    for (let i = 0; i < parts.length && !res.writableEnded && !res.destroyed; i += 3) {
      send({ t: parts.slice(i, i + 3).join("") });
      await new Promise((r) => setTimeout(r, PRESET_DELAY_MS));
    }
    send({ done: true, sources: presetSources });
  };

  if (!live) {
    await streamPreset();
    return res.end();
  }

  let stream;
  let closed = false;
  let sentText = false;
  res.on("close", () => { closed = true; stream?.abort(); });
  try {
    stream = client.messages.stream({ model: MODEL, max_tokens: MAX_TOKENS, system: buildSystemPrompt(context), messages });
    stream.on("text", (delta) => { if (!closed) { sentText = true; send({ t: delta }); } });
    const final = await stream.finalMessage();
    send({ done: true, sources });
    console.log(`chat ok ${Date.now() - started}ms in=${final.usage?.input_tokens} out=${final.usage?.output_tokens} q=${question.length}ch`);
  } catch (err) {
    if (!closed) {
      const status = err?.status;
      console.error("chat error", status, err?.message);
      if (!sentText) await streamPreset(); // AI unavailable: answer from presets instead of failing
      else send({ error: status === 429 || status === 529 ? "The assistant is busy right now. Please try again in a moment." : "Something went wrong. Please try again." });
    }
  } finally {
    if (!closed) res.end();
  }
});

// Last-resort error handler: answer with JSON instead of crashing the function.
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err?.message);
  if (res.headersSent) return res.end();
  res.status(err?.status === 400 ? 400 : 500).json({ error: "Something went wrong. Please try again." });
});

// Vercel imports the default export and runs it as a function; everywhere else we listen on a port.
if (!ON_VERCEL && env.NODE_ENV !== "test") app.listen(PORT, () => console.log(`DogeGuide running on http://localhost:${PORT}`));
export default app;
