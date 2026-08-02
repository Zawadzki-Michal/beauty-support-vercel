import { NextRequest } from "next/server";
import { getTemplateFile } from "@/lib/documents";
import { contentDisposition } from "@/lib/pdfUtils";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const file = await getTemplateFile(Number(id));
  if (!file) return Response.json({ error: "Nie znaleziono dokumentu." }, { status: 404 });

  return new Response(file.blob, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": contentDisposition(`${file.name}.pdf`),
    },
  });
}
