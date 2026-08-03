import { NextRequest } from "next/server";
import { listClientPhotos, uploadClientPhoto, type PhotoKind } from "@/lib/clientPhotos";

type Params = { params: Promise<{ id: string }> };

const KINDS = new Set(["before", "after", "other"]);

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params;
  const { data, error } = await listClientPhotos(Number(id));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json(data);
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const kindRaw = form?.get("kind");
  const kind = (typeof kindRaw === "string" && KINDS.has(kindRaw) ? kindRaw : "other") as PhotoKind;
  const captionRaw = form?.get("caption");
  const caption = typeof captionRaw === "string" && captionRaw.trim() ? captionRaw.trim() : null;
  const appointmentIdRaw = form?.get("appointment_id");
  const appointmentId = typeof appointmentIdRaw === "string" && appointmentIdRaw ? Number(appointmentIdRaw) : null;

  if (!(file instanceof File)) {
    return Response.json({ error: "Brak pliku." }, { status: 400 });
  }

  try {
    const data = await uploadClientPhoto(Number(id), kind, file, caption, appointmentId);
    return Response.json(data, { status: 201 });
  } catch (e) {
    const err = e as Error & { status?: number };
    return Response.json({ error: err.message }, { status: err.status ?? 500 });
  }
}
