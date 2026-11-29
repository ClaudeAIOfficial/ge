{
const STARTERS = [
  ["Wallets", "How do I set up a Dogecoin wallet safely?"],
  ["Fees", "What does a Dogecoin transaction cost?"],
  ["Nodes", "How do I run a Dogecoin node?"],
  ["Foundation", "What does the Dogecoin Foundation work on?"],
  ["Supply", "Is there a maximum supply of DOGE?"],
  ["Ecosystem", "What is Dogecoin Labs?"],
  ["Safety", "Someone DM'd me about a DOGE giveaway. Is it legit?"],
  ["Mining", "How does Dogecoin mining work?"]
];

const $ = (id) => document.getElementById(id);
const log = $("log"), q = $("q"), sendBtn = $("sendBtn");
let msgs = [], busy = false, ctrl = null;
if (new URLSearchParams(location.search).has("embed")) document.documentElement.classList.add("embed");

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/(^|[\s(])(https:\/\/[^\s<)]+[^\s<).,!?;:])/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
}
function md(t) {
  const out = []; let list = null;
  for (const raw of t.split("\n")) {
    const l = raw.trim(); const ul = l.match(/^[-*•]\s+(.*)/), ol = l.match(/^\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const tag = ul ? "ul" : "ol";
      if (list !== tag) { if (list) out.push(`</${list}>`); out.push(`<${tag}>`); list = tag; }
      out.push(`<li>${inline((ul || ol)[1])}</li>`); continue;
    }
    if (list) { out.push(`</${list}>`); list = null; }
    if (l) out.push(`<p>${inline(l.replace(/^#+\s*/, ""))}</p>`);
  }
  if (list) out.push(`</${list}>`);
  return out.join("");
}

function renderEmpty() {
  log.innerHTML = $("emptyTpl").innerHTML;
  log.querySelector(".starters").innerHTML = STARTERS.slice(0, 4)
    .map((s, i) => `<button type="button" data-q="${esc(s[1])}"><span class="num">0${i + 1}</span><span>${esc(s[1])}</span></button>`).join("");
}
function bubble(role) {
  const e = log.querySelector(".empty"); if (e) e.remove();
  const d = document.createElement("div"); d.className = "msg " + role; log.appendChild(d); return d;
}
const scroll = () => { log.scrollTop = log.scrollHeight; };
function paintBot(d, text, done, sources) {
  d.innerHTML = `<div class="who"><svg aria-hidden="true"><use href="#coin"/></svg>DogeGuide</div>` + (text ? md(text) : `<p class="dots"></p>`);
  if (done && sources && sources.length) {
    const t = document.createElement("div"); t.className = "tags";
    t.innerHTML = "Based on: " + sources.map((s) => `<span class="tag">${esc(s)}</span>`).join("");
    d.appendChild(t);
  }
  if (done && text) {
    const a = document.createElement("div"); a.className = "acts";
    a.innerHTML = `<button type="button" data-a="up">Helpful</button><button type="button" data-a="down">Not helpful</button><button type="button" data-a="copy">Copy</button>`;
    a.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.a === "copy") { try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Copy blocked"; } return; }
      a.querySelectorAll("[data-a=up],[data-a=down]").forEach((x) => x.classList.remove("on")); b.classList.add("on");
    });
    d.appendChild(a);
  }
  scroll();
}

async function send(text) {
  text = text.trim(); if (!text || busy) return;
  busy = true; sendBtn.textContent = "Stop"; q.value = ""; q.style.height = "";
  if (!document.documentElement.classList.contains("embed") && !msgs.length) $("form").closest(".chat").scrollIntoView({ behavior: "smooth", block: "center" });
  bubble("me").textContent = text; msgs.push({ role: "user", content: text });
  const d = bubble("bot"); paintBot(d, "", false); scroll();
  let answer = "", sources = [], error = null;
  ctrl = new AbortController();
  try {
    const res = await fetch("api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: msgs.slice(-12) }), signal: ctrl.signal
    });
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || "Something went wrong. Please try again.");
    }
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = "";
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 2);
        if (!line.startsWith("data:")) continue;
        const ev = JSON.parse(line.slice(5));
        if (ev.t) { answer += ev.t; paintBot(d, answer, false); }
        if (ev.error) error = ev.error;
        if (ev.done) sources = ev.sources || [];
      }
    }
  } catch (e) {
    if (e.name === "AbortError") answer += answer ? "\n\n(stopped)" : "(stopped)";
    else error = e.message;
  }
  if (error && !answer) { answer = error; d.classList.add("err"); }
  paintBot(d, answer.trim(), true, error ? [] : sources);
  if (!error) msgs.push({ role: "assistant", content: answer.trim() });
  else msgs.pop();
  busy = false; ctrl = null; sendBtn.textContent = "Send"; q.focus();
}

const CHEVRON = `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
$("topics").innerHTML = STARTERS.map((s) => `<button class="faq" type="button" data-q="${esc(s[1])}">${CHEVRON}<span>${esc(s[1])}</span></button>`).join("");
document.addEventListener("click", (e) => { const b = e.target.closest("[data-q]"); if (b) send(b.dataset.q); });
$("form").addEventListener("submit", (e) => { e.preventDefault(); if (busy) { ctrl?.abort(); return; } send(q.value); });
q.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("form").requestSubmit(); } });
q.addEventListener("input", () => { q.style.height = ""; q.style.height = Math.min(q.scrollHeight, 160) + "px"; });
const reset = () => { ctrl?.abort(); msgs = []; renderEmpty(); q.focus(); };
$("newBtn").addEventListener("click", reset);
$("newBtn2").addEventListener("click", reset);

// Official mascot: drop the Foundation's own artwork at public/brand/mascot.png to replace the coin.
const mascot = new Image();
mascot.onload = () => { const img = $("mascotImg"); img.src = mascot.src; img.hidden = false; $("mascotCoin").style.display = "none"; };
mascot.src = "brand/mascot.png";

fetch("api/health").then((r) => r.json()).then((h) => {
  const m = $("mode");
  if (h.mode === "mock") { m.textContent = "Mock mode"; m.title = "No API key set on the server: answers are knowledge-base excerpts"; m.hidden = false; }
}).catch(() => {});
renderEmpty();
}
