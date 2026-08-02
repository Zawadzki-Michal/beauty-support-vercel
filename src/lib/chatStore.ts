// Durable chat history backed by Supabase (chat_session/chat_message) -
// port of the original app's app/chat_store.py.

import { getSupabase } from "@/lib/supabase";
import type { ChatMessage as OllamaMessage } from "@/lib/ollamaClient";

const MAX_TURNS = 10;

export async function getRecentMessages(sessionId: number): Promise<OllamaMessage[]> {
  const { data } = await getSupabase()
    .from("chat_message")
    .select("role, content")
    .eq("session_id", sessionId)
    .order("id", { ascending: false })
    .limit(MAX_TURNS * 2);
  return (data ?? []).reverse() as OllamaMessage[];
}

export async function appendMessage(
  sessionId: number,
  role: "user" | "assistant",
  content: string,
  tokens?: number | null
): Promise<void> {
  const supabase = getSupabase();
  const now = new Date().toISOString();
  await supabase.from("chat_message").insert({ session_id: sessionId, role, content, tokens: tokens ?? null, created_at: now });
  await supabase.from("chat_session").update({ updated_at: now }).eq("id", sessionId);
}

export async function createSession(channel: string = "web", title: string | null = null): Promise<{ id: number }> {
  const now = new Date().toISOString();
  const { data, error } = await getSupabase()
    .from("chat_session")
    .insert({ channel, title, created_at: now, updated_at: now, archived: false })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function listSessions(channel: string = "web") {
  const { data, error } = await getSupabase()
    .from("chat_session")
    .select("id, title, updated_at")
    .eq("channel", channel)
    .eq("archived", false)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export async function listAllMessages(sessionId: number) {
  const { data, error } = await getSupabase()
    .from("chat_message")
    .select("id, role, content, created_at")
    .eq("session_id", sessionId)
    .order("id", { ascending: true });
  if (error) throw new Error(error.message);
  return data;
}
