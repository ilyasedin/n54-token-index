# Changelog

## v0.5.0 — 2026-12-31
- Own icon for the browser and the phone home screen.
- Short opening animation, once per visit. Skipped for people who ask for less motion.

## v0.4.2 — 2026-12-31
- `/api/usage` reports the AI tokens used, for the project dashboard on n54.be.

## v0.4.1 — 2026-12-31
- New address: index.n54.be. The workers.dev address is switched off.

## v0.4.0 — 2026-12-31
Harder tasks (basket 2027-2), used from the next run.
- Contract: three parts that overrule each other, six calculated answers.
- Invoice: find the wrong line and correct everything that follows from it.
- Code: shelf codes with exceptions, checked on more than 1,000 cases.
- A new basket starts a new index series.
- Longer answers allowed; requests skip providers above the reserved price.

## v0.3.0 — 2026-12-31
A simpler page with three measures.
- Cheapest, fastest and fewest tokens at the top, one table with all models below.
- Three AI news items on the page.
- Task prices, chart, method and API are closed until you open them.
- API: seconds and tokens added, plus one line per model in /v1/index.

## v0.2.0 — 2026-12-31
Measuring is on.
- The first run starts by itself within minutes.
- Extra runs only for price moves above 10%, at most once every 3 days.
- Runs where most calls failed are not published.

## v0.1.0 — 2026-12-31
First version, on sample data.
- Page based on the "Editorial" design made with ChatGPT.
- Basket of 5 tasks with checks in code, weekly runs, daily price check.
- Read-only API in JSON and CSV with rate limit and cache.
- Hard daily spending limit and a password-protected admin page.
