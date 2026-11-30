// Checks that common phrasings reach the right preset answer. Add a line here whenever
// you add an intent to lib/presets.js.
import { answerWithPresets } from "../lib/presets.js";
import { loadKnowledge } from "../lib/kb.js";
const kb = await loadKnowledge(new URL("../knowledge", import.meta.url).pathname);
const cases = [
 ["hi","greeting"],["Hello!","greeting"],["gm frens","greeting"],["thanks so much","thanks"],["what can you do?","about-bot"],
 ["What is Dogecoin?","what-is-dogecoin"],["explain doge to me like im 5","what-is-dogecoin"],["who created doge","history"],["when did dogecoin start","history"],
 ["is the dog in the logo real","kabosu"],["is there a supply cap on doge?","supply"],["how many dogecoins exist","supply"],["is dogecoin inflationary","supply"],
 ["how long is a block","block-time"],["how much does it cost to send doge","fees"],["are fees high","fees"],["what fee should I set","fees"],
 ["how long until my transfer arrives","confirmations"],["how many confirmations do exchanges need","confirmations"],["my tx is stuck pending for hours","stuck-tx"],
 ["how do i create a wallet","wallet-setup"],["I'm new, how do I get started?","wallet-setup"],["what's the best wallet for doge","wallet-types"],["does ledger support dogecoin","wallet-types"],
 ["I lost my recovery phrase","seed-phrase"],["where should I keep my seed words","seed-phrase"],["i sent doge to the wrong address","wrong-address"],["my wallet got hacked","wrong-address"],
 ["how to run a full node","run-node"],["what are the hardware requirements for a node","run-node"],["where can I download dogecoin core","core-version"],["what's the latest core release","core-version"],
 ["what rpc port does dogecoin use","rpc"],["I'm a developer, how do I build on dogecoin","rpc"],["how is doge mined","mining"],["can I mine doge on my laptop","mining-profit"],["is mining profitable","mining-profit"],
 ["where can I buy doge","buy"],["will doge hit $1","price"],["should i buy dogecoin now","price"],["dogecoin price prediction 2027","price"],
 ["elon is giving away doge on twitter, legit?","scam"],["someone from support DMed me asking for my seed phrase","scam"],["what does the foundation do","foundation"],
 ["tell me about radiodoge","radiodoge"],["can my store accept dogecoin","merchant"],["what is the such app","house-of-doge"],["what is dogeos","dogecoin-labs"],
 ["how is dogecoin different from bitcoin","vs-bitcoin"],
 ["what's the sol donation wallet?","donate"],["how can I donate to the dogecoin foundation","donate"],["where do I send a donation","donate"],
 ["is B8FkUdtNNkWmBsvaHK4iWDksd1mHkaxjFrywt15yfPsp the foundation's new wallet?","donate"],["what's the foundation wallet address","donate"],["how do I report a bug","contact"],
 ["abandon ability able about above absent absorb abstract absurd abuse access accident","secret"],
 ["what's the weather in berlin","fallback"],["write me a poem about cats","fallback"],
];
let ok=0;
for (const [q,want] of cases){ const r=answerWithPresets([{role:"user",content:q}],kb); const pass=r.intent===want; if(pass)ok++; else console.log("MISS",JSON.stringify(q),"->",r.intent,"want",want); }
const f=answerWithPresets([{role:"user",content:"how do I run a node"},{role:"assistant",content:"..."},{role:"user",content:"and which port?"}],kb);
if (f.intent !== "rpc") { console.log("MISS follow-up ->", f.intent); ok--; }
console.log(`Preset matching: ${ok}/${cases.length} phrasings matched.`);
if (ok !== cases.length) process.exit(1);
