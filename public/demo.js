// SPAN demo mode: open /?demo, start screen recording, click once.
// Plays a scripted game with captions. Uses canned judge answers (no API calls, nothing saved).

export const PUZZLE = { start: "mountain", target: "lipstick" };

const JUDGE = {
  "mountain|dew": [10, "Famous soda brand: Mountain Dew."],
  "dew|dry": [3, "Dew is wet, dry is its opposite. That's two leaps."],
  "dew|rose": [8, "Dewdrops on rose petals, classic morning imagery."],
  "rose|red": [9, "Roses are red: poetry's most famous opener."],
  "red|lipstick": [9, "Red lipstick, the boldest classic shade."],
};
const RIVAL = ["mountain", "snow", "white", "teeth", "smile", "lipstick"];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function mockApi(body) {
  await sleep(body.action === "rival" ? 700 : 1300);
  if (body.action === "judge") {
    const [score, reason] = JUDGE[`${body.a}|${body.b}`] || [7, "A clear, direct link."];
    return { score, reason };
  }
  if (body.action === "rival") return { path: RIVAL };
  return { hint: "Think of a flower that loves the morning." };
}

/* ---------- overlay UI ---------- */
const css = `
.demo-layer { position: fixed; inset: 0; margin: 0; padding: 0; border: 0; width: 100vw; height: 100vh; max-width: none; max-height: none;
  background: #0b0a09; color: #f2efe9; display: none; place-items: center; text-align: center; transition: opacity .7s cubic-bezier(.22,1,.36,1); }
.demo-layer:popover-open { display: grid; }
.demo-layer.out { opacity: 0; }
.demo-title img { width: 200px; height: 200px; display: block; margin: 0 auto 8px; animation: dPop .8s cubic-bezier(.34,1.56,.64,1) both; }
.demo-title h1 { margin: 0; font: 900 clamp(64px, 11vw, 150px)/1 "Archivo", sans-serif; font-stretch: 125%; letter-spacing: .02em; animation: dRise .8s cubic-bezier(.22,1,.36,1) .15s both; }
.demo-title h1 span { color: #ff5b14; }
.demo-title p { margin: 18px 0 0; font: 500 clamp(13px, 1.4vw, 18px) "JetBrains Mono", monospace; letter-spacing: .2em; text-transform: uppercase; color: #8b8880; animation: dRise .8s cubic-bezier(.22,1,.36,1) .35s both; }
.demo-title .hint { margin-top: 46px; color: #ff8a52; animation: dRise .8s ease .6s both, dBlink 1.6s ease-in-out 1.4s infinite; }
.demo-title .url { margin-top: 34px; padding: 12px 22px; display: inline-block; border: 1px solid #ff5b14; color: #ff5b14; letter-spacing: .08em; }

.demo-cap { position: fixed; inset: auto 420px auto 0; top: 92px; margin: 0 auto; width: max-content; max-width: min(980px, 92vw); padding: 0; border: 0; background: none; overflow: visible;
  pointer-events: none; text-align: center; }
.demo-cap .box { padding: 16px 26px; background: rgba(11,10,9,.86); backdrop-filter: blur(10px); border: 1px solid #363636; border-left: 3px solid #ff5b14; border-radius: 6px;
  animation: dCap .55s cubic-bezier(.22,1,.36,1) both; }
.demo-cap.leave .box { animation: dCapOut .35s ease both; }
.demo-cap b { display: block; font: 800 clamp(20px, 2.2vw, 30px)/1.2 "Archivo", sans-serif; font-stretch: 110%; color: #f2efe9; }
.demo-cap small { display: block; margin-top: 8px; font: 500 13px "JetBrains Mono", monospace; letter-spacing: .12em; text-transform: uppercase; color: #ff8a52; }
body:has(dialog[open]) .demo-cap { inset: auto 0 auto 0; top: 40px; }
@media (max-width: 860px) { .demo-cap { inset: auto 0 auto 0; top: 76px; } }
.pressed { transform: scale(.94) !important; filter: brightness(1.15); }

@keyframes dPop { from { opacity: 0; transform: scale(.6) rotate(-8deg); } to { opacity: 1; transform: none; } }
@keyframes dRise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
@keyframes dBlink { 50% { opacity: .35; } }
@keyframes dCap { from { opacity: 0; transform: translateY(-14px) scale(.97); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
@keyframes dCapOut { to { opacity: 0; transform: translateY(-8px); } }
`;

function layer(html) {
  const el = document.createElement("div");
  el.className = "demo-layer";
  el.popover = "manual";
  el.innerHTML = `<div class="demo-title">${html}</div>`;
  document.body.appendChild(el);
  return el;
}

let capEl = null;
async function caption(main, sub = "") {
  if (capEl) { capEl.classList.add("leave"); await sleep(300); capEl.remove(); }
  capEl = document.createElement("div");
  capEl.className = "demo-cap";
  capEl.popover = "manual";
  capEl.innerHTML = `<div class="box"><b>${main}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
  document.body.appendChild(capEl);
  capEl.showPopover(); // top layer: sits above dialogs too
}

const $ = (id) => document.getElementById(id);

async function type(text) {
  const input = $("word");
  input.focus();
  input.value = "";
  for (const ch of text) {
    input.value += ch;
    await sleep(110 + Math.random() * 90);
  }
  await sleep(350);
}

async function press(id) {
  const b = $(id);
  b.classList.add("pressed");
  await sleep(140);
  b.classList.remove("pressed");
  b.click();
}

async function link(word, wait = 2700) {
  await type(word);
  await press("btnLink");
  await sleep(wait);
}

const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

export async function run() {
  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  // 1. Click-to-start screen, so you can start recording first
  const start = layer(`<img src="logo-mark.svg" alt=""><h1>SPAN<span>.</span></h1><p>The daily word bridge</p><p class="hint">Press space to start</p>`);
  start.showPopover();
  await new Promise((r) => {
    const go = (e) => {
      if (e.type === "keydown" && e.code !== "Space" && e.key !== "Enter") return;
      e.preventDefault();
      document.removeEventListener("keydown", go);
      start.removeEventListener("click", go);
      r();
    };
    document.addEventListener("keydown", go);
    start.addEventListener("click", go);
  });
  start.classList.add("out");
  await sleep(700);
  start.hidePopover();
  await sleep(500);

  // 2. The game
  await caption("Every day: two words with nothing in common.", "Today: Mountain → Lipstick");
  await sleep(3400);

  await caption("Build a bridge between them, one linked word at a time.");
  await sleep(1200);
  await link("dew");

  await caption("An AI judge scores every link from 0 to 10.", "Powered by Groq");
  await sleep(3000);

  await caption("Weak links snap, and cost you one of 3 lives.");
  await sleep(900);
  await link("dry", 3400);

  await caption("So think sideways.");
  await sleep(700);
  await link("rose");
  await link("red", 2400);

  await caption("When you're one step away, cross to the target.");
  await sleep(1400);
  await press("btnCross");
  await sleep(1600);
  if (capEl) { capEl.classList.add("leave"); await sleep(300); capEl.remove(); capEl = null; } // clear the stage for the win
  await sleep(2600); // win animation + results opening

  await caption("Fewer links wins. Then compare with the AI.", "You: 4 links · AI: 5");
  await sleep(4200);

  await caption("Share it. Keep your streak.", "New bridge every midnight");
  await sleep(1200);
  await press("btnShare");
  await sleep(3000);

  // 3. End card
  if (capEl) { capEl.classList.add("leave"); await sleep(300); capEl.remove(); capEl = null; }
  const end = layer(`<img src="logo-mark.svg" alt=""><h1>SPAN<span>.</span></h1><p>Build today's bridge</p>${isLocal ? "" : `<p class="url">${location.host}</p>`}`);
  end.style.opacity = "0";
  end.showPopover();
  requestAnimationFrame(() => (end.style.opacity = "1"));
}
