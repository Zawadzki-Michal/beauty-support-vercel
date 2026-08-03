import { getSupabase } from "@/lib/supabase";

const BUCKET = "client-photos";
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic"]);

export type PhotoKind = "before" | "after" | "other";

export type ClientPhoto = {
  id: number;
  client_id: number;
  appointment_id: number | null;
  kind: PhotoKind;
  caption: string | null;
  created_at: string;
};

type ClientPhotoRow = ClientPhoto & { storage_path: string; content_type: string };

function photoDict(row: ClientPhotoRow): ClientPhoto {
  return {
    id: row.id,
    client_id: row.client_id,
    appointment_id: row.appointment_id,
    kind: row.kind,
    caption: row.caption,
    created_at: row.created_at,
  };
}

function extensionFor(contentType: string): string {
  if (contentType === "image/png") return "png";
  if (contentType === "image/webp") return "webp";
  if (contentType === "image/heic") return "heic";
  return "jpg";
}

export async function listClientPhotos(clientId: number) {
  const { data, error } = await getSupabase()
    .from("client_photo")
    .select("*")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false });
  if (error) return { error };
  return { data: (data as ClientPhotoRow[]).map(photoDict) };
}

export async function uploadClientPhoto(
  clientId: number,
  kind: PhotoKind,
  file: File,
  caption: string | null,
  appointmentId: number | null
): Promise<ClientPhoto> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw Object.assign(new Error("Nieobsługiwany format zdjęcia (dozwolone: JPEG, PNG, WebP, HEIC)."), { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    throw Object.assign(new Error("Zdjęcie jest zbyt duże (limit 10 MB)."), { status: 400 });
  }

  const supabase = getSupabase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const storagePath = `clients/${clientId}/${crypto.randomUUID()}.${extensionFor(file.type)}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, bytes, { contentType: file.type });
  if (uploadError) throw Object.assign(new Error(uploadError.message), { status: 500 });

  const { data, error } = await supabase
    .from("client_photo")
    .insert({
      client_id: clientId,
      appointment_id: appointmentId,
      kind,
      storage_path: storagePath,
      content_type: file.type,
      caption,
    })
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return photoDict(data as ClientPhotoRow);
}

export async function getClientPhotoFile(
  clientId: number,
  photoId: number
): Promise<{ blob: Blob; contentType: string } | null> {
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from("client_photo")
    .select("*")
    .eq("id", photoId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (!row) return null;

  const { data: file, error } = await supabase.storage.from(BUCKET).download((row as ClientPhotoRow).storage_path);
  if (error || !file) return null;
  return { blob: file, contentType: (row as ClientPhotoRow).content_type };
}

export async function deleteClientPhoto(clientId: number, photoId: number) {
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from("client_photo")
    .select("storage_path")
    .eq("id", photoId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (row) await supabase.storage.from(BUCKET).remove([(row as { storage_path: string }).storage_path]);
  return supabase.from("client_photo").delete().eq("id", photoId).eq("client_id", clientId);
}
