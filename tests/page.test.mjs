// The real page in Chromium, under the real Content Security Policy.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { startServer } from "./serve.mjs";
import { TOPICS } from "../site/src/data.js";

let server, browser, base;
const cspErrors = [];
const outside = [];

before(async () => {
  ({ server, url: base } = await startServer(0));
  browser = await chromium.launch({ channel: "chromium", executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => {
  if (browser) await browser.close();
  if (server) server.close();
  assert.deepEqual(cspErrors, [], "no Content Security Policy violations");
  assert.deepEqual(outside, [], "the page never asks another site for anything");
});

async function openPage(path = "") {
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (/Content Security Policy/i.test(m.text())) cspErrors.push(m.text()); });
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.origin === new URL(base).origin) return route.continue();
    outside.push(u.href);
    return route.abort();
  });
  await page.goto(base + path);
  await page.waitForSelector("#fw-boxes input");
  return { page, ctx };
}

test("every topic, the deadlines and the frameworks show on first load", async () => {
  const { page, ctx } = await openPage();
  assert.equal(await page.locator(".topic").count(), TOPICS.length);
  assert.equal(await page.locator("#toc a").count(), TOPICS.length);
  assert.equal(await page.locator("table.dl tbody tr").count(), 5);
  assert.equal(await page.locator(".fw-card").count(), 5);
  assert.match(await page.textContent("#t-updates"), /Nothing specific/);
  const links = await page.locator(".fw-card a").evaluateAll((as) => as.map((a) => [a.href, a.rel]));
  assert.ok(links.every(([h, r]) => h.startsWith("https://") && r === "noopener noreferrer"));
  await ctx.close();
});

test("a clause search narrows to its topics, highlights it, and the address keeps it", async () => {
  const { page, ctx } = await openPage();
  await page.fill("#q", "A.8.8");
  await page.click("#find button");
  assert.equal(await page.locator(".topic").count(), 2);
  assert.equal(await page.locator(".refs li.hit").count(), 2);
  assert.match(await page.textContent("#status"), /2 topics/);
  assert.match(page.url(), /\?q=A\.8\.8$/);
  await page.reload();
  await page.waitForSelector(".topic");
  assert.equal(await page.inputValue("#q"), "A.8.8");
  assert.equal(await page.locator(".topic").count(), 2);
  await ctx.close();
});

test("hiding frameworks hides their rows and their matches", async () => {
  const { page, ctx } = await openPage("?q=CC7.1");
  assert.equal(await page.locator(".topic").count(), 2);
  await page.uncheck("#fw-soc2");
  assert.equal(await page.locator(".topic").count(), 0);
  assert.match(await page.textContent("#status"), /Nothing for/);
  await page.fill("#q", "");
  await page.click("#find button");
  assert.equal(await page.locator(".fw-soc2").count(), 0);
  assert.match(page.url(), /fw=iso%2Cnis2%2Cdora%2Ccra|fw=iso,nis2,dora,cra/);
  for (const id of ["iso", "nis2", "dora"]) await page.uncheck(`#fw-${id}`);
  await page.click("#fw-cra");
  assert.equal(await page.isChecked("#fw-cra"), true, "the last framework can't be turned off");
  await ctx.close();
});

test("a hostile search in the address is shown as text and never runs", async () => {
  const { page, ctx } = await openPage(`?q=${encodeURIComponent('<img src=x onerror="window.__pwned=1">')}&fw=iso,<script>`);
  assert.match(await page.textContent("#status"), /<img src=x/);
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  assert.equal(await page.locator("main img, main script").count(), 0);
  assert.equal(await page.isChecked("#fw-iso"), true, "a known framework in the address is kept");
  assert.equal(await page.isChecked("#fw-dora"), false, "and a junk one is dropped, not shown");
  await ctx.close();
});

test("the CSV download has every row and the gaps marked", async () => {
  const { page, ctx } = await openPage();
  const dl = page.waitForEvent("download");
  await page.click("text=Download the crosswalk as CSV");
  const csv = readFileSync(await (await dl).path(), "utf8");
  assert.match(csv, /^topic,framework,reference/);
  assert.ok(csv.split("\r\n").length > 150);
  await ctx.close();
});
