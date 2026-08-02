import { NextRequest } from "next/server";
import { deleteTransaction } from "@/lib/transactions";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { error } = await deleteTransaction(id);
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
