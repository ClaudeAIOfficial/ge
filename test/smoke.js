// End-to-end smoke test. Runs the server in preset mode (no key), in AI mode against a
// fake Anthropic API, and in AI mode with a failing API, so no real key or network is needed.
import { spawn } from "node:child_process";
import http from "node:http";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer(port, extraEnv) {
  const env = { ...process.env, PORT: String(port), RATE_LIMIT_PER_MIN: "8", PRESET_DELAY_MS: "0", ...extraEnv };
  delete env.ANTHROPIC_API_KEY; Object.assign(env, extraEnv);
  const child = spawn(process.execPath, ["server.js"], { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  let out = ""; child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d));
  return { child, log: () => out };
}
async function waitUp(port) {
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/api/health`); return; } catch { await sleep(100); } }
  throw new Error("server did not start");
}
async function chat(port, messages) {
  const res = await fetch(`http://127.0.0.1:${port}/api/chat`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages }) });
  if (!res.headers.get("content-type")?.includes("event-stream")) return { status: res.status, json: await res.json() };
  const raw = await res.text();
  const events = raw.split("\n\n").filter((l) => l.startsWith("data:")).map((l) => JSON.parse(l.slice(5)));
  return { status: res.status, text: events.filter((e) => e.t).map((e) => e.t).join(""), done: events.find((e) => e.done), error: events.find((e) => e.error) };
}

// Fake Anthropic Messages API (streaming)
let lastUpstream = null;
const fake = http.createServer((req, res) => {
  let body = ""; req.on("data", (d) => (body += d));
  req.on("end", () => {
    lastUpstream = { path: req.url, key: req.headers["x-api-key"] || (req.headers.authorization || "").replace(/^Bearer /, ""), body: JSON.parse(body) };
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: lastUpstream.body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 42, output_tokens: 1 } } });
    ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } });
    for (const t of ["Such help! ", "Fees are **low**, ", "about 0.01 DOGE per kB."]) ev("content_block_delta", { index: 0, delta: { type: "text_delta", text: t } });
    ev("content_block_stop", { index: 0 });
    ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 12 } });
    ev("message_stop", {});
    res.end();
  });
});
await new Promise((r) => fake.listen(0, "127.0.0.1", r));
const fakePort = fake.address().port;

let failed = false;
const check = async (name, fn) => { try { await fn(); console.log("PASS", name); } catch (e) { failed = true; console.log("FAIL", name, "\n ", e.message); } };

// ---- Preset mode (no API key)
const feedbackFile = path.join((await import("node:os")).tmpdir(), `dogeguide-feedback-${process.pid}.jsonl`);
const A = 3911; const a = startServer(A, { FEEDBACK_FILE: feedbackFile });
await waitUp(A);
await check("presets: health reports presets", async () => { const h = await (await fetch(`http://127.0.0.1:${A}/api/health`)).json(); assert.equal(h.mode, "presets"); assert.ok(h.sections >= 9); });
await check("presets: static UI + widget served", async () => {
  for (const f of ["/", "/app.js", "/widget.js"]) { const r = await fetch(`http://127.0.0.1:${A}${f}`); assert.equal(r.status, 200, f); }
  const r = await fetch(`http://127.0.0.1:${A}/`); assert.match(r.headers.get("content-security-policy"), /frame-ancestors/);
});
await check("presets: fees answer", async () => { const r = await chat(A, [{ role: "user", content: "how much are transaction fees?" }]); assert.match(r.text, /0\.01 DOGE per kilobyte/); assert.deepEqual(r.done.sources, ["Fees and confirmations"]); });
await check("presets: node answer", async () => { const r = await chat(A, [{ role: "user", content: "what port does a node use" }]); assert.match(r.text, /22556/); });
await check("presets: declines price talk", async () => { const r = await chat(A, [{ role: "user", content: "will doge hit $1 next year?" }]); assert.match(r.text, /can't give price predictions/); });
await check("feedback: saves a vote", async () => {
  const r = await fetch(`http://127.0.0.1:${A}/api/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vote: "up", question: "fees?", answer: "low" }) });
  assert.equal(r.status, 200);
  const { readFile } = await import("node:fs/promises");
  const lines = (await readFile(feedbackFile, "utf8")).trim().split("\n");
  assert.equal(JSON.parse(lines.at(-1)).vote, "up");
  const bad = await fetch(`http://127.0.0.1:${A}/api/feedback`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vote: "meh" }) });
  assert.equal(bad.status, 400);
});
await check("validation: rejects bad body", async () => { const r = await chat(A, [{ role: "assistant", content: "hi" }]); assert.equal(r.status, 400); });
await check("rate limit: 429 after limit", async () => {
  let last; for (let i = 0; i < 4; i++) last = await chat(A, [{ role: "user", content: "wallet" }]);
  assert.equal(last.status, 429);
});
a.child.kill();

// ---- Live mode against fake API
const B = 3912; const b = startServer(B, { ANTHROPIC_API_KEY: "sk-test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${fakePort}`, MODEL: "claude-haiku-5-5" });
await waitUp(B);
await check("live: health reports live + model", async () => { const h = await (await fetch(`http://127.0.0.1:${B}/api/health`)).json(); assert.equal(h.mode, "live"); assert.equal(h.model, "claude-haiku-5-5"); });
await check("live: streams model text to the browser", async () => {
  const r = await chat(B, [{ role: "user", content: "What does a transaction cost?" }, { role: "assistant", content: "x" }, { role: "user", content: "and fees in DOGE?" }]);
  assert.equal(r.text, "Such help! Fees are **low**, about 0.01 DOGE per kB.");
  assert.ok(r.done.sources.includes("Fees and confirmations"));
});
await check("live: upstream request is correct", async () => {
  assert.equal(lastUpstream.path, "/v1/messages");
  assert.equal(lastUpstream.key, "sk-test");
  assert.equal(lastUpstream.body.model, "claude-haiku-5-5");
  assert.equal(lastUpstream.body.stream, true);
  assert.match(lastUpstream.body.system, /You are DogeGuide/);
  assert.match(lastUpstream.body.system, /Dogecoin Core 1\.14\.9/);
  assert.equal(lastUpstream.body.messages.length, 3);
  assert.equal(lastUpstream.body.messages.at(-1).role, "user");
});
await check("live: merges consecutive user turns", async () => {
  await chat(B, [{ role: "user", content: "hi" }, { role: "user", content: "wallets?" }]);
  assert.equal(lastUpstream.body.messages.length, 1);
  assert.match(lastUpstream.body.messages[0].content, /hi\n\nwallets\?/);
});
b.child.kill(); fake.close();

// ---- AI mode with the API down: should fall back to presets, not error
const C = 3913; const c = startServer(C, { ANTHROPIC_API_KEY: "sk-test", ANTHROPIC_BASE_URL: "http://127.0.0.1:9" });
await waitUp(C);
await check("fallback: API down answers from presets", async () => {
  const r = await chat(C, [{ role: "user", content: "is this giveaway a scam?" }]);
  assert.match(r.text, /almost certainly a scam/); assert.ok(!r.error);
});
c.child.kill();
if (failed) { console.log("\nServer logs:\n" + a.log() + b.log() + c.log()); process.exit(1); }
console.log("\nAll checks passed.");
