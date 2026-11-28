import { test } from "node:test";
import assert from "node:assert/strict";
import { FRAMEWORKS, TOPICS, DEADLINES } from "../site/src/data.js";
import { search, normId, toCsv } from "../site/src/search.js";

const ISO_A = { 5: 37, 6: 8, 7: 14, 8: 34 };
const SOC2_CC = { 1: 5, 2: 3, 3: 4, 4: 2, 5: 3, 6: 8, 7: 5, 8: 1, 9: 2 };

function isoOk(id) {
  const a = /^A\.([5-8])\.(\d+)(?: to A\.([5-8])\.(\d+))?$/.exec(id);
  if (a) return +a[2] >= 1 && +a[2] <= ISO_A[a[1]] && (!a[3] || (+a[4] <= ISO_A[a[3]] && +a[4] > +a[2]));
  const c = /^Clause (\d+)(?:\.\d+){0,2}$/.exec(id);
  return !!c && +c[1] >= 4 && +c[1] <= 10;
}
function soc2Ok(id) {
  const cc = /^CC(\d)\.(\d)$/.exec(id);
  if (cc) return +cc[2] >= 1 && +cc[2] <= SOC2_CC[cc[1]];
  return /^(A1\.[1-3]|C1\.[12]|PI1\.[1-5]|P1\.1 to P8\.1)$/.test(id);
}
const ART = (max) => (id) => {
  const m = /^(?:RTS \d{4}\/\d+ )?Arts?\.? (\d+)(?: and (\d+))?(?:\(\d+\))?(?:\([a-z]\))?(?:, opening words)?$/.exec(id);
  return !!m && +m[1] >= 1 && +m[1] <= max;
};
const craOk = (id) => /^Annex I, Part I \(1\)$|^Annex I, Part I \(2\)\([a-m]\)$|^Annex I, Part II \([1-8]\)$/.test(id) || ART(71)(id);
const CHECK = { iso: isoOk, soc2: soc2Ok, nis2: ART(46), dora: ART(64), cra: craOk };

test("every reference is a real clause, control or article of its framework", () => {
  for (const t of TOPICS) for (const f of FRAMEWORKS) {
    assert.ok(Array.isArray(t.refs[f.id]), `${t.id} has an entry for ${f.id}`);
    for (const r of t.refs[f.id]) assert.ok(CHECK[f.id](r.id), `${t.id}: ${f.id} ${r.id}`);
  }
});

test("topics are unique, and every summary is short, plain and our own words", () => {
  const ids = TOPICS.map((t) => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const t of TOPICS) {
    for (const [fw, refs] of Object.entries(t.refs)) for (const r of refs) {
      assert.ok(r.note.length >= 10 && r.note.length <= 170, `${t.id} ${fw} ${r.id}: ${r.note.length} chars`);
      assert.ok(!/[–—]/.test(r.note), `${r.id}: no en or em dashes`);
      assert.ok(/\.$/.test(r.note), `${r.id}: ends with a full stop`);
    }
    assert.ok(Object.values(t.refs).some((x) => x.length), `${t.id} maps to something`);
  }
  for (const s of [JSON.stringify(TOPICS), JSON.stringify(DEADLINES), JSON.stringify(FRAMEWORKS)]) assert.ok(!/[–—]/.test(s), "no en or em dashes anywhere");
});

test("the deadlines are the ones the laws set", () => {
  const by = Object.fromEntries(DEADLINES.map((d) => [d.law, d]));
  assert.deepEqual(by.NIS2.steps.map((s) => s[1]).slice(0, 2), ["24 hours", "72 hours"]);
  assert.match(by.DORA.steps[0][1], /4 hours after classifying.*24 hours after becoming aware/);
  assert.match(by.DORA.steps[1][1], /72 hours after the initial notification/);
  assert.match(by.CRA.steps[2][1], /14 days after a fix is available.*1 month/);
  assert.match(by.CRA.note, /11 September 2026/);
  assert.equal(by.GDPR.steps[0][1], "72 hours");
});

test("search by clause: ISO, SOC 2 and EU article forms", () => {
  const ids = (q) => search(q).map((x) => x.topic.id);
  assert.deepEqual(ids("8.8"), ["vulns", "disclosure"]);
  assert.deepEqual(ids("A.8.8"), ids("8.8"));
  assert.ok(!ids("8.1").includes("monitoring"), "8.1 doesn't match 8.15");
  assert.deepEqual(ids("CC7.1"), ["config", "vulns"]);
  assert.ok(ids("cc6").length >= 4, "a family prefix finds all of it");
  assert.deepEqual(ids("Art. 21(2)(e)"), ids("21(2)(e)"));
  assert.ok(ids("Art. 21(2)(e)").includes("sdlc"));
  assert.deepEqual(ids("9(4)(e)"), ["change"]);
  assert.ok(ids("7.5").includes("physical"), "inside a range of controls");
  assert.ok(ids("P3.1").includes("data"), "inside the privacy criteria range");
  assert.deepEqual(search("zzz9999").length, 0);
});

test("search by words, and only in the frameworks shown", () => {
  assert.ok(search("backup").some((x) => x.topic.id === "continuity"));
  const v = search("vulnerability").find((x) => x.topic.id === "vulns");
  assert.ok(v.hits.has("iso:A.8.8") && v.hits.has("soc2:CC7.1"), "a singular finds the plural");
  assert.ok(search("backups").some((x) => x.topic.id === "continuity"));
  assert.ok(search("software bill").some((x) => x.topic.id === "sbom"));
  const onlyCra = search("CC7.1", ["cra"]);
  assert.equal(onlyCra.length, 0, "a SOC 2 criterion isn't found when SOC 2 is hidden");
  assert.equal(normId("Annex A 8.8"), "8.8");
  assert.equal(normId("Article 23"), "23");
});

test("CSV covers every topic, marks gaps and can't become a formula", () => {
  const csv = toCsv();
  assert.match(csv, /^topic,framework,reference/);
  assert.match(csv, /Security updates for customers,ISO 27001,,Nothing specific/);
  for (const t of TOPICS) assert.ok(csv.includes(t.title.includes(",") ? `"${t.title}"` : t.title), t.title);
  assert.ok(!/(^|,)[=+@]/m.test(csv.replace(/"'[=+\-@]/g, "")), "no cell starts with a formula character");
});
