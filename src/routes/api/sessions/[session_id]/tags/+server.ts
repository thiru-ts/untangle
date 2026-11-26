import { store } from "$lib/store";
import { json } from "@sveltejs/kit";
import { labels } from "$lib/threads";

export async function GET({ params }) {
  const sessionID = params.session_id;

  const session = store.find((s) => s.id === sessionID);
  if (!session) {
    return json({ ok: false, error: `Session with id ${sessionID} not found` }, { status: 404 });
  }

  return json({
    ok: true,
    id: session.id,
    name: session.name,
    tags: Object.values(labels(session))
  });
}
