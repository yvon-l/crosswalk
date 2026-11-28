// Wires the page together. Everything is built from data.js with DOM nodes
// and textContent; nothing is fetched.
import { FRAMEWORKS, TOPICS, DEADLINES } from "./data.js";
import { search, toCsv } from "./search.js";

const $ = (id) => document.getElementById(id);
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "text") n.textContent = v; else n.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) n.append(c);
  return n;
}

const ALL = FRAMEWORKS.map((f) => f.id);
const params = new URLSearchParams(location.search);
let shown = (params.get("fw") || "").split(",").filter((x) => ALL.includes(x));
if (!shown.length) shown = [...ALL];

function syncUrl() {
  const p = new URLSearchParams();
  const q = $("q").value.trim();
  if (q) p.set("q", q.slice(0, 100));
  if (shown.length !== ALL.length) p.set("fw", shown.join(","));
  const s = p.toString();
  history.replaceState(null, "", s ? `?${s}` : location.pathname);
}

function topicCard(topic, hits) {
  const rows = shown.map((fw) => {
    const f = FRAMEWORKS.find((x) => x.id === fw);
    const refs = topic.refs[fw] || [];
    return el("div", { class: `fw-row fw-${fw}` },
      el("div", { class: "fw-name", text: f.short }),
      refs.length
        ? el("ul", { class: "refs" }, refs.map((r) => el("li", { class: hits.has(`${fw}:${r.id}`) ? "hit" : null },
            el("code", { class: "ref-id", text: r.id }), el("span", { class: "ref-note", text: r.note }))))
        : el("p", { class: "none", text: "Nothing specific" }));
  });
  return el("article", { class: "topic", id: `t-${topic.id}`, "aria-labelledby": `h-${topic.id}` },
    el("h2", { class: "topic-h", id: `h-${topic.id}` }, el("a", { href: `#t-${topic.id}`, text: topic.title })),
    el("p", { class: "topic-about", text: topic.about }),
    rows);
}

function render() {
  const q = $("q").value;
  const found = search(q, shown);
  $("results").replaceChildren(...found.map((x) => topicCard(x.topic, x.hits)));
  $("toc").replaceChildren(...(q.trim() ? [] : TOPICS.map((t) => el("a", { href: `#t-${t.id}`, text: t.title }))));
  if (q.trim()) {
    const n = found.reduce((a, x) => a + x.hits.size, 0);
    $("status").textContent = found.length
      ? `${found.length} topic${found.length === 1 ? "" : "s"} for "${q.trim()}"${n ? `, ${n} matching reference${n === 1 ? "" : "s"} highlighted` : ""}.`
      : `Nothing for "${q.trim()}". Try a clause number like 8.8 or CC6.1, or a word like backup.`;
  } else $("status").textContent = "";
  syncUrl();
}

function boxes() {
  $("fw-boxes").replaceChildren(...FRAMEWORKS.map((f) => {
    const box = el("input", { type: "checkbox", id: `fw-${f.id}`, value: f.id, checked: shown.includes(f.id) });
    box.addEventListener("change", () => {
      shown = ALL.filter((id) => $(`fw-${id}`).checked);
      if (!shown.length) { box.checked = true; shown = [f.id]; }
      render();
    });
    return el("label", { class: "fw-box", for: `fw-${f.id}` }, box, ` ${f.short}`);
  }));
}

function deadlines() {
  $("dl").replaceChildren(el("div", { class: "table-wrap" }, el("table", { class: "dl" },
    el("thead", {}, el("tr", {}, el("th", { text: "Law" }), el("th", { text: "What and to whom" }), el("th", { text: "Steps" }))),
    el("tbody", {}, DEADLINES.map((d) => el("tr", {},
      el("td", {}, el("strong", { text: d.law }), d.ref ? el("span", { class: "kind", text: d.ref }) : null),
      el("td", {}, el("span", { text: d.what }), el("span", { class: "kind", text: d.note })),
      el("td", {}, el("ol", { class: "steps" }, d.steps.map(([step, when]) => el("li", {}, el("strong", { text: step }), el("span", { text: ` ${when}` })))))))))));
}

function frameworks() {
  $("fws").replaceChildren(...FRAMEWORKS.map((f) => el("div", { class: "fw-card" },
    el("h3", { text: f.name }),
    el("p", { text: f.what }),
    el("p", { class: "kind" }, el("strong", { text: "Who it's for. " }), f.who),
    el("p", { class: "kind", text: f.status }),
    el("p", {}, el("a", { href: f.source, target: "_blank", rel: "noopener noreferrer", text: f.sourceLabel })))));
}

$("q").value = (params.get("q") || "").slice(0, 100);
boxes();
deadlines();
frameworks();
render();
$("find").addEventListener("submit", (e) => { e.preventDefault(); render(); });
let t;
$("q").addEventListener("input", () => { clearTimeout(t); t = setTimeout(render, 150); });

const csv = el("button", { type: "button", class: "btn", text: "Download the crosswalk as CSV" });
csv.addEventListener("click", () => {
  const url = URL.createObjectURL(new Blob([toCsv(shown)], { type: "text/csv;charset=utf-8" }));
  const a = el("a", { href: url, download: "crosswalk.csv" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});
$("about").after(el("div", { class: "actions" }, csv));
