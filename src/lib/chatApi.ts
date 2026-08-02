export type ChatMessageEntry = { id: number; role: "user" | "assistant"; content: string; created_at: string };
export type ChatSessionSummary = { id: number; title: string | null; updated_at: string };

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const chatApi = {
  sessions() {
    return fetch("/api/chat/sessions").then((r) => json<ChatSessionSummary[]>(r));
  },
  createSession() {
    return fetch("/api/chat/sessions", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).then(
      (r) => json<{ id: number }>(r)
    );
  },
  messages(sessionId: number) {
    return fetch(`/api/chat/sessions/${sessionId}/messages`).then((r) => json<ChatMessageEntry[]>(r));
  },
  send(text: string, sessionId?: number) {
    return fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text, session_id: sessionId }),
    }).then((r) => json<{ session_id: number; reply: string }>(r));
  },
};
