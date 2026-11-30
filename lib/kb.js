// Knowledge base: loads every .md file in /knowledge, splits it into sections
// on "## " headings, and ranks sections against a question with BM25.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const STOP = new Set(("a an and are as at be but by can do does for from how i if in is it its me my of on or " +
  "so that the their there this to was what when where which who why will with you your about any get got").split(" "));

export function tokenize(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
}

// Builds the search index from [{ file, raw }] documents (see lib/knowledge.generated.js).
export function knowledgeFromDocs(docs) {
  const chunks = [];
  for (const { file, raw } of docs) {
    const docTitle = (raw.match(/^#\s+(.+)$/m)?.[1] || file.replace(/\.md$/, "")).trim();
    const body = raw.replace(/^#\s+.+$/m, "").trim();
    const parts = body.split(/^##\s+/m);
    parts.forEach((part, i) => {
      const lines = part.trim().split("\n");
      const section = i === 0 ? null : lines.shift().trim();
      const text = lines.join("\n").trim();
      if (!text) return;
      const title = section ? `${docTitle}: ${section}` : docTitle;
      chunks.push({ id: `${file}#${i}`, doc: docTitle, title, text, tokens: tokenize(`${title} ${title} ${text}`) });
    });
  }
  return buildIndex(chunks);
}

// Reads a folder of .md files directly (used by tests and scripts).
export async function loadKnowledge(dir) {
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const docs = [];
  for (const file of files) docs.push({ file, raw: (await readFile(path.join(dir, file), "utf8")).replace(/\r\n/g, "\n") });
  return knowledgeFromDocs(docs);
}

export function buildIndex(chunks) {
  const df = new Map();
  for (const c of chunks) for (const t of new Set(c.tokens)) df.set(t, (df.get(t) || 0) + 1);
  const avgLen = chunks.reduce((s, c) => s + c.tokens.length, 0) / Math.max(chunks.length, 1);
  const totalChars = chunks.reduce((s, c) => s + c.text.length, 0);

  function search(query, k = 4) {
    const q = [...new Set(tokenize(query))];
    const N = chunks.length, k1 = 1.4, b = 0.75;
    return chunks
      .map((c) => {
        let score = 0;
        for (const t of q) {
          const f = c.tokens.filter((x) => x === t).length;
          if (!f) continue;
          const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
          score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * c.tokens.length) / avgLen)));
        }
        return { ...c, score };
      })
      .filter((c) => c.score > 0)
      .sort((a, b2) => b2.score - a.score)
      .slice(0, k);
  }

  return { chunks, search, totalChars };
}
