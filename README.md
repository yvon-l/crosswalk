# crosswalk

ISO/IEC 27001, SOC 2, NIS2, DORA and the EU Cyber Resilience Act, side by side.

**Use it:** https://crosswalk.kimberly-wood.com

If you run security for a company that sells into Europe, you can end up answering to all five of these at once. They cover much of the same ground in different words, and most crosswalks are either behind a paywall or a spreadsheet of one-to-one mappings that don't hold up. This one maps each framework onto 24 shared topics and says, in plain words, what each clause asks on that topic.

## What it shows

- **24 topics**, from leadership and risk assessment to SBOMs and security updates for customers. For each, the clauses, controls or articles from every framework that deal with it, with a one-line summary of what each asks. Where a framework has nothing aimed at a topic, it says so.
- **Search by clause.** `8.8`, `A.8.8`, `CC7.1`, `cc6`, `Art. 21(2)(e)`, `9(4)(e)`, or a word like `backup`. Matches are highlighted, and the search stays in the page address so you can share it.
- **Pick the frameworks you care about**, and hide the rest.
- **Incident reporting deadlines** for NIS2, DORA, the CRA and GDPR in one table, since that's where they differ most.
- **A CSV** of the whole crosswalk.

## How to read it

Each framework is mapped onto shared topics, not onto the others. Two clauses on the same topic are rarely the same requirement, and meeting one doesn't mean you meet the other. Treat it as a map for your own analysis, not legal advice or an audit opinion.

The summaries are my own words. No text from ISO/IEC 27001 or the AICPA Trust Services Criteria is reproduced; only the clause and criteria numbers are used. NIS2, DORA and the CRA are EU law and free to read on EUR-Lex, linked from the page.

## Sources and dates

- ISO/IEC 27001:2022, clauses 4 to 10 and Annex A (93 controls)
- AICPA Trust Services Criteria (2017, points of focus revised 2022)
- NIS2: Directive (EU) 2022/2555, Articles 20, 21, 23 and others
- DORA: Regulation (EU) 2022/2554, with Delegated Regulations 2024/1774 (ICT risk management) and 2025/301 (incident reporting time limits)
- CRA: Regulation (EU) 2024/2847, Article 13, Article 14 (reporting, applies since 11 September 2026) and Annex I

The deadlines were checked in November 2026. If a mapping or a deadline looks wrong, please open an issue with the clause and why.

## How it's built

All the mapping is data in `site/src/data.js`, so it can be read and corrected in one place. The page is static: no function, no network requests (its Content Security Policy allows none), no cookies, no analytics. Everything is drawn with `textContent`.

## Run it locally

```
npm install
npm run serve
```

Then open http://127.0.0.1:8788.

## Tests

```
npm test
```

The data tests check that every reference is a real clause, control or article of its framework (Annex A runs 5.1 to 8.34, SOC 2's common criteria CC1.1 to CC9.2, and so on), that every summary is short and plain, and that the deadlines are the ones the laws set. Search tests cover the ways people type clause numbers. Browser tests run the real page under its Content Security Policy, including a hostile search in the address.

## License

MIT for the code and the summaries. The fonts (Bricolage Grotesque, Instrument Sans, JetBrains Mono) are under the SIL Open Font License; their licenses are in `site/fonts/`.
