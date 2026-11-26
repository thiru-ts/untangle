import { store } from "$lib/store";
import { json } from "@sveltejs/kit";
import type { ChatThread, Session } from "$lib/types";
import { latestThread, nextKey, toChatMessage, toErrors, toMessages } from "$lib/threads";

async function readBody(request: Request): Promise<Record<string, any> | null> {
  try {
    const body = await request.json();
    return body && typeof body === "object" && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

const bad = (error: string, status = 400) => json({ ok: false, error, message: error }, { status });

/**
 * POST /api/threads
 * body: { sessionID, promptID, tag?, messages, args?, schema? }
 * Starts a thread for a prompt. A prompt that runs again in the same session
 * (loops) gets its own thread (promptID#2, #3, ...) so runs never overwrite each other.
 */
export async function POST({ request }) {
  const body = await readBody(request);
  if (!body) return bad("Body must be a JSON object");

  const { sessionID, promptID, tag, messages, schema } = body;
  const args = body.args ?? body.formatKeys;

  if (typeof sessionID !== "string" || !sessionID) return bad("sessionID is required");
  if (typeof promptID !== "string" || !promptID) return bad("promptID is required");

  let session: Session | undefined = store.find((s) => s.id === sessionID);
  if (!session) {
    session = { id: sessionID, threads: {} };
    store.push(session);
  }

  const { key, run } = nextKey(session, promptID);
  const thread: ChatThread = {
    promptID: key,
    baseID: promptID,
    run,
    tag: typeof tag === "string" && tag ? tag : undefined,
    messages: toMessages(messages),
    messagesAt: new Date(),
    args,
    schema: schema ?? undefined
  };
  session.threads[key] = thread;

  return json({ ok: true, message: `Messages added for ${tag || promptID}`, promptID: key }, { status: 201 });
}

/**
 * GET /api/threads?sessionID=&promptID=
 * Returns sessions, optionally filtered by session and/or prompt.
 */
export async function GET({ url }) {
  const sessionID = url.searchParams.get("sessionID");
  const promptID = url.searchParams.get("promptID");

  const sessions = store
    .filter((s) => !sessionID || s.id === sessionID)
    .map((s) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      threads: promptID ? (s.threads[promptID] ? { [promptID]: s.threads[promptID] } : {}) : s.threads
    }));

  return json({ ok: true, sessions });
}

/**
 * PATCH /api/threads
 * body: { sessionID, promptID, response } or { sessionID, promptID, response, errors, validator }
 * Attaches the response (or a rejected attempt) to the latest thread of that prompt only.
 */
export async function PATCH({ request }) {
  const body = await readBody(request);
  if (!body) return bad("Body must be a JSON object");

  const { sessionID, promptID, response, errors, validator } = body;

  const session = store.find((s) => s.id === sessionID);
  if (!session) return bad(`Session ${sessionID} not found`, 404);

  const thread = typeof promptID === "string" ? latestThread(session, promptID) : undefined;
  if (!thread) return bad(`Prompt ${promptID} not found in session ${sessionID}`, 404);

  if (errors !== undefined) {
    thread.validatorErrors ??= [];
    thread.validatorErrors.push({
      validator: typeof validator === "string" && validator ? validator : "unknown",
      response: toChatMessage(response),
      errors: toErrors(errors) as string[],
      createdAt: new Date()
    });
    return json({ ok: true, message: "Validation Error added" });
  }

  thread.response = toChatMessage(response);
  thread.responseAt = new Date();
  return json({ ok: true, message: "Response added" });
}
