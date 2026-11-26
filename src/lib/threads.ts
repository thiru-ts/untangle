import type { ChatMessage, ChatThread, Session } from "$lib/types";

function unprivate(block: unknown): unknown {
  if (!block || typeof block !== "object" || Array.isArray(block)) return block;
  const entries = Object.entries(block as Record<string, unknown>);
  if (entries.length === 0 || !entries.every(([k]) => k.startsWith("_"))) return block;
  return Object.fromEntries(entries.map(([k, v]) => [k.replace(/^_+/, ""), v]));
}

export function toBlocks(raw: unknown): ChatMessage["message"] {
  if (raw === undefined || raw === null) return [];
  const list = Array.isArray(raw) ? raw : [raw];
  return list.map(unprivate) as ChatMessage["message"];
}

export function toChatMessage(input: unknown): ChatMessage {
  if (!input || typeof input !== "object") {
    return { role: "assistant", message: toBlocks(input) };
  }
  const r = input as { role?: ChatMessage["role"]; message?: unknown; content?: unknown };
  return { role: r.role ?? "assistant", message: toBlocks(r.message ?? r.content) };
}

export function toMessages(input: unknown): ChatMessage[] {
  return Array.isArray(input) ? input.map(toChatMessage) : [];
}

export function toErrors(input: unknown): unknown[] {
  if (input === undefined || input === null) return [];
  return Array.isArray(input) ? input : [input];
}

export function baseID(thread: ChatThread): string {
  return thread.baseID ?? thread.promptID;
}

export function latestThread(session: Session, promptID: string): ChatThread | undefined {
  if (session.threads[promptID] === undefined) return undefined;
  let latest = session.threads[promptID];
  for (let n = 2; session.threads[`${promptID}#${n}`] !== undefined; n++) {
    latest = session.threads[`${promptID}#${n}`];
  }
  return latest;
}

export function nextKey(session: Session, promptID: string): { key: string; run: number } {
  let run = 1;
  while (session.threads[run === 1 ? promptID : `${promptID}#${run}`] !== undefined) run++;
  return { key: run === 1 ? promptID : `${promptID}#${run}`, run };
}

const UNTAGGED = /^(?:None|null|undefined)((?:#\d+)*)$/;

export function label(thread: ChatThread): string {
  const raw = thread.tag?.trim();
  const untagged = raw ? UNTAGGED.exec(raw) : null;
  const name = !raw ? baseID(thread) : untagged ? `${baseID(thread)}${untagged[1]}` : raw;
  return thread.run && thread.run > 1 ? `${name} (${thread.run})` : name;
}

export function labels(s: Session): Record<string, string> {
  const threads = Object.values(s.threads);
  const counts = new Map<string, number>();
  for (const t of threads) counts.set(label(t), (counts.get(label(t)) ?? 0) + 1);
  return Object.fromEntries(
    threads.map((t) => {
      const l = label(t);
      return [t.promptID, (counts.get(l) ?? 0) > 1 ? `${l} · ${baseID(t).slice(0, 6)}` : l];
    })
  );
}

export function summarize(s: Session) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    promptIDs: Object.values(s.threads).map((t) => t.promptID),
    tags: labels(s)
  };
}
