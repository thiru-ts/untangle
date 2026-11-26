import { store } from "$lib/store";
import { json } from "@sveltejs/kit";
import { summarize } from "$lib/threads";

/**
 * POST /api/sessions
 * body: { id, name?, description? }
 * Creates a session or updates its name/description (omitted fields are kept).
 */
export async function POST({ request }) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "Body must be JSON" }, { status: 400 });
  }
  const { id, name, description } = body ?? {};
  if (typeof id !== "string" || !id) {
    return json({ ok: false, error: "id is required" }, { status: 400 });
  }

  const session = store.find((s) => s.id === id);
  if (session) {
    if (name != null) session.name = name;
    if (description != null) session.description = description;
  } else {
    store.push({ id, name: name ?? undefined, description: description ?? undefined, threads: {} });
  }

  return json(
    { ok: true, message: "Session named successfully" },
    { status: session ? 200 : 201 }
  );
}

/**
 * GET /api/sessions
 * Returns every session with its prompt ids and tag labels.
 */
export async function GET() {
  return json({ ok: true, sessions: store.map(summarize) });
}
