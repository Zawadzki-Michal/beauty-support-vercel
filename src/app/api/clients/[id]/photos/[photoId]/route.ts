import { NextRequest } from "next/server";
import { deleteClientPhoto } from "@/lib/clientPhotos";

type Params = { params: Promise<{ id: string; photoId: string }> };

export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id, photoId } = await params;
  const { error } = await deleteClientPhoto(Number(id), Number(photoId));
  if (error) return Response.json({ error: error.message }, { status: 500 });
  return Response.json({ ok: true });
}
