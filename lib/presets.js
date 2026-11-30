// Preset answers: lets DogeGuide answer common questions without an API key.
// Each intent has example phrasings (used for matching) and a written answer.
// Add or edit intents here; facts should match /knowledge.
import { buildIndex, tokenize } from "./kb.js";

// Personal Solana tip address of DogeGuide's developer (not a Dogecoin Foundation address).
// Override with DEVELOPER_TIP_SOL, or set it to "off" to remove the tip line.
const DEV_TIP_SOL = process.env.DEVELOPER_TIP_SOL ?? "B8FkUdtNNkWmBsvaHK4iWDksd1mHkaxjFrywt15yfPsp";
const tipLine = DEV_TIP_SOL && DEV_TIP_SOL !== "off"
  ? `\n\n**To tip DogeGuide's developer** (the person who built this helper), you can send SOL to:\n\n\`${DEV_TIP_SOL}\`\n\nThis is the developer's **personal** Solana wallet. It is **not** a Dogecoin Foundation address, and tips sent there go to the developer, not to the Foundation.`
  : "";

const LINKS = {
  site: "https://dogecoin.com",
  about: "https://foundation.dogecoin.com/about/",
  foundation: "https://foundation.dogecoin.com",
  core: "https://github.com/dogecoin/dogecoin/releases",
  issues: "https://github.com/dogecoin/dogecoin/issues",
  dogepedia: "https://dogecoin.com/dogepedia/",
  wallets: "https://dogecoin.com/wallets/"
};

export const INTENTS = [
  {
    id: "greeting",
    sources: [],
    examples: ["hi", "hello", "hey", "gm", "good morning", "yo", "wow", "much wow", "hey doge", "sup"],
    answer: `Wow, hello! I'm DogeGuide. Such help, very questions. I can help with:

- Getting started and **choosing a wallet**
- **Fees**, confirmations and sending DOGE
- **Running a node** and Dogecoin Core
- **Staying safe** from scams
- What the **Dogecoin Foundation** is building

What would you like to know?`
  },
  {
    id: "thanks",
    sources: [],
    examples: ["thanks", "thank you", "thx", "ty", "cheers", "appreciate it", "awesome thanks", "great help"],
    answer: `Much welcome! Anything else I can help you with? Such questions are always fine.`
  },
  {
    id: "about-bot",
    sources: [],
    examples: ["who are you", "what are you", "what can you do", "are you a bot", "are you human", "what is dogeguide", "help", "how do you work"],
    answer: `I'm **DogeGuide**, the Dogecoin help desk. I answer common questions about Dogecoin: what it is, wallets, fees, nodes, mining, safety and the Foundation's projects.

I can't see your wallet or your transactions, and I'll **never** ask for your seed phrase, private keys or funds. For anything I can't answer, the [Dogepedia](${LINKS.dogepedia}) is the best next stop.`
  },
  {
    id: "what-is-dogecoin",
    sources: ["Dogecoin basics"],
    examples: ["what is dogecoin", "what is doge", "explain dogecoin", "tell me about dogecoin", "dogecoin for beginners", "what's dogecoin", "how does dogecoin work", "is dogecoin a real currency"],
    answer: `Dogecoin (DOGE) is an open-source, peer-to-peer digital currency, favoured by Shiba Inus worldwide.

- Launched in **December 2013** by Billy Markus and Jackson Palmer
- Secured by a network of computers (nodes) using **Scrypt proof of work**
- A new block about **every minute**, with **low fees**
- A famously friendly community that started as a joke and stayed for the fun

Want to get started? I can walk you through **choosing a wallet**.`
  },
  {
    id: "history",
    sources: ["Dogecoin basics"],
    examples: ["who created dogecoin", "who made dogecoin", "who invented dogecoin", "when was dogecoin created", "dogecoin history", "billy markus", "jackson palmer", "when did dogecoin launch", "founder of dogecoin"],
    answer: `Dogecoin was created by **Billy Markus** and **Jackson Palmer** and launched in **December 2013**. It started as a lighthearted take on crypto, inspired by the "Doge" Shiba Inu meme, and grew into one of the best-known cryptocurrencies, powered by its community.

Today the **Dogecoin Foundation** supports its development. Ask me what the Foundation works on!`
  },
  {
    id: "kabosu",
    sources: [],
    examples: ["who is the dog", "what dog is doge", "kabosu", "doge meme", "shiba inu meme", "where does the doge meme come from", "is the dog real"],
    answer: `The Doge meme features **Kabosu**, a Shiba Inu from Japan whose side-eye photo became one of the internet's most famous images and the face of Dogecoin. Kabosu passed away in May 2024 and is fondly remembered by the community. Much love.`
  },
  {
    id: "supply",
    sources: ["Dogecoin basics"],
    examples: ["is there a maximum supply of doge", "max supply", "how many dogecoin are there", "is dogecoin infinite", "dogecoin inflation", "supply cap", "can you put a cap on dogecoin", "total supply", "will dogecoin run out", "how many doge can be mined", "is dogecoin inflationary", "inflationary"],
    answer: `Dogecoin has **no maximum supply**. Every block rewards a fixed **10,000 DOGE**, which adds about **5.2 billion DOGE per year**.

Because the amount added each year stays the same while the total keeps growing, the **inflation rate falls** as a percentage over time. This was a deliberate choice: it keeps miners paid to secure the network and encourages people to *use* DOGE rather than just hoard it.`
  },
  {
    id: "block-time",
    sources: ["Dogecoin basics"],
    examples: ["block time", "how often are blocks", "block reward", "how fast are blocks", "how many blocks per day", "what is the block reward"],
    answer: `Dogecoin produces a new block roughly **every 1 minute**, and each block rewards the miner a fixed **10,000 DOGE** plus transaction fees. That's about 1,440 blocks a day.`
  },
  {
    id: "fees",
    sources: ["Fees and confirmations"],
    examples: ["what does a dogecoin transaction cost", "transaction fee", "how much are fees", "fees", "how expensive is sending doge", "network fee", "cost to send dogecoin", "why is my fee high", "what fee should i use"],
    answer: `Dogecoin fees are **low**. A commonly used recommended fee is about **0.01 DOGE per kilobyte**, so a simple transaction usually costs **a fraction of a DOGE**.

Your wallet sets the fee automatically, so most people never need to touch it. Very large transactions (many inputs) are bigger in kilobytes, so they cost a little more.`
  },
  {
    id: "confirmations",
    sources: ["Fees and confirmations"],
    examples: ["how long does a transaction take", "how many confirmations", "how fast is dogecoin", "when will my doge arrive", "confirmation time", "how long to receive doge", "transfer time"],
    answer: `Dogecoin blocks arrive about **every minute**, so a transaction usually gets its first confirmation within a minute or two.

Exchanges and services often wait for **several confirmations** before crediting larger payments, so it can take a few extra minutes for your balance to show there.`
  },
  {
    id: "stuck-tx",
    sources: ["Fees and confirmations"],
    examples: ["my transaction is stuck", "transaction pending", "transaction not confirmed", "doge not arrived", "unconfirmed transaction", "where is my doge", "sent doge but not received", "cancel transaction"],
    answer: `Sorry to hear that! A few things to check:

- **Look it up** on a Dogecoin block explorer using your transaction ID (TXID) to see if it's confirmed.
- If it's **confirmed** but not showing, the receiving service may be waiting for more confirmations. Contact their support with the TXID.
- If it's **unconfirmed** for a long time, the fee may have been too low. It often clears on its own, or your wallet may offer a way to rebroadcast.

Blockchain transactions **can't be cancelled or reversed** once confirmed.`
  },
  {
    id: "wallet-setup",
    sources: ["Wallets"],
    examples: ["how do i set up a dogecoin wallet safely", "set up wallet", "create a wallet", "how to get a wallet", "make a dogecoin wallet", "new wallet", "start using dogecoin", "how do i get started", "getting started"],
    answer: `Here's how to set up a wallet safely:

1. **Download from the official source only**: the app store listing or project website linked from [dogecoin.com](${LINKS.wallets}). Beware look-alike apps.
2. **Write down your recovery (seed) phrase on paper** and store it offline. Never screenshot it or save it in the cloud.
3. **Never share it**. No real support person will ever ask for it.
4. **Send a small test amount** first before moving larger sums.

Such safe, very wallet. Want help choosing between wallet types?`
  },
  {
    id: "wallet-types",
    sources: ["Wallets"],
    examples: ["which wallet should i use", "best wallet", "wallet options", "what wallets support dogecoin", "hardware wallet", "mobile wallet", "desktop wallet", "custodial vs non custodial", "self custody", "mydoge", "ledger", "trezor"],
    answer: `There are a few kinds of Dogecoin wallets:

- **Dogecoin Core**: the official full-node desktop wallet. Most secure and independent, but needs disk space and time to sync.
- **Light / mobile wallets** (such as MyDoge): quick to set up and easy for everyday use.
- **Hardware wallets** that support DOGE: keep keys offline, great for larger amounts.
- **Exchange accounts** (custodial): the exchange holds the keys for you. Convenient, but *not your keys, not your coins*.

The [wallets page](${LINKS.wallets}) on dogecoin.com lists options. Whatever you pick, protect your seed phrase.`
  },
  {
    id: "seed-phrase",
    sources: ["Wallets", "Safety and scams"],
    examples: ["what is a seed phrase", "recovery phrase", "lost my seed phrase", "forgot my seed phrase", "mnemonic", "backup wallet", "how to back up my wallet", "where to store seed phrase", "private key"],
    answer: `Your **seed phrase** (recovery phrase) is a list of words that can restore your wallet and **everything in it** on any device.

- Write it on **paper** (or metal) and keep it somewhere safe and offline.
- **Never** type it into a website, share it in a chat, or give it to "support".
- If you **lose it** and lose access to your device, nobody can recover your funds. There is no reset button, not even the Foundation can help.

If you still have access to your wallet but lost the phrase, make a **new wallet**, back up its phrase properly, and move your DOGE there.`
  },
  {
    id: "wrong-address",
    sources: ["Safety and scams"],
    examples: ["sent to wrong address", "sent doge to the wrong wallet", "can i get my doge back", "reverse transaction", "refund dogecoin", "lost my doge", "wallet hacked", "my doge was stolen"],
    answer: `I'm really sorry. Dogecoin transactions **can't be reversed** once confirmed, and nobody, including the Foundation, can undo them.

- If you sent it to an **exchange or service**, contact their support with the transaction ID; they may be able to help.
- If you think your wallet was **compromised**, move any remaining funds to a **brand-new wallet** with a new seed phrase right away.
- If you were **scammed**, report the account on the platform and to your local authorities.

And be wary of anyone offering to "recover" your funds for a fee: that's a common follow-up scam.`
  },
  {
    id: "run-node",
    sources: ["Dogecoin Core and running a node"],
    examples: ["how do i run a dogecoin node", "run a node", "full node", "set up a node", "node requirements", "why run a node", "host a node", "dogebox"],
    answer: `Running a node helps keep Dogecoin decentralised. Here's the gist:

1. Download **Dogecoin Core** from the [official releases page](${LINKS.core}).
2. Install and start it; it will **sync the whole blockchain**, which takes a while and needs plenty of disk space (pruning can reduce this).
3. Keep it online with a reliable connection. Default ports: **22556** (peer-to-peer) and **22555** (RPC).
4. Use \`dogecoin-cli help\` to explore commands.

The Foundation's **Dogebox** project aims to make running a node plug-and-play. Such decentralise!`
  },
  {
    id: "core-version",
    sources: ["Dogecoin Core and running a node"],
    examples: ["latest dogecoin core version", "download dogecoin core", "core wallet update", "should i upgrade dogecoin core", "1.14.9", "newest release", "where do i download dogecoin"],
    answer: `The latest Dogecoin Core release I know of is **1.14.9** (December 2024), a bug-fix release recommended for all users. Check the [official releases page](${LINKS.core}) for anything newer.

**Only download Dogecoin Core from GitHub** at that link. Fake download sites are a common way to spread malware.`
  },
  {
    id: "rpc",
    sources: ["Dogecoin Core and running a node"],
    examples: ["dogecoin rpc", "dogecoin-cli commands", "what port does dogecoin use", "rpc port", "api for dogecoin", "developer docs", "build on dogecoin", "libdogecoin"],
    answer: `For developers:

- **Dogecoin Core** exposes a JSON-RPC API on port **22555** (peer-to-peer uses **22556**). Run \`dogecoin-cli help\` for the list, or \`dogecoin-cli help <command>\` for details.
- **libdogecoin** is the Foundation's C library for building Dogecoin apps without running a full node.
- **GigaWallet** is a backend that helps businesses accept DOGE.

Code and issues live on [GitHub](https://github.com/dogecoin).`
  },
  {
    id: "mining",
    sources: ["Mining"],
    examples: ["how does dogecoin mining work", "how to mine dogecoin", "mining", "scrypt", "merged mining", "litecoin merged mining", "mining pool", "asic", "how is doge mined", "how are dogecoins mined", "who mines dogecoin", "mined", "miners"],
    answer: `Dogecoin is mined with **proof of work** using the **Scrypt** algorithm. Since 2014 it has been **merged-mined with Litecoin**, so miners can secure both networks at the same time.

Today mining is done mostly with **Scrypt ASIC** machines, usually through **mining pools** that share rewards. Each block pays **10,000 DOGE** plus fees.`
  },
  {
    id: "mining-profit",
    sources: ["Mining"],
    examples: ["can i mine dogecoin on my pc", "cpu mining", "gpu mining dogecoin", "is mining dogecoin profitable", "mine on laptop", "mine on phone", "mining app"],
    answer: `Mining Dogecoin on a regular **PC, laptop or phone** is generally **not profitable** today. The network is secured by specialised Scrypt ASIC hardware, and electricity usually costs more than you'd earn.

Be careful with "cloud mining" or mining apps that promise easy returns: many are scams.`
  },
  {
    id: "buy",
    sources: [],
    examples: ["how do i buy dogecoin", "where to buy doge", "how to get dogecoin", "buy doge", "exchange", "how to sell dogecoin", "cash out doge"],
    answer: `People usually get DOGE through a **cryptocurrency exchange** or a wallet app with a built-in purchase option, or by receiving it from someone else.

I can't recommend a specific exchange, but some tips:

- Use a **reputable, licensed** service in your country.
- Consider moving coins to **your own wallet** afterwards.
- Never buy through someone who DMs you first.

The [getting started guide](${LINKS.site}) on dogecoin.com covers more.`
  },
  {
    id: "price",
    sources: [],
    examples: ["dogecoin price", "price prediction", "will dogecoin go up", "should i buy dogecoin", "is doge a good investment", "will doge hit 1 dollar", "when moon", "should i sell", "is it too late to buy", "how much will doge be worth", "pump"],
    answer: `I can't give price predictions or investment advice, sorry! Nobody can reliably predict prices, and DOGE can be very volatile.

If you're thinking about buying, only use money you can afford to lose and do your own research. For live prices, check a reputable market-data site or exchange.

I'm happy to explain **how Dogecoin works** or **how to keep it safe**, though!`
  },
  {
    id: "scam",
    sources: ["Safety and scams"],
    examples: ["someone dm'd me about a doge giveaway is it legit", "giveaway", "is this a scam", "send doge get double back", "elon giveaway", "someone messaged me", "support asked for my seed phrase", "airdrop", "free dogecoin", "doubling", "verify wallet", "suspicious link"],
    answer: `**That's almost certainly a scam.** Such warning:

- The Dogecoin Foundation **never DMs you first**, never runs giveaways, and never asks you to send DOGE.
- **"Send X, get 2X back"** is always a scam, no matter whose name or photo is used.
- Nobody legitimate will ever ask for your **seed phrase** or to "verify" your wallet.

Don't click their links, block and report the account. If you already sent funds or shared your phrase, move what's left to a **new wallet** right away.`
  },
  {
    id: "foundation",
    sources: ["The Dogecoin Foundation"],
    examples: ["what does the dogecoin foundation work on", "dogecoin foundation", "who runs dogecoin", "what is the foundation", "trailmap", "foundation projects", "who develops dogecoin", "does dogecoin have developers"],
    answer: `The **Dogecoin Foundation** is a non-profit that supports Dogecoin's development, community and adoption. Its open-source projects include:

- **libdogecoin**: a C library for building Dogecoin apps
- **GigaWallet**: a backend that helps businesses accept DOGE
- **Dogebox**: a plug-and-play node and software platform
- **RadioDoge**: sending transactions over radio where internet is limited
- Ongoing work on **Dogecoin Core**

Learn more at [foundation.dogecoin.com](${LINKS.foundation}).`
  },
  {
    id: "radiodoge",
    sources: ["The Dogecoin Foundation"],
    examples: ["radiodoge", "dogecoin without internet", "offline dogecoin", "radio doge"],
    answer: `**RadioDoge** is a Dogecoin Foundation project for sending Dogecoin transactions **over radio**, aimed at places with limited or no internet access. It's part of the Foundation's goal of making DOGE usable by anyone, anywhere. More at [foundation.dogecoin.com](${LINKS.foundation}).`
  },
  {
    id: "merchant",
    sources: ["The Dogecoin Foundation", "House of Doge and Such"],
    examples: ["accept dogecoin as a business", "accept doge payments", "merchant", "gigawallet", "how can my shop take dogecoin", "payment processor", "point of sale"],
    answer: `Great idea, very commerce! Options for accepting DOGE:

- **GigaWallet**: the Foundation's open-source backend that helps businesses and developers accept DOGE.
- **Such**: a self-custodial payments app from House of Doge with **merchant tools** and real-time transaction tracking.
- A regular wallet works for simple person-to-person payments too.

For developers, [GitHub](https://github.com/dogecoin) has the code.`
  },
  {
    id: "house-of-doge",
    sources: ["House of Doge and Such"],
    examples: ["what is house of doge", "house of doge", "such app", "what is such", "dogecoin reserve", "official dogecoin reserve", "dogecoin debit card"],
    answer: `**House of Doge** is the official corporate arm and commercialisation partner of the Dogecoin Foundation. It set up an **Official Dogecoin Reserve**, starting with a purchase of 10 million DOGE.

With Brag House it has developed **Such**, a **self-custodial** Dogecoin payments app with real-time transaction tracking and merchant tools, built on the Foundation's open-source technology.`
  },
  {
    id: "dogecoin-labs",
    sources: ["Dogecoin Labs and DogeOS"],
    examples: ["what is dogecoin labs", "dogecoin labs", "dogeos", "what is dogeos", "chikyu testnet", "dogecoin smart contracts", "dogecoin defi", "dogecoin layer 2", "jordan jefferson"],
    answer: `**Dogecoin Labs** was announced on **21 October 2026**. It's backed by the Dogecoin Foundation as a joint effort with House of Doge, and led by CEO Jordan Jefferson. It brings together:

- **MyDoge**: a Dogecoin wallet
- **DogeOS**: an application layer for building apps on Dogecoin. Its public testnet, **Chikyu**, opened on 30 September 2026.
- **Such**: the payments app

Much build, very ecosystem!`
  },
  {
    id: "vs-bitcoin",
    sources: ["Dogecoin basics", "Mining"],
    examples: ["difference between dogecoin and bitcoin", "dogecoin vs bitcoin", "is dogecoin like bitcoin", "dogecoin vs litecoin", "why dogecoin instead of bitcoin", "dogecoin vs shiba inu"],
    answer: `A quick comparison with Bitcoin:

- **Speed**: Dogecoin blocks every ~1 minute vs ~10 minutes for Bitcoin.
- **Supply**: Dogecoin has no cap (fixed 10,000 DOGE per block); Bitcoin is capped at 21 million.
- **Mining**: Dogecoin uses Scrypt and is merged-mined with Litecoin; Bitcoin uses SHA-256.
- **Fees**: Dogecoin fees are typically a fraction of a DOGE.
- **Vibe**: Dogecoin is built around fun, tipping and everyday use. Such friendly.`
  },
  {
    id: "donate",
    sources: ["The Dogecoin Foundation"],
    examples: ["how do i donate to the dogecoin foundation", "donate", "donation", "donation wallet", "donation address", "sol donation wallet", "solana donation address",
      "solana wallet", "sol address", "tip", "tip the developer", "tip address", "how can i tip you", "eth donation address", "foundation wallet address",
      "what is the foundation's wallet", "where can i send a donation", "support the foundation", "can i donate doge", "is this the foundation's wallet", "is this the official donation address"],
    get answer() {
      return `Such generous, very appreciated!

**To support the Dogecoin Foundation**, use only the official addresses listed on its website: [foundation.dogecoin.com/about](${LINKS.about}). Copy the address from that page yourself, and don't trust "Foundation wallets" shared anywhere else.${tipLine}`;
    }
  },
  {
    id: "contact",
    sources: [],
    examples: ["contact support", "talk to a human", "report a bug", "contact the foundation", "email", "customer service", "complaint", "i need help with my account", "report an issue"],
    answer: `Dogecoin is decentralised, so there's no central customer-support desk for your wallet or account. Here's where to go:

- **Wallet or exchange problems**: contact that wallet's or exchange's own support.
- **Bugs in Dogecoin Core**: report them on [GitHub issues](${LINKS.issues}).
- **The Foundation**: [foundation.dogecoin.com](${LINKS.foundation}).

Remember: real support **never** asks for your seed phrase.`
  }
];

const SEED_WARNING = `**Stop! Please don't share that here.** It looks like it might be a seed phrase or private key.

Anyone who has it can take your DOGE. If it's real:

1. **Create a brand-new wallet** right away and write down its new seed phrase on paper.
2. **Move all your funds** to the new wallet.
3. Never share a seed phrase or private key with anyone, including support.`;

const FALLBACK = `Hmm, I'm not sure about that one. Such question, much stumped! I'm best with questions about **wallets, fees, nodes, mining, safety** and the **Dogecoin Foundation**.

For anything else, try the [Dogepedia](${LINKS.dogepedia}) or [dogecoin.com](${LINKS.site}).`;

const PRICE_RE = /\b(price|prices|predict\w*|invest\w*|moon|mooning|pump\w*|dump\w*|ath|bull\w*|bear\w*|worth it|go up|go down|\d+\s*(x|dollars?|usd|\$))\b|\$\s?\d|should i (buy|sell|hold)|too late to buy|good buy/i;

function looksLikeSecret(text) {
  const t = text.trim();
  if (/\b[1-9A-HJ-NP-Za-km-z]{50,53}\b/.test(t) && /[QRT6]/.test(t[0] || "")) return true; // WIF-like private key
  if (/\b[0-9a-f]{64}\b/i.test(t)) return true; // raw hex private key
  const words = t.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  if (words.length >= 12 && words.length <= 25 && !/[?]/.test(t)) {
    const plain = words.filter((w) => w.length >= 3 && w.length <= 8).length;
    const common = new Set("the a an is my i to of and how what do does can you it in for on with this that be".split(" "));
    const stop = words.filter((w) => common.has(w)).length;
    if (plain / words.length > 0.9 && stop <= 1) return true;
  }
  return false;
}

// Build one searchable "document" per intent from its examples.
const index = buildIndex(
  INTENTS.map((it) => ({ id: it.id, doc: it.id, title: it.id, text: it.examples.join(". "), tokens: tokenize(it.examples.join(" ")) }))
);
const byId = Object.fromEntries(INTENTS.map((it) => [it.id, it]));
const MIN_SCORE = 2.2;

function best(text) {
  const q = text.toLowerCase().trim().replace(/[!.?\s]+$/, "");
  // exact example match wins outright (handles short messages like "hi" or "thanks")
  for (const it of INTENTS) if (it.examples.includes(q)) return { intent: it, score: 99 };
  const [top] = index.search(text, 1);
  return top ? { intent: byId[top.id], score: top.score } : { intent: null, score: 0 };
}

export function answerWithPresets(messages, kb) {
  const userMsgs = messages.filter((m) => m.role === "user");
  const question = userMsgs[userMsgs.length - 1].content;

  if (looksLikeSecret(question)) return { text: SEED_WARNING, sources: ["Safety and scams"], intent: "secret" };
  if (PRICE_RE.test(question) && !/\bfee|cost\b/i.test(question)) return { text: byId.price.answer, sources: [], intent: "price" };

  let hit = best(question);
  // short follow-ups ("and for nodes?") borrow context from the previous question
  if (hit.score < MIN_SCORE && userMsgs.length > 1) {
    const prev = best(`${userMsgs[userMsgs.length - 2].content} ${question}`);
    if (prev.score >= MIN_SCORE) hit = prev;
  }
  if (hit.intent && hit.score >= MIN_SCORE) return { text: hit.intent.answer, sources: hit.intent.sources, intent: hit.intent.id };

  // no preset fits: fall back to the closest knowledge-base section, if it's a strong match
  const [sec] = kb ? kb.search(question, 1) : [];
  if (sec && sec.score >= 3) {
    const body = sec.text.replace(/VERIFY BEFORE LAUNCH:\s*/g, "");
    return { text: `Here's what I know about **${sec.title.toLowerCase()}**:\n\n${body}`, sources: [sec.doc], intent: "kb" };
  }
  return { text: FALLBACK, sources: [], intent: "fallback" };
}
