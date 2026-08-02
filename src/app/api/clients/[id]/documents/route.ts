import { NextRequest } from "next/server";
import { listClientDocuments, signClientDocument } from "@/lib/documents";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { data, error } = await listClientDocuments(Number(id));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const templateId = body.template_id;
  const signatureImage = body.signature_image;

  if (!templateId || !signatureImage) {
    return Response.json({ error: "template_id i signature_image są wymagane" }, { status: 400 });
  }

  try {
    const data = await signClientDocument(Number(id), Number(templateId), signatureImage);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}
