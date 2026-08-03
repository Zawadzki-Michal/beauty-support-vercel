import { NextRequest } from "next/server";
import { getClientPhotoFile } from "@/lib/clientPhotos";

type Params = { params: Promise<{ id: string; photoId: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { id, photoId } = await params;
  const file = await getClientPhotoFile(Number(id), Number(photoId));
  if (!file) return Response.json({ error: "Nie znaleziono zdjęcia." }, { status: 404 });

  return new Response(file.blob, {
    headers: { "content-type": file.contentType },
  });
}
