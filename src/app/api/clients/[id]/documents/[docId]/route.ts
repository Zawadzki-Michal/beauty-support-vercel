import { NextRequest } from "next/server";
import { deleteClientDocument } from "@/lib/documents";

type Params = { params: Promise<{ id: string; docId: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id, docId } = await params;
  const { error } = await deleteClientDocument(Number(id), Number(docId));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
