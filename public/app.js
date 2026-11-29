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
    .map((s, i) => `<button type="button" data-q="${esc(s[1])}"><span class="badge">0${i + 1}</span><span>${esc(s[1])}</span></button>`).join("");
}
function bubble(role) {
  const e = log.querySelector(".empty"); if (e) e.remove();
  const d = document.createElement("div"); d.className = "msg " + role; log.appendChild(d); return d;
}
const scroll = () => { log.scrollTop = log.scrollHeight; };
const isEmbed = document.documentElement.classList.contains("embed");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Bring the chat window into view (e.g. after clicking an FAQ further down the page).
function showChat() {
  if (isEmbed) return;
  const r = $("form").closest(".chat").getBoundingClientRect();
  if (r.top < 70 || r.bottom > innerHeight) $("form").closest(".chat").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
}
const plain = (t) => t.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/\[([^\]]+)\]\((https:[^)\s]+)\)/g, "$1 ($2)");
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  try { // fallback for plain-http pages, where the clipboard API is blocked
    const ta = document.createElement("textarea"); ta.value = t; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;opacity:0";
    document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch { return false; }
}
function sendFeedback(vote, question, answer) {
  fetch("api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ vote, question, answer }) }).catch(() => {});
}
function paintBot(d, text, done, sources, question = "") {
  d.innerHTML = `<div class="who"><img src="brand/doge-head.png" alt="">DogeGuide</div>` + (text ? md(text) : `<p class="dots"></p>`);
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
      if (b.dataset.a === "copy") {
        const ok = await copyText(plain(text)); b.textContent = ok ? "Copied!" : "Copy failed";
        setTimeout(() => { b.textContent = "Copy"; }, 1800); return;
      }
      if (b.classList.contains("on")) return;
      a.querySelectorAll("[data-a=up],[data-a=down]").forEach((x) => x.classList.remove("on")); b.classList.add("on");
      sendFeedback(b.dataset.a, question, text);
      let note = a.querySelector(".thanks");
      if (!note) { note = document.createElement("span"); note.className = "thanks"; a.appendChild(note); }
      note.textContent = b.dataset.a === "up" ? "Much thanks!" : "Thanks, noted. Try rephrasing, or check the Dogepedia.";
    });
    d.appendChild(a);
  }
  scroll();
}

async function send(text) {
  text = text.trim(); if (!text) return;
  showChat();
  if (busy) { q.value = text; return; } // keep it in the box; it can be sent once the current answer finishes
  busy = true; sendBtn.textContent = "Stop"; q.value = ""; q.style.height = "";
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
  paintBot(d, answer.trim(), true, error ? [] : sources, text);
  if (!error) msgs.push({ role: "assistant", content: answer.trim() });
  else msgs.pop();
  busy = false; ctrl = null; sendBtn.textContent = "SEND"; q.focus();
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

// Speech bubble: jump to the chat and start typing.
const bubbleBtn = $("bubbleBtn");
bubbleBtn?.addEventListener("click", () => { showChat(); setTimeout(() => q.focus({ preventScroll: true }), reduceMotion ? 0 : 450); });

// Big Doge: shooting Doges across the sky, like on dogecoin.com.
const BUBBLE_TEXT = bubbleBtn?.textContent;
$("dogeBtn")?.addEventListener("click", () => {
  bubbleBtn.textContent = "Much wow! Such shooting Doges!";
  clearTimeout(bubbleBtn._t); bubbleBtn._t = setTimeout(() => { bubbleBtn.textContent = BUBBLE_TEXT; }, 2600);
  if (reduceMotion) return;
  const hero = document.querySelector(".hero");
  for (let i = 0; i < 6; i++) {
    const s = document.createElement("div"); s.className = "shooter";
    s.innerHTML = '<img src="brand/doge-head.png" alt="">';
    const y = 5 + Math.random() * 45;
    s.style.top = y + "%"; s.style.left = "-80px";
    hero.appendChild(s);
    s.animate([{ transform: "translate(0,0) rotate(-20deg)", opacity: 0 }, { opacity: 1, offset: 0.1 }, { transform: `translate(${innerWidth + 200}px, ${120 + Math.random() * 120}px) rotate(20deg)`, opacity: 0.9 }],
      { duration: 1400 + Math.random() * 900, delay: i * 180, easing: "cubic-bezier(.3,.1,.4,1)", fill: "both" }).finished.then(() => s.remove());
  }
});

// Mobile menu
const menuBtn = $("menuBtn"), menu = $("menu");
const setMenu = (open) => { menu.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); };
menuBtn?.addEventListener("click", (e) => { e.stopPropagation(); setMenu(!menu.classList.contains("open")); });
menu?.addEventListener("click", (e) => { if (e.target.closest("a")) setMenu(false); });
document.addEventListener("click", (e) => { if (menu?.classList.contains("open") && !e.target.closest("#menu")) setMenu(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu?.classList.contains("open")) { setMenu(false); menuBtn.focus(); } });


renderEmpty();
}
