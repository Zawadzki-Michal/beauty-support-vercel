export type PhotoKind = "before" | "after" | "other";

export type ClientPhoto = {
  id: number;
  client_id: number;
  appointment_id: number | null;
  kind: PhotoKind;
  caption: string | null;
  created_at: string;
};

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const clientPhotosApi = {
  list(clientId: number) {
    return fetch(`/api/clients/${clientId}/photos`).then((r) => json<ClientPhoto[]>(r));
  },
  upload(clientId: number, kind: PhotoKind, file: File, caption?: string) {
    const form = new FormData();
    form.append("kind", kind);
    form.append("file", file);
    if (caption) form.append("caption", caption);
    return fetch(`/api/clients/${clientId}/photos`, { method: "POST", body: form }).then((r) => json<ClientPhoto>(r));
  },
  remove(clientId: number, photoId: number) {
    return fetch(`/api/clients/${clientId}/photos/${photoId}`, { method: "DELETE" }).then((r) =>
      json<{ ok: boolean }>(r)
    );
  },
  fileUrl(clientId: number, photoId: number) {
    return `/api/clients/${clientId}/photos/${photoId}/file`;
  },
};
