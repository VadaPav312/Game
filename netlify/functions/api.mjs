import { handle } from "../../lib/judge.mjs";

export default async (req) => {
  if (req.method !== "POST") return new Response("POST only", { status: 405 });
  try {
    const { status, json } = await handle(await req.json());
    return Response.json(json, { status });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "The judge is napping. Try again." }, { status: 502 });
  }
};

export const config = { path: "/api" };
