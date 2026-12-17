# SPAN 🌉 — the daily word bridge

**Every day: two words that have nothing to do with each other. Build a bridge between them, one linked word at a time. An AI judge decides whether each plank holds.**

`MOUNTAIN → snow → white → lips → LIPSTICK`

## How to play
1. You start on today's **start** word. Type a word clearly linked to it (a phrase, category, part/whole, cause/effect, pop-culture link…).
2. An AI judge (Groq, gpt-oss-120b) scores the link **0–10** and gives a short, witty reason.
   - **6+** → the plank holds and your word joins the bridge.
   - **under 6** → the plank snaps 💥 and you lose one of **3 lives**.
3. When your latest word connects to the **target**, hit **Cross ➜**.
4. Use as **few links** as you can (max 10). Hints cost +1 link.
5. Afterwards, see **how the AI would have crossed**, and whether you beat it.

Share your result as an emoji bridge (🟩 9–10 · 🟦 7–8 · 🟨 6 · 🟥 snapped · 💡 hint). Your streak and stats are saved in your browser. A new bridge unlocks at local midnight.

## Why it's fresh
- No fixed answer list. *Any* creative path works, because an LLM judges how strong each association is. That makes it a puzzle about lateral thinking, not about guessing a hidden word.
- Every day is a new start/target pair, picked deterministically by date, so everyone plays the same bridge.
- "Beat the AI" gives you a par to compare against each day.

## Run locally
```bash
cp .env.example .env      # add your GROQ_API_KEY (free at console.groq.com)
npm run dev               # http://localhost:8888
# or, with no key, a fake judge for UI testing:
npm run mock
```
Needs Node 18+. No dependencies.

## Deploy
**Vercel:** import the repo at vercel.com/new, leave the framework preset as **Other**, and add `GROQ_API_KEY` under Environment Variables. `api/index.mjs` serves `/api`, and `vercel.json` serves the `public/` folder.

**Netlify:** import the repo, and the settings come from `netlify.toml`. Add `GROQ_API_KEY` under Site settings → Environment variables.

The Groq key stays on the server (`lib/judge.mjs`) and never reaches the browser.

## Tech
- Vanilla HTML/CSS/JS frontend (`public/`), with no build step.
- One serverless `/api` endpoint (`lib/judge.mjs`, wrapped for Vercel and Netlify) with three AI actions: `judge` (temperature 0 and cached, so the same link gets the same score), `rival` (the AI's shortest path) and `hint`.
- Groq JSON mode for structured output. User input is sanitized to letters only before it reaches the prompt.
