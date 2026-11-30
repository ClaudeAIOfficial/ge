# DogeGuide

Support assistant for the Dogecoin Foundation. It answers questions about Dogecoin, wallets, nodes, fees, safety and Foundation projects.

It works **without an API key**: out of the box it answers from a built-in library of preset answers. Add an Anthropic API key and it switches to AI (Claude) answers grounded in the knowledge base, still falling back to the presets if the API is ever down.

It comes in two forms:

- **Full-page chat** at `/`
- **Embeddable widget** for any website: one script tag adds a floating "Ask DogeGuide" button

## Quick start

```bash
npm install
npm start                   # http://localhost:3000, preset answers, no key needed
```

Optional AI mode: `cp .env.example .env`, paste an Anthropic API key (https://console.anthropic.com) into `ANTHROPIC_API_KEY`, and restart.

## Preset answers (no API key)

`lib/presets.js` holds about 30 written answers ("intents"): greetings, what Dogecoin is, history, supply, fees, confirmations, stuck transactions, wallet setup and types, seed phrases, wrong-address sends, running a node, Core downloads, RPC for developers, mining, buying, scams, the Foundation and its projects, merchants, House of Doge / Such, Dogecoin Labs / DogeOS, Dogecoin vs Bitcoin, and where to get support.

- Each intent lists **example phrasings**; a question is matched to the closest one with keyword search (BM25), so different wordings still land on the right answer. Short follow-ups ("and which port?") use the previous question for context.
- **Safety rules run first:** anything that looks like a seed phrase or private key gets an immediate "move your funds" warning, and price or investment questions get a polite decline.
- If nothing matches, it uses the closest knowledge-base section, and otherwise points people to the Dogepedia.
- Answers are typed out word by word like a live reply (`PRESET_DELAY_MS`).

**To add an answer:** copy an intent block in `lib/presets.js`, give it a new `id`, 5 to 10 example phrasings and the answer text, then add a line for it in `test/presets.js` and run `npm test`.

Set `ANSWER_MODE=presets` to keep using presets even when a key is set.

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

Everything the assistant knows lives in `knowledge/*.md`. Each file starts with a `# Title`; `## Headings` split it into sections that are searched separately. Add, edit or delete files, then run `npm run build` (or just `npm start` / `npm test`, which do it for you). That bundles the files into `lib/knowledge.generated.js`, so serverless hosts like Vercel don't need to read the folder at runtime. Commit the generated file too.

- While the whole knowledge base is small (under `FULL_CONTEXT_CHARS`, 30,000 characters by default), every question gets the full knowledge base, which gives the most reliable answers.
- Once it grows past that, only the best-matching sections are sent (BM25 keyword search).
- Lines marked `VERIFY BEFORE LAUNCH` are facts the Foundation should confirm. The assistant uses them but never shows the label. Remove the label once confirmed.

The assistant's behaviour rules (no price talk, never ask for seed phrases, stay on topic, tone, length) live in `lib/prompt.js`.

## Deploy

Any Node 20+ host works. Set the environment variables from `.env.example` in the host's dashboard.

- **Vercel**: import the repo at vercel.com/new; no settings needed (Vercel detects Express from `server.js`). Add `ANTHROPIC_API_KEY` under Settings → Environment Variables only if you want AI mode. The site is served from `public/` and the API runs as one Vercel Function. Votes are written to `/tmp` there, which is temporary, so set `FEEDBACK_FILE` elsewhere or use another host if you need to keep them.
- **Render / Railway**: create a web service from the repo, start command `npm start`, add `ANTHROPIC_API_KEY`, set `TRUST_PROXY=1`.
- **Fly.io / any Docker host**: `docker build -t dogeguide . && docker run -p 3000:3000 -e ANTHROPIC_API_KEY=... -e TRUST_PROXY=1 dogeguide`
- **VPS**: run `npm start` under pm2 or systemd behind nginx; set `TRUST_PROXY=1`. If nginx buffers responses, streaming still works because the server sends `X-Accel-Buffering: no`.

Health check: `GET /api/health` returns `{ ok, mode, model, sections }`; `mode` is `presets` or `live`.

## Feedback

Every Helpful / Not helpful click is saved as one JSON line in `data/feedback.jsonl` (time, vote, question, answer); change the path with `FEEDBACK_FILE`. "Not helpful" answers are the best list of what to add to `lib/presets.js` or `knowledge/` next. On hosts with a temporary disk (Render free tier, Heroku), point `FEEDBACK_FILE` at a persistent disk or the votes reset on redeploy.

## How it works

```
browser / widget ──POST /api/chat──▶ server.js
                                       ├─ validate + rate-limit (per IP)
                                       ├─ search knowledge/ (lib/kb.js)
                                       ├─ build system prompt (lib/prompt.js)
                                       └─ stream from Claude ──SSE──▶ browser
```

- `POST /api/feedback` takes `{ vote: "up" | "down", question, answer }`.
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

Checks that 50+ different phrasings reach the right preset answer, then runs the server in preset mode, in AI mode against a fake Anthropic API, and with the API down (must fall back to presets). Also covers validation, rate limiting, streaming and the exact request sent upstream. No API key or network needed.

## Ideas for v2

- Sync the knowledge base automatically from dogecoin.com, Foundation docs and GitHub READMEs
- Store the Helpful / Not helpful votes and the unanswered questions so the Foundation can see what to document next
- Live on-chain lookups (address balance, transaction status, network fee) through a block explorer API
- Admin page for editing knowledge without touching files
