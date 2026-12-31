const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const money = (v) => v == null ? "–" : "€" + v.toFixed(v < 1 ? 3 : 2);
const date = (s, year) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(new Date(s));
const get = async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(r.status); return r.json(); };

function mark(r) {
  if (!r || r.passed == null) return el("span", { className: "missing", textContent: "No result" });
  return el("span", { className: r.passed ? "pass" : "fail", textContent: r.passed ? "✓ Pass" : "× Fail" });
}

const KINDS = {
  price: (v) => money(v),
  seconds: (v) => v == null ? "–" : v.toFixed(1) + " s",
  tokens: (v) => v == null ? "–" : v.toLocaleString("en-GB"),
};
const SAY = { price: " for 1,000 rounds", seconds: " per answer", tokens: " per round" };

function showIndex(d) {
  $("sample").hidden = !d.sample;
  $("updated").textContent = date(d.updated, true); $("updated").dateTime = d.updated;
  const win = {}, able = d.models.filter((m) => m.passed === m.tasks);
  for (const k in KINDS) {
    win[k] = able.filter((m) => m[k] != null).sort((a, b) => a[k] - b[k])[0];
    $("w-" + k).textContent = win[k]?.name ?? "No winner this time";
    $(`w-${k}-v`).textContent = win[k] ? KINDS[k](win[k][k]) + SAY[k] : "";
  }
  const labels = { price: "Price", seconds: "Time", tokens: "Tokens" };
  $("models").replaceChildren(...[...d.models].sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity)).map((m) => {
    const cells = Object.keys(KINDS).map((k) => { const td = el("td", { className: win[k] === m ? "win" : "", textContent: KINDS[k](m[k]) }); td.dataset.l = labels[k]; return td; });
    const ok = el("td", { textContent: `${m.passed} of ${m.tasks}` }); ok.dataset.l = "Correct";
    return el("tr", {}, el("th", { scope: "row", textContent: m.name }), ...cells, ok);
  }));
  $("index").textContent = money(d.index);
  if (d.index == null || d.previous == null) return;
  const diff = d.index - d.previous;
  $("delta").textContent = Math.abs(diff) < 0.0005 ? "(no change)" : `(${diff < 0 ? "↓" : "↑"} ${money(Math.abs(diff))} since the last measurement)`;
}

function showNews(list) {
  $("news").replaceChildren(...list.slice(0, 3).filter((n) => /^https:\/\//.test(n.url)).map((n) => el("li", {},
    el("span", { className: "muted", textContent: date(n.date) }),
    el("a", { href: n.url, rel: "noopener", target: "_blank", textContent: n.title }),
    el("p", { textContent: n.why + " " }, el("span", { className: "muted", textContent: "Source: " + n.source })))));
  $("news-block").hidden = !list.length;
}

function showResults({ models, tasks, results }) {
  const find = (t, m) => results.find((r) => r.task === t && r.model === m);
  const best = (t) => Math.min(...results.filter((r) => r.task === t && r.passed && r.price != null).map((r) => r.price));
  $("matrix").replaceChildren(
    el("thead", {}, el("tr", {}, el("th", { scope: "col", textContent: "Task" }), ...models.map((m) => el("th", { scope: "col", textContent: m.name })))),
    el("tbody", {}, ...tasks.map((t) => el("tr", {}, el("th", { scope: "row", textContent: t.name }), ...models.map((m) => {
      const r = find(t.id, m.id);
      return el("td", { className: r?.passed && r.price === best(t.id) ? "best" : "" }, el("strong", { textContent: money(r?.price) }), mark(r));
    })))));

  const picker = $("task");
  picker.replaceChildren(...tasks.map((t) => el("option", { value: t.id, textContent: t.name })));
  const show = () => $("rates").replaceChildren(...models.map((m) => ({ m, r: find(picker.value, m.id) })).sort((a, b) => (a.r?.price ?? Infinity) - (b.r?.price ?? Infinity))
    .map(({ m, r }) => el("li", { className: r?.passed && r.price === best(picker.value) ? "best" : "" }, el("span", { textContent: m.name }), el("strong", { textContent: money(r?.price) }), mark(r))));
  picker.addEventListener("change", show); show();
}

function showHistory({ history, basket }) {
  const pts = history.filter((h) => h.index != null && h.basket === basket).slice(-26), svg = $("trend");
  $("weeks").replaceChildren(...pts.map((p) => el("li", { textContent: `${date(p.date)} · ${money(p.index)}` })));
  if (!pts.length) return;
  svg.setAttribute("aria-label", `Index from ${money(pts[0].index)} on ${date(pts[0].date)} to ${money(pts.at(-1).index)} on ${date(pts.at(-1).date)}. All values are listed below.`);
  const add = (tag, attrs, text) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text) n.textContent = text; svg.append(n); return n; };
  const vals = pts.map((p) => p.index), lo0 = Math.min(...vals), hi0 = Math.max(...vals), pad = (hi0 - lo0 || hi0 || 1) * 0.12, lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const t0 = Date.parse(pts[0].date), t1 = Date.parse(pts.at(-1).date);
  const draw = () => {
    const w = svg.clientWidth; if (!w) return;
    svg.replaceChildren();
    const left = 62, right = w - 18, x = (p) => t1 === t0 ? (left + right) / 2 : left + (right - left) * (Date.parse(p.date) - t0) / (t1 - t0), y = (v) => 16 + (hi - v) / (hi - lo) * 167;
    for (let i = 0; i < 5; i++) { const v = lo + (hi - lo) * i / 4; add("line", { x1: left, x2: right, y1: y(v), y2: y(v), stroke: "var(--line)" }); add("text", { x: 0, y: y(v) + 5 }, money(v)); }
    const n = pts.length - 1, labels = n < 2 ? [...new Set([0, n])] : w > 540 && n >= 8 ? [0, Math.round(n / 3), Math.round(2 * n / 3), n] : [0, Math.round(n / 2), n];
    labels.forEach((i) => add("text", { x: x(pts[i]), y: 214, "text-anchor": n === 0 ? "middle" : i === 0 ? "start" : i === n ? "end" : "middle" }, date(pts[i].date)));
    add("polyline", { fill: "none", stroke: "var(--coral)", "stroke-width": 2.5, points: pts.map((p) => `${x(p)},${y(p.index)}`).join(" ") });
    pts.forEach((p, i) => { const c = add("circle", { cx: x(p), cy: y(p.index), r: i === n ? 5 : 3, fill: "var(--coral)" }); c.append(Object.assign(document.createElementNS("http://www.w3.org/2000/svg", "title"), { textContent: `${date(p.date)} · ${money(p.index)}` })); });
  };
  new ResizeObserver(draw).observe(svg); draw();
}

Promise.all(["index", "results", "history"].map((p) => get("/v1/" + p)))
  .then(([i, r, h]) => { showIndex(i); showResults(r); showHistory(h); })
  .catch(() => { $("problem").hidden = false; });
get("/news.json").then(showNews).catch(() => {}); // the figures work without news
