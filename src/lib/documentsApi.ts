export type DocumentTemplate = {
  id: number;
  name: string;
  uploaded_at: string;
};

export type ClientDocument = {
  id: number;
  client_id: number;
  document_type: string;
  signed_at: string;
};

async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

export const documentsApi = {
  listTemplates() {
    return fetch("/api/documents/templates").then((r) => json<DocumentTemplate[]>(r));
  },
  uploadTemplate(name: string, file: File) {
    const form = new FormData();
    form.append("name", name);
    form.append("file", file);
    return fetch("/api/documents/templates", { method: "POST", body: form }).then((r) =>
      json<DocumentTemplate>(r)
    );
  },
  removeTemplate(id: number) {
    return fetch(`/api/documents/templates/${id}`, { method: "DELETE" }).then((r) => json<{ ok: boolean }>(r));
  },
  templateFileUrl(id: number) {
    return `/api/documents/templates/${id}/file`;
  },
  listClientDocuments(clientId: number) {
    return fetch(`/api/clients/${clientId}/documents`).then((r) => json<ClientDocument[]>(r));
  },
  signClientDocument(clientId: number, templateId: number, signatureImage: string) {
    return fetch(`/api/clients/${clientId}/documents`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template_id: templateId, signature_image: signatureImage }),
    }).then((r) => json<ClientDocument>(r));
  },
  removeClientDocument(clientId: number, documentId: number) {
    return fetch(`/api/clients/${clientId}/documents/${documentId}`, { method: "DELETE" }).then((r) =>
      json<{ ok: boolean }>(r)
    );
  },
  clientDocumentFileUrl(clientId: number, documentId: number) {
    return `/api/clients/${clientId}/documents/${documentId}/file`;
  },
};
