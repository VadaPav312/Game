// Vercel Function, served at /api
import { handle } from "../lib/judge.mjs";

export async function POST(req) {
  try {
    const { status, json } = await handle(await req.json());
    return Response.json(json, { status });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The judge is napping. Try again." }, { status: 502 });
  }
}
