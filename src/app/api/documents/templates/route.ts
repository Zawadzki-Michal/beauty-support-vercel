import { NextRequest } from "next/server";
import { listTemplates, uploadTemplate } from "@/lib/documents";

export async function GET() {
  const { data, error } = await listTemplates();
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const name = form?.get("name");
  const file = form?.get("file");

  if (typeof name !== "string" || !name.trim() || !(file instanceof File)) {
    return Response.json({ error: "Brak nazwy dokumentu lub pliku." }, { status: 400 });
  }
  if (file.type !== "application/pdf") {
    return Response.json({ error: "Plik musi być w formacie PDF." }, { status: 400 });
  }

  try {
    const data = await uploadTemplate(name.trim(), file);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}
