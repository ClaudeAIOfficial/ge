# DogeGuide

AI support assistant for the Dogecoin Foundation. It answers questions about Dogecoin, wallets, nodes, fees, safety and Foundation projects, grounded in a knowledge base you control, with streaming answers powered by Claude.

It comes in two forms:

- **Full-page chat** at `/`
- **Embeddable widget** for any website: one script tag adds a floating "Ask DogeGuide" button

## Quick start

```bash
npm install
cp .env.example .env        # then paste your Anthropic API key into ANTHROPIC_API_KEY
npm start                   # http://localhost:3000
```

Without an API key the app runs in **mock mode**: it shows the best-matching knowledge-base section instead of an AI answer, so you can test the UI and retrieval for free.

Get an API key at https://console.anthropic.com.

## Add the widget to a site

```html
<script src="https://YOUR-DOGEGUIDE-HOST/widget.js" defer></script>
```

Optional attributes: `data-position="left"` and `data-label="Need help?"`. A demo page is at `/embed-demo.html`.

For production, set `FRAME_ANCESTORS` so only the Foundation's own sites can embed the chat, for example:

```
FRAME_ANCESTORS='self' https://dogecoin.com https://foundation.dogecoin.com
```

## Branding

The UI uses the dogecoin.com design: the official Dogecoin logo, the Doge hero artwork, the Doge-head coin, the Dogepedia book and card icons (all in `public/brand/`, taken from the dogecoin.com site), plus its exact colours and components:

- Nav `#0b0b0b`, gold pill buttons `#dfc66d` that turn white on hover (their "VIEW ALL" button), amber Dogeathon-style pill `#e3a849`
- Numbered gold badges, cream `#fcf4df` cards, `#eee` speech bubble, `#ffc107` highlight
- Comic Neue throughout; light and dark mode

Colours are CSS variables at the top of `public/index.html`. Brand assets belong to the Dogecoin Foundation.

## Editing what it knows

Everything the assistant knows lives in `knowledge/*.md`. Each file starts with a `# Title`; `## Headings` split it into sections that are searched separately. Add, edit or delete files and restart the server.

- While the whole knowledge base is small (under `FULL_CONTEXT_CHARS`, 30,000 characters by default), every question gets the full knowledge base, which gives the most reliable answers.
- Once it grows past that, only the best-matching sections are sent (BM25 keyword search).
- Lines marked `VERIFY BEFORE LAUNCH` are facts the Foundation should confirm. The assistant uses them but never shows the label. Remove the label once confirmed.

The assistant's behaviour rules (no price talk, never ask for seed phrases, stay on topic, tone, length) live in `lib/prompt.js`.

## Deploy

Any Node 20+ host works. Set the environment variables from `.env.example` in the host's dashboard.

- **Render / Railway**: create a web service from the repo, start command `npm start`, add `ANTHROPIC_API_KEY`, set `TRUST_PROXY=1`.
- **Fly.io / any Docker host**: `docker build -t dogeguide . && docker run -p 3000:3000 -e ANTHROPIC_API_KEY=... -e TRUST_PROXY=1 dogeguide`
- **VPS**: run `npm start` under pm2 or systemd behind nginx; set `TRUST_PROXY=1`. If nginx buffers responses, streaming still works because the server sends `X-Accel-Buffering: no`.

Health check: `GET /api/health` returns `{ ok, mode, model, sections }`.

## How it works

```
browser / widget ──POST /api/chat──▶ server.js
                                       ├─ validate + rate-limit (per IP)
                                       ├─ search knowledge/ (lib/kb.js)
                                       ├─ build system prompt (lib/prompt.js)
                                       └─ stream from Claude ──SSE──▶ browser
```

- `POST /api/chat` takes `{ messages: [{ role: "user" | "assistant", content }] }` and streams server-sent events: `{ t: "text" }` chunks, then `{ done: true, sources: [...] }`, or `{ error }`.
- The API key stays on the server; the browser never sees it.
- Input limits: last 20 messages, 2,000 characters each, 32 KB body.
- Rate limiting is in memory. If you run more than one instance, move it to Redis or your host's rate limiter.

## Costs

Defaults to `claude-haiku-5-5` (fast, cheapest) with answers capped at 700 tokens. Switch `MODEL` to `claude-sonnet-5-5` for higher-quality answers at a higher price. Every request logs its token usage to the console so you can estimate monthly spend.

## Tests

```bash
npm test
```

Runs the server against a fake Anthropic API and checks mock mode, retrieval, validation, rate limiting, streaming and the exact request sent upstream. No API key or network needed.

## Ideas for v2

- Sync the knowledge base automatically from dogecoin.com, Foundation docs and GitHub READMEs
- Store the Helpful / Not helpful votes and the unanswered questions so the Foundation can see what to document next
- Live on-chain lookups (address balance, transaction status, network fee) through a block explorer API
- Admin page for editing knowledge without touching files
