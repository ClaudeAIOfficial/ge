// DogeGuide server: serves the chat UI and widget, and streams answers from Claude
// grounded in the /knowledge folder.
import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadKnowledge } from "./lib/kb.js";
import { buildSystemPrompt } from "./lib/prompt.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = process.env;
const PORT = Number(env.PORT || 3000);
const MODEL = env.MODEL || "claude-haiku-5-5";
const MAX_TOKENS = Number(env.MAX_TOKENS || 700);
const RATE_LIMIT = Number(env.RATE_LIMIT_PER_MIN || 20);
const FULL_CONTEXT_CHARS = Number(env.FULL_CONTEXT_CHARS || 30000);
const FRAME_ANCESTORS = env.FRAME_ANCESTORS || "*";
const live = Boolean(env.ANTHROPIC_API_KEY);
const client = live ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }) : null;

const kb = await loadKnowledge(path.join(__dirname, "knowledge"));
console.log(`Loaded ${kb.chunks.length} knowledge sections (${kb.totalChars} chars). Mode: ${live ? `live (${MODEL})` : "mock (no ANTHROPIC_API_KEY)"}`);

const app = express();
if (env.TRUST_PROXY) app.set("trust proxy", Number(env.TRUST_PROXY) || env.TRUST_PROXY);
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
  res.json({ ok: true, mode: live ? "live" : "mock", model: live ? MODEL : null, sections: kb.chunks.length });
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

  if (!live) {
    const top = matches[0];
    const text = top
      ? `(Mock mode: set ANTHROPIC_API_KEY for real AI answers.) Here's the closest match in the knowledge base, **${top.title}**:\n\n${top.text.replace(/VERIFY BEFORE LAUNCH:\s*/g, "")}`
      : "(Mock mode: set ANTHROPIC_API_KEY for real AI answers.) I couldn't find that in the knowledge base. Try https://dogecoin.com.";
    for (let i = 0; i < text.length; i += 24) send({ t: text.slice(i, i + 24) });
    send({ done: true, sources: top ? [top.doc] : [] });
    return res.end();
  }

  let stream;
  let closed = false;
  res.on("close", () => { closed = true; stream?.abort(); });
  try {
    stream = client.messages.stream({ model: MODEL, max_tokens: MAX_TOKENS, system: buildSystemPrompt(context), messages });
    stream.on("text", (delta) => { if (!closed) send({ t: delta }); });
    const final = await stream.finalMessage();
    send({ done: true, sources });
    console.log(`chat ok ${Date.now() - started}ms in=${final.usage?.input_tokens} out=${final.usage?.output_tokens} q=${question.length}ch`);
  } catch (err) {
    if (!closed) {
      const status = err?.status;
      console.error("chat error", status, err?.message);
      send({ error: status === 429 || status === 529 ? "The assistant is busy right now. Please try again in a moment." : "Something went wrong. Please try again." });
    }
  } finally {
    if (!closed) res.end();
  }
});

if (process.env.NODE_ENV !== "test") app.listen(PORT, () => console.log(`DogeGuide running on http://localhost:${PORT}`));
export default app;
