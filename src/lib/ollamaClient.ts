// Ollama tool-calling client - port of the original app's app/ollama_client.py
// (chat_with_tools). Ollama runs on the home PC; this app (on Vercel) reaches
// it through a secured tunnel - see ROADMAP.md phase 5 and OLLAMA_BASE_URL /
// OLLAMA_TUNNEL_TOKEN.

export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
};

export type Tool = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

type ChatResult = { content: string; promptTokens: number; completionTokens: number };

function configured(): boolean {
  return !!process.env.OLLAMA_BASE_URL;
}

function authHeaders(): Record<string, string> {
  return process.env.OLLAMA_TUNNEL_TOKEN
    ? { authorization: `Basic ${Buffer.from(process.env.OLLAMA_TUNNEL_TOKEN).toString("base64")}` }
    : {};
}

const MAX_ITERS = 6;

export async function chatWithTools(
  model: string,
  messages: ChatMessage[],
  tools: Tool[],
  executor: (name: string, args: Record<string, unknown>) => Promise<string>
): Promise<ChatResult> {
  if (!configured()) {
    return { content: "Czat AI nie jest jeszcze skonfigurowany (brak połączenia z Ollamą).", promptTokens: 0, completionTokens: 0 };
  }

  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;

  for (let i = 0; i < MAX_ITERS; i++) {
    const res = await fetch(`${process.env.OLLAMA_BASE_URL}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeaders() },
      body: JSON.stringify({ model, messages, tools, stream: false }),
      signal: AbortSignal.timeout(180000),
    });
    if (!res.ok) throw new Error(`Ollama chat failed: ${res.status} ${await res.text()}`);
    const data = await res.json();
    totalPromptTokens += data.prompt_eval_count ?? 0;
    totalCompletionTokens += data.eval_count ?? 0;

    const message = data.message as ChatMessage;
    messages.push(message);

    const toolCalls = message.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      return { content: message.content ?? "", promptTokens: totalPromptTokens, completionTokens: totalCompletionTokens };
    }

    for (const call of toolCalls) {
      const result = await executor(call.function.name, call.function.arguments ?? {});
      messages.push({ role: "tool", content: result });
    }
  }

  return {
    content: "Przepraszam, to zajęło zbyt wiele kroków — spróbuj inaczej sformułować pytanie.",
    promptTokens: totalPromptTokens,
    completionTokens: totalCompletionTokens,
  };
}
