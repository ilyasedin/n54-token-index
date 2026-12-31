# Changelog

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
