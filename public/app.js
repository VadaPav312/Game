import { dayNumber, puzzleFor } from "./puzzles.js";

const LIVES = 3, MAX_LINKS = 10, PASS = 6;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const clean = (w) => w.toLowerCase().replace(/[^a-z' -]/g, "").replace(/\s+/g, " ").trim();
const tier = (s) => (s >= 9 ? "c9" : s >= 7 ? "c7" : s >= PASS ? "c6" : "cx");
const square = (e) => (e.t === "hint" ? "❔" : e.t === "snap" ? "⬛" : e.s >= 9 ? "🟧" : e.s >= 7 ? "🟨" : "⬜");
const cell = (e) => `<i class="cell ${e.t === "hint" ? "ch" : e.t === "snap" ? "cx" : tier(e.s)}"></i>`;

const today = dayNumber();
const puzzle = puzzleFor(today);
const KEY = `span:day:${today}`;
const STATS_KEY = "span:stats";

let state = JSON.parse(localStorage.getItem(KEY) || "null") || {
  chain: [{ word: puzzle.start }], // accepted words; each after the first has score + reason
  events: [], // in order: {t:'ok',s} | {t:'snap'} | {t:'hint'}
  lives: LIVES,
  hints: 0,
  status: "playing",
  rival: null,
};
let stats = JSON.parse(localStorage.getItem(STATS_KEY) || "null") || { played: 0, wins: 0, streak: 0, best: 0, lastWin: 0, dist: {} };
let busy = false;

const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const saveStats = () => localStorage.setItem(STATS_KEY, JSON.stringify(stats));
const last = () => state.chain[state.chain.length - 1].word;
const links = () => state.chain.length - 1 + state.hints;
const used = () => new Set(state.chain.map((c) => c.word));

async function api(body) {
  const r = await fetch("/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Network trouble, try again.");
  return j;
}

/* ---------- rendering ---------- */
function render() {
  $("puzzleLabel").textContent = `Bridge #${puzzle.n} · ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;
  $("lives").innerHTML = Array.from({ length: LIVES }, (_, i) => `<div class="plank ${i >= state.lives ? "lost" : ""}"></div>`).join("");
  const n = links();
  $("count").textContent = `${n} link${n === 1 ? "" : "s"} · max ${MAX_LINKS}`;

  const won = state.status === "won";
  let html = "";
  state.chain.forEach((c, i) => {
    if (i > 0) {
      html += `<div class="link"><span class="score ${tier(c.score)}">${c.score}/10</span><div class="rope ${tier(c.score)}"></div><div class="meta">${esc(c.reason)}</div></div>`;
    }
    const isStart = i === 0, isTarget = won && i === state.chain.length - 1;
    const cls = isStart ? "start" : isTarget ? "target reached" : "";
    html += `<div class="node ${cls}">${isStart ? '<span class="tag">START</span>' : isTarget ? '<span class="tag">TARGET</span>' : ""}${esc(c.word)}</div>`;
  });
  if (!won) html += `<div class="gap"></div><div class="node target pending"><span class="tag">TARGET</span>${esc(puzzle.target)}</div>`;
  $("board").innerHTML = html;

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
  } catch (e) {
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
  setTimeout(showEnd, result === "won" ? 1200 : 600);
}

/* ---------- end screen ---------- */
function shareText() {
  const head = state.status === "won" ? `${links()} links` : "no crossing";
  const ai = state.rival ? ` (AI: ${state.rival.length - 1})` : "";
  return `SPAN #${puzzle.n} · ${head}${ai}\n${puzzle.start.toUpperCase()} ${state.events.map(square).join("")} ${puzzle.target.toUpperCase()}\nstreak ${stats.streak}\n${location.origin}`;
}

const pathHtml = (words) =>
  `<div class="path">${words.map((w, i) => `<span class="chip ${i === 0 || i === words.length - 1 ? "end" : ""}">${esc(w)}</span>`).join('<span class="arrow">→</span>')}</div>`;

async function showEnd() {
  const won = state.status === "won";
  const n = links();
  const body = $("endBody");
  const draw = () => {
    let rivalHtml = `<p class="muted">The AI is plotting its own bridge…</p>`;
    let verdict = "";
    if (state.rival) {
      const ai = state.rival.length - 1;
      rivalHtml = pathHtml(state.rival);
      if (won) verdict = n < ai ? "You beat the AI." : n === ai ? "Tied with the AI." : `The AI did it in ${ai}. Rematch tomorrow.`;
    }
    body.innerHTML = `
      <h2>${won ? "Bridge complete!" : "Your bridge collapsed"}</h2>
      ${won ? `<div class="big">${n}<small>link${n === 1 ? "" : "s"}</small></div>` : `<p>The river claimed you. ${state.lives <= 0 ? "Out of planks." : "Out of links."}</p>`}
      <div class="cells">${state.events.map(cell).join("")}</div>
      ${pathHtml(state.chain.map((c) => c.word).concat(won ? [] : ["…", puzzle.target]))}
      <h3 class="label">The AI's bridge</h3>
      ${rivalHtml}
      <div class="verdict">${verdict}</div>
      <button class="primary wide" id="btnShare">Share result</button>
      <div class="next">Next bridge in<b id="countdown">--:--:--</b></div>`;
    $("btnShare").onclick = share;
    tick();
  };
  draw();
  if (!$("dlgEnd").open) $("dlgEnd").showModal();
  if (!state.rival) {
    try {
      const { path } = await api({ action: "rival", start: puzzle.start, target: puzzle.target });
      state.rival = path; save(); draw();
    } catch {
      body.querySelector(".muted") && (body.querySelector(".muted").textContent = "The AI couldn't be reached. Try reopening results.");
    }
  }
}

async function share() {
  const text = shareText();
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
if (!localStorage.getItem("span:seenHelp")) { localStorage.setItem("span:seenHelp", "1"); $("dlgHelp").showModal(); }
else if (state.status !== "playing") showEnd();
else $("word").focus();
