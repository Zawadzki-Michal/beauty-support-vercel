import { NextRequest } from "next/server";
import { createSession, listSessions } from "@/lib/chatStore";

export async function GET() {
  return Response.json(await listSessions());
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const session = await createSession("web", body.title ?? null);
  return Response.json(session, { status: 201 });
}
