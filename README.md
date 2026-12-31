# n54-token-index — Token Index (working title)

What the same everyday task costs on different AI models. A fixed basket of 5 tasks runs on 5 models through OpenRouter; code checks each answer; the site and a free read-only API show the prices in euros per 1,000 runs.

- Address: https://index.n54.be
- Status: v0.5.0, sample data until the first real run is finished. Not indexed by search engines (`public/_headers`).
- Page: `public/`. Worker: `src/`. Database: Cloudflare D1 `n54-token-index-db`, schema in `migrations/`.

## Method
- Each model does each task 3 times. The price is the median of what OpenRouter billed (`usage.cost`), converted at the ECB rate. A task is passed when most answers pass.
- Also measured: seconds from question to full answer, and output tokens (thinking included). `/v1/index` gives one line per model.
- Index = sum of the lowest passing price per task. No index is shown if a task has no passing model.
- Basket `2027-2` (from January 2027) has a harder contract, code and invoice task. A new basket starts a new index series.
- Prices are checked every day. A run starts every Thursday, and when a model is new or its middle price moves more than 10% (at most once every 3 days). A run where over 30% of calls failed is not published.
- The tasks and checks were written with Claude (Anthropic), whose models are also measured. No AI model judges answers; all checks are in `src/tasks.js`.

## News
`public/news.json`: three short items, newest first, in our own words with a link to the source. Edited by hand, checked before publishing.

## Money
- `BUDGET_EUR_PER_DAY` (2) is a hard stop: the worst-case price of a call is reserved in the database before the call is made.
- `MEASURE` in `wrangler.jsonc` is the main switch. Set it to `off` to stop all paid calls.
- Visitors can never start a call to a model.

## Secrets (Cloudflare dashboard, never in the code)
- `OPENROUTER_API_KEY` — a key only for this project, with its own credit limit
- `ADMIN_PASSWORD` — at least 16 characters; opens `/admin` (spend, runs, errors). Any user name.
- optional: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — message at 80% of the day limit

## API
`GET /v1/index`, `/v1/history`, `/v1/results`; `.csv` on the last two. 60 requests a minute per address.

## Run
`npm install`, `npx wrangler d1 migrations apply n54-token-index-db --local`, `npm run dev`. Tests: `npm test`.

## Deploy
A push to `main` deploys through Cloudflare Workers Builds.
