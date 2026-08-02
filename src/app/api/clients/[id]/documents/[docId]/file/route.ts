import { NextRequest } from "next/server";
import { getClientDocumentFile } from "@/lib/documents";
import { contentDisposition } from "@/lib/pdfUtils";

type Params = { params: Promise<{ id: string; docId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id, docId } = await params;
  const file = await getClientDocumentFile(Number(id), Number(docId));
  if (!file) return Response.json({ error: "Nie znaleziono dokumentu." }, { status: 404 });

  return new Response(file.blob, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": contentDisposition(`${file.name}.pdf`),
    },
  });
}
