"use client";

import { useEffect, useRef, useState } from "react";
import { chatApi, type ChatMessageEntry } from "@/lib/chatApi";

function Bubble({ role, content }: { role: "user" | "assistant"; content: string }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] whitespace-pre-wrap rounded-sm px-4 py-2.5 text-sm ${
          mine ? "bg-gold-500 text-white" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-200"
        }`}
      >
        {content}
      </div>
    </div>
  );
}

export default function ChatView() {
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessageEntry[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatApi
      .sessions()
      .then((sessions) => {
        if (sessions[0]) {
          setSessionId(sessions[0].id);
          chatApi.messages(sessions[0].id).then(setMessages).catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    setError(null);
    setText("");

    const optimistic: ChatMessageEntry = {
      id: -Date.now(),
      role: "user",
      content: trimmed,
      created_at: new Date().toISOString(),
    };
    setMessages((m) => [...m, optimistic]);

    try {
      const result = await chatApi.send(trimmed, sessionId ?? undefined);
      setSessionId(result.session_id);
      setMessages((m) => [...m, { id: -Date.now() - 1, role: "assistant", content: result.reply, created_at: new Date().toISOString() }]);
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-6">
        {messages.length === 0 && (
          <p className="p-8 text-center text-sm text-stone-400">
            Napisz np. &quot;dodaj klientkę Anna Nowak, tel. 500 000 000&quot; albo &quot;jakie mam wizyty jutro?&quot;
          </p>
        )}
        {messages.map((m) => (
          <Bubble key={m.id} role={m.role} content={m.content} />
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-sm bg-stone-100 px-4 py-2.5 text-sm text-stone-400 dark:bg-stone-800">…</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="px-4 text-sm text-red-500 sm:px-6">{error}</p>}

      <div className="flex gap-2 border-t border-gold-100 p-3 dark:border-stone-800 sm:p-4">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          placeholder="Napisz do asystentki…"
          className="flex-1 rounded-sm border border-gold-200 px-3 py-2.5 text-base focus:outline-none focus:ring-2 focus:ring-gold-300 dark:border-stone-700 dark:bg-stone-900 sm:text-sm"
        />
        <button
          onClick={send}
          disabled={sending || !text.trim()}
          className="rounded-sm bg-gold-500 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-40"
        >
          Wyślij
        </button>
      </div>
    </div>
  );
}
