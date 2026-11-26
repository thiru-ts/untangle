import { store } from "$lib/store.js";
import { json } from "@sveltejs/kit";
import { labels } from "$lib/threads";

export async function GET({ url }) {
  const sessionID = url.searchParams.get("sessionID");
  if (!sessionID) {
    return json({ ok: false, error: "sessionID is required" }, { status: 400 });
  }

  const session = store.find((s) => s.id === sessionID);
  if (!session) {
    return json({ ok: false, error: "session not found" }, { status: 404 });
  }

  return json({ ok: true, tags: Object.values(labels(session)) });
}
