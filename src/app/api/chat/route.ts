// Runs one chat turn: system prompt + tool-calling model call + message
// persistence. Port of the original app's app/chat_service.py::run_turn
// (web channel only - no Telegram/cloud-fallback complexity here, see
// ROADMAP.md phase 5).

import { NextRequest } from "next/server";
import { chatWithTools, type ChatMessage } from "@/lib/ollamaClient";
import { TOOLS, makeExecutor } from "@/lib/chatTools";
import { systemPrompt } from "@/lib/chatPrompt";
import { appendMessage, createSession, getRecentMessages } from "@/lib/chatStore";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const text = (body.text ?? "").trim();
  if (!text) return Response.json({ error: "text is required" }, { status: 400 });

  let sessionId: number = body.session_id;
  if (!sessionId) {
    sessionId = (await createSession()).id;
  }

  const history = await getRecentMessages(sessionId);
  const messages: ChatMessage[] = [{ role: "system", content: await systemPrompt() }, ...history, { role: "user", content: text }];

  let reply: string;
  let completionTokens: number | null = null;
  try {
    const result = await chatWithTools(process.env.OLLAMA_MODEL || "qwen3.6:35b-a3b", messages, TOOLS, makeExecutor());
    reply = result.content.trim() || "Przepraszam, nie udało się uzyskać odpowiedzi — spróbuj inaczej sformułować pytanie.";
    completionTokens = result.completionTokens;
  } catch (e) {
    reply = "Przepraszam, lokalny model nie odpowiedział — sprawdź połączenie z Ollamą.";
    console.error("Ollama chat failed:", e);
  }

  await appendMessage(sessionId, "user", text);
  await appendMessage(sessionId, "assistant", reply, completionTokens);

  return Response.json({ session_id: sessionId, reply });
}
