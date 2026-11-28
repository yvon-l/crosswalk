// Finding topics by clause ID or by words. Pure functions, so they can be
// tested without a browser.
import { TOPICS, FRAMEWORKS } from "./data.js";

// "A.8.8", "8.8", "a8.8", "Annex A 8.8" all become "8.8". "Art. 21(2)(e)",
// "article 21 2 e", "21.2.e" become "21.2.e". "CC7.1" stays "cc7.1".
export function normId(s) {
  return String(s).toLowerCase()
    .replace(/annex\s+a\b/g, "")
    .replace(/\b(articles?|arts?|clause|control|section)\.?\s*/g, "")
    .replace(/^\s*a\.?\s*(?=\d)/, "")
    .replace(/[()]/g, ".")
    .replace(/[\s,]+/g, ".")
    .replace(/\.+/g, ".")
    .replace(/^\.|\.$/g, "");
}

// Several IDs in one entry ("Arts 6 and 7", "A.7.1 to A.7.14", "RTS 2024/1774 Art. 10").
function keysOf(id) {
  const keys = new Set([normId(id)]);
  const base = id.replace(/^RTS \d{4}\/\d+\s*/, "");
  keys.add(normId(base));
  const range = /(\d+)\.(\d+) to A?\.?(\d+)\.(\d+)/i.exec(id);
  if (range && range[1] === range[3]) for (let i = +range[2]; i <= +range[4]; i++) keys.add(`${range[1]}.${i}`);
  const pRange = /P(\d)\.1 to P(\d)\.1/.exec(id);
  if (pRange) for (let i = +pRange[1]; i <= +pRange[2]; i++) keys.add(`p${i}.1`);
  const and = /Arts? (\d+) and (\d+)/i.exec(id);
  if (and) { keys.add(and[1]); keys.add(and[2]); }
  return [...keys].filter(Boolean);
}

// An ID query matches a key exactly, or as a prefix that ends at a dot:
// "21.2" matches "21.2.e", but "8.1" doesn't match "8.15".
const idHit = (q, key) => key === q || (key.startsWith(q) && key.charAt(q.length) === ".");

// Whether what was typed is an ID ("8.8", "CC7.1", "Art. 21(2)(e)") rather than words.
const looksLikeId = (raw) => /^(cc|a|c|pi|p)?\d+(\.[\da-z]+)*$/.test(normId(raw));

export function search(query, frameworks = FRAMEWORKS.map((f) => f.id)) {
  const raw = (query || "").trim();
  if (!raw) return TOPICS.map((t) => ({ topic: t, hits: new Set() }));
  const out = [];
  if (looksLikeId(raw)) {
    const q = normId(raw);
    for (const t of TOPICS) {
      const hits = new Set();
      for (const fw of frameworks) for (const ref of t.refs[fw] || []) if (keysOf(ref.id).some((k) => idHit(q, k))) hits.add(`${fw}:${ref.id}`);
      if (hits.size) out.push({ topic: t, hits });
    }
    return out;
  }
  // "vulnerability" should find "vulnerabilities", and "backups" find "backup".
  const words = raw.toLowerCase().split(/\s+/).filter((w) => w.length > 1).map((w) => (w.length > 4 ? w.replace(/(ies|y|es|s)$/, "") : w));
  for (const t of TOPICS) {
    const hits = new Set();
    const topicText = `${t.title} ${t.about}`.toLowerCase();
    let topicHit = words.every((w) => topicText.includes(w));
    for (const fw of frameworks) for (const ref of t.refs[fw] || []) {
      const text = `${ref.id} ${ref.note}`.toLowerCase();
      if (words.every((w) => text.includes(w))) hits.add(`${fw}:${ref.id}`);
    }
    if (topicHit || hits.size) out.push({ topic: t, hits });
  }
  return out;
}

// Every row of the crosswalk, for a spreadsheet.
const cell = (v) => {
  let t = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};
export function toCsv(frameworks = FRAMEWORKS.map((f) => f.id)) {
  const names = Object.fromEntries(FRAMEWORKS.map((f) => [f.id, f.short]));
  const rows = [["topic", "framework", "reference", "what it asks (summary, not the official text)"]];
  for (const t of TOPICS) for (const fw of frameworks) {
    const refs = t.refs[fw] || [];
    if (!refs.length) rows.push([t.title, names[fw], "", "Nothing specific"]);
    for (const r of refs) rows.push([t.title, names[fw], r.id, r.note]);
  }
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
