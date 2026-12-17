import { dayNumber, puzzleFor } from "./puzzles.js";

const LIVES = 3, MAX_LINKS = 10, PASS = 6;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (w) => w.toLowerCase().replace(/[^a-z' -]/g, "").replace(/\s+/g, " ").trim();
const tier = (s) => (s >= 9 ? "c9" : s >= 7 ? "c7" : s >= PASS ? "c6" : "cx");
const square = (e) => (e.t === "hint" ? "❔" : e.t === "snap" ? "⬛" : e.s >= 9 ? "🟧" : e.s >= 7 ? "🟨" : "⬜");
const cell = (e, k) => `<i style="--k:${k}" class="cell ${e.t === "hint" ? "ch" : e.t === "snap" ? "cx" : tier(e.s)}"></i>`;

const today = dayNumber();
const DEMO = new URLSearchParams(location.search).has("demo");
const demo = DEMO ? await import("./demo.js") : null;
const puzzle = DEMO ? { ...puzzleFor(today), ...demo.PUZZLE } : puzzleFor(today);
const KEY = `span:day:${today}`;
const STATS_KEY = "span:stats";

let state = (!DEMO && JSON.parse(localStorage.getItem(KEY) || "null")) || {
  chain: [{ word: puzzle.start }], // accepted words; each after the first has score + reason
  events: [], // in order: {t:'ok',s} | {t:'snap'} | {t:'hint'}
  lives: LIVES,
  hints: 0,
  status: "playing",
  rival: null,
};
let stats = (!DEMO && JSON.parse(localStorage.getItem(STATS_KEY) || "null")) || { played: 0, wins: 0, streak: 0, best: 0, lastWin: 0, dist: {} };
let busy = false;

const save = () => !DEMO && localStorage.setItem(KEY, JSON.stringify(state));
const saveStats = () => !DEMO && localStorage.setItem(STATS_KEY, JSON.stringify(stats));
const last = () => state.chain[state.chain.length - 1].word;
const links = () => state.chain.length - 1 + state.hints;
const used = () => new Set(state.chain.map((c) => c.word));

async function api(body) {
  if (DEMO) return demo.mockApi(body);
  const r = await fetch("/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Network trouble, try again.");
  return j;
}

/* ---------- rendering ---------- */
let shown = 0; // chain items already on screen (only new ones animate in)
let shownLives = null;
let shownLinks = null;

function render() {
  $("puzzleLabel").textContent = `Bridge #${puzzle.n} · ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  const lostNow = shownLives !== null && state.lives < shownLives;
  $("lives").innerHTML = Array.from({ length: LIVES }, (_, i) =>
    `<div class="plank ${i >= state.lives ? "lost" : ""} ${lostNow && i === state.lives ? "drop" : ""}"></div>`).join("");
  shownLives = state.lives;
  const n = links();
  $("count").innerHTML = `<b>${n}</b> link${n === 1 ? "" : "s"} · max ${MAX_LINKS}`;
  if (shownLinks !== null && n !== shownLinks) bump($("count"));
  shownLinks = n;

  const won = state.status === "won";
  const first = shown === 0;
  let html = "";
  state.chain.forEach((c, i) => {
    const fresh = i >= shown;
    const d = first ? i * 110 : 0; // stagger on page load
    if (i > 0) {
      html += `<div class="link ${fresh ? "enter" : ""}" style="--d:${d}ms;--i:${i}"><span class="score ${tier(c.score)}" ${fresh ? `data-count="${c.score}"` : ""}>${fresh ? 0 : c.score}/10</span><div class="rope ${tier(c.score)}"></div><div class="meta">${esc(c.reason)}</div></div>`;
    }
    const isStart = i === 0, isTarget = won && i === state.chain.length - 1;
    const cls = isStart ? "start" : isTarget ? "target reached" : "";
    html += `<div class="node ${cls} ${fresh ? "enter" : ""}" style="--d:${i > 0 ? d + 260 : d}ms">${isStart ? '<span class="tag">START</span>' : isTarget ? '<span class="tag">TARGET</span>' : ""}${esc(c.word)}</div>`;
  });
  const grew = !first && state.chain.length > shown;
  if (!won) html += `<div class="gap" id="gap"></div><div class="node target pending ${first ? "enter" : grew ? "settle" : ""}" style="--d:${state.chain.length * 110}ms"><span class="tag">TARGET</span>${esc(puzzle.target)}</div>`;
  const board = $("board");
  board.innerHTML = html;
  board.classList.toggle("won", won);
  $("stage").parentElement.classList.toggle("won", won);
  shown = state.chain.length;

  for (const el of board.querySelectorAll("[data-count]")) countUp(el, +el.dataset.count, first ? 400 : 260);
  $("watermark").textContent = puzzle.target;

  $("fromWord").textContent = last();
  $("pairStart").textContent = puzzle.start;
  $("pairTarget").textContent = puzzle.target;
  $("panelStreak").textContent = stats.streak;
  const stage = $("stage");
  requestAnimationFrame(() => (stage.scrollTop = stage.scrollHeight));
  $("crossWord").textContent = puzzle.target;
  const over = state.status !== "playing";
  $("form").style.display = over ? "none" : "";
  if (over && !$("doneMsg")) {
    const d = document.createElement("div");
    d.id = "doneMsg"; d.className = "done-msg";
    d.innerHTML = `<button class="primary" id="btnResults">See results</button>`;
    $("play").appendChild(d);
    $("btnResults").onclick = showEnd;
  }
  $("btnHint").disabled = state.hints >= 2;
}

function bump(el) {
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}

function countUp(el, to, delay) {
  const start = performance.now() + delay, dur = 520;
  const step = (now) => {
    const p = Math.min(1, Math.max(0, (now - start) / dur));
    el.textContent = `${Math.round(to * (1 - Math.pow(1 - p, 3)))}/10`;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// While the judge thinks, the word hangs in the gap.
function showProbe(word) {
  const gap = $("gap");
  if (!gap) return;
  gap.classList.add("thinking");
  gap.innerHTML = `<div class="probe">${esc(word)}</div>`;
}

// A rejected word falls off the bridge.
function dropGhost(word) {
  const gap = $("gap");
  if (!gap) return;
  const g = document.createElement("div");
  g.className = "probe fall";
  g.textContent = word;
  gap.appendChild(g);
  g.addEventListener("animationend", () => g.remove());
}

function toast(msg, kind = "info") {
  const t = $("toast");
  t.className = `toast show ${kind}`;
  t.innerHTML = msg;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => (t.className = "toast"), 5000);
}

function setBusy(b) {
  busy = b;
  $("play").classList.toggle("busy", b);
  for (const id of ["btnLink", "btnCross", "btnHint", "word"]) $(id).disabled = b;
  if (!b) { $("btnHint").disabled = state.hints >= 2; $("word").focus(); }
}

/* ---------- game actions ---------- */
async function tryLink(raw) {
  if (busy || state.status !== "playing") return;
  const word = clean(raw);
  if (word.length < 2 || word.split(" ").length > 3) return toast("Enter a real word (up to 3 words).", "bad");
  if (used().has(word)) return toast(`<b>${esc(word)}</b> is already on your bridge.`, "bad");
  const from = last();
  setBusy(true);
  toast(`The judge is weighing <b>${esc(from)} → ${esc(word)}</b>…`);
  showProbe(word);
  try {
    const { score, reason } = await api({ action: "judge", a: from, b: word });
    if (score >= PASS) {
      state.chain.push({ word, score, reason });
      state.events.push({ t: "ok", s: score });
      $("toast").className = "toast";
      if (word === puzzle.target) finish("won");
      else if (links() >= MAX_LINKS) finish("lost");
    } else {
      state.lives--;
      state.events.push({ t: "snap" });
      toast(`<b>Snapped.</b> <b>${esc(from)} → ${esc(word)}</b> scored ${score}/10. <i>${esc(reason)}</i>`, "bad");
      $("play").classList.add("shake");
      setTimeout(() => $("play").classList.remove("shake"), 400);
      if (state.lives <= 0) finish("lost");
    }
    $("word").value = "";
    save(); render();
    if (score < PASS) dropGhost(word);
  } catch (e) {
    const gap = $("gap");
    if (gap) { gap.classList.remove("thinking"); gap.innerHTML = ""; }
    toast(esc(e.message), "bad");
  } finally {
    setBusy(false);
  }
}

async function hint() {
  if (busy || state.hints >= 2 || state.status !== "playing") return;
  setBusy(true);
  toast("Asking the bridge spirit…");
  try {
    const { hint } = await api({ action: "hint", current: last(), target: puzzle.target });
    state.hints++;
    state.events.push({ t: "hint" });
    save(); render();
    toast(`<b>Hint.</b> ${esc(hint)}`, "info");
    if (links() >= MAX_LINKS) { finish("lost"); render(); }
  } catch (e) {
    toast(esc(e.message), "bad");
  } finally {
    setBusy(false);
  }
}

function finish(result) {
  state.status = result;
  stats.played++;
  if (result === "won") {
    stats.wins++;
    stats.streak = stats.lastWin === today - 1 ? stats.streak + 1 : 1;
    stats.best = Math.max(stats.best, stats.streak);
    stats.lastWin = today;
    stats.dist[links()] = (stats.dist[links()] || 0) + 1;
  } else {
    stats.streak = 0;
  }
  save(); saveStats();
  fetchRival().catch(() => {}); // start early so results open complete
  setTimeout(showEnd, result === "won" ? 2200 : 900);
}

/* ---------- end screen ---------- */
function shareText() {
  const head = state.status === "won" ? `${links()} links` : "no crossing";
  const ai = state.rival ? ` (AI: ${state.rival.length - 1})` : "";
  return `SPAN #${puzzle.n} · ${head}${ai}\n${puzzle.start.toUpperCase()} ${state.events.map(square).join("")} ${puzzle.target.toUpperCase()}\nstreak ${stats.streak}\n${location.origin}`;
}

const pathHtml = (words) =>
  `<div class="path">${words.map((w, i) => `<span class="chip ${i === 0 || i === words.length - 1 ? "end" : ""}">${esc(w)}</span>`).join('<span class="arrow">→</span>')}</div>`;

// Fetch the AI's own bridge once; shared by finish() and showEnd().
let rivalReq = null;
function fetchRival() {
  if (state.rival) return Promise.resolve(state.rival);
  rivalReq ||= api({ action: "rival", start: puzzle.start, target: puzzle.target })
    .then(({ path }) => { state.rival = path; save(); return path; })
    .catch((e) => { rivalReq = null; throw e; });
  return rivalReq;
}

function rivalSection() {
  if (!state.rival) return { html: `<p class="muted">The AI is plotting its own bridge…</p>`, verdict: "" };
  const n = links(), ai = state.rival.length - 1;
  const verdict = state.status !== "won" ? "" : n < ai ? "You beat the AI." : n === ai ? "Tied with the AI." : `The AI did it in ${ai}. Rematch tomorrow.`;
  return { html: pathHtml(state.rival), verdict };
}

async function showEnd() {
  const dlg = $("dlgEnd");
  if (dlg.open) return;
  const won = state.status === "won";
  const n = links();
  // Give the AI a moment so the summary opens complete instead of redrawing.
  await Promise.race([fetchRival().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
  const r = rivalSection();
  $("endBody").innerHTML = `
    <h2>${won ? "Bridge complete!" : "Your bridge collapsed"}</h2>
    ${won ? `<div class="big">${n}<small>link${n === 1 ? "" : "s"}</small></div>` : `<p>The river claimed you. ${state.lives <= 0 ? "Out of planks." : "Out of links."}</p>`}
    <div class="cells">${state.events.map(cell).join("")}</div>
    ${pathHtml(state.chain.map((c) => c.word).concat(won ? [] : ["…", puzzle.target]))}
    <h3 class="label">The AI's bridge</h3>
    <div id="rivalBox">${r.html}</div>
    <div class="verdict" id="verdict">${r.verdict}</div>
    <button class="primary wide" id="btnShare">Share result</button>
    <div class="next">Next bridge in<b id="countdown">--:--:--</b></div>`;
  $("btnShare").onclick = share;
  tick();
  dlg.showModal();
  if (!state.rival) {
    try {
      await fetchRival();
      const s = rivalSection(); // patch only the AI part; nothing else re-animates
      $("rivalBox").innerHTML = s.html;
      $("verdict").textContent = s.verdict;
    } catch {
      $("rivalBox").innerHTML = `<p class="muted">The AI couldn't be reached. Try reopening results.</p>`;
    }
  }
}

async function share() {
  const text = shareText();
  if (DEMO) { $("btnShare").textContent = "Copied to clipboard ✓"; return; }
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); $("btnShare").textContent = "Copied to clipboard ✓"; }
  } catch { /* user cancelled */ }
}

function tick() {
  const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const s = Math.max(0, Math.floor((mid - now) / 1000));
  const txt = [s / 3600, (s % 3600) / 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
  $("panelNext").textContent = txt;
  if ($("countdown")) $("countdown").textContent = txt;
  if (s === 0) location.reload();
}
setInterval(tick, 1000);

/* ---------- stats ---------- */
function showStats() {
  const max = Math.max(1, ...Object.values(stats.dist));
  const rows = [];
  for (let i = 1; i <= MAX_LINKS; i++) {
    const v = stats.dist[i] || 0;
    if (!v && i > 7) continue;
    rows.push(`<div class="bar"><span style="width:18px">${i}</span><i class="${state.status === "won" && links() === i ? "me" : ""}" style="width:${8 + (v / max) * 80}%">${v}</i></div>`);
  }
  $("statsBody").innerHTML = `
    <h2>Statistics</h2>
    <div class="grid4">
      <div><b>${stats.played}</b><span>Played</span></div>
      <div><b>${stats.played ? Math.round((stats.wins / stats.played) * 100) : 0}</b><span>Win %</span></div>
      <div><b>${stats.streak}</b><span>Streak</span></div>
      <div><b>${stats.best}</b><span>Best</span></div>
    </div>
    <h3 style="font-size:15px;margin:0 0 8px">Links per bridge</h3>
    <div class="dist">${rows.join("")}</div>`;
  $("dlgStats").showModal();
}

/* ---------- wire up ---------- */
$("form").addEventListener("submit", (e) => { e.preventDefault(); tryLink($("word").value); });
$("btnCross").onclick = () => tryLink(puzzle.target);
$("btnHint").onclick = hint;
$("btnHelp").onclick = () => $("dlgHelp").showModal();
$("btnStats").onclick = showStats;
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });

render();
tick();
requestAnimationFrame(() => document.body.classList.remove("loading"));
if (DEMO) demo.run();
else if (!localStorage.getItem("span:seenHelp")) { localStorage.setItem("span:seenHelp", "1"); $("dlgHelp").showModal(); }
else if (state.status !== "playing") showEnd();
else $("word").focus();
