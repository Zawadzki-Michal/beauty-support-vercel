import { getSupabase } from "@/lib/supabase";
import { appendSignaturePage, decodeSignaturePng, loadPdfOrThrowFriendly } from "@/lib/pdfUtils";

const BUCKET = "documents";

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

type TemplateRow = DocumentTemplate & { storage_path: string };
type ClientDocumentRow = ClientDocument & { storage_path: string; signature_storage_path: string };

function templateDict(row: TemplateRow): DocumentTemplate {
  return { id: row.id, name: row.name, uploaded_at: row.uploaded_at };
}

function clientDocumentDict(row: ClientDocumentRow): ClientDocument {
  return { id: row.id, client_id: row.client_id, document_type: row.document_type, signed_at: row.signed_at };
}

function formatWarsawDateTime(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, p) => {
      acc[p.type] = p.value;
      return acc;
    }, {});
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

export async function listTemplates() {
  const { data, error } = await getSupabase().from("document_template").select("*").order("name");
  if (error) return { error };
  return { data: (data as TemplateRow[]).map(templateDict) };
}

export async function uploadTemplate(name: string, file: File): Promise<DocumentTemplate> {
  const supabase = getSupabase();
  const bytes = new Uint8Array(await file.arrayBuffer());
  await loadPdfOrThrowFriendly(bytes);
  const storagePath = `templates/${crypto.randomUUID()}.pdf`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, bytes, { contentType: "application/pdf" });
  if (uploadError) throw Object.assign(new Error(uploadError.message), { status: 500 });

  const { data, error } = await supabase
    .from("document_template")
    .insert({ name, storage_path: storagePath })
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return templateDict(data as TemplateRow);
}

export async function getTemplateFile(id: number): Promise<{ blob: Blob; name: string } | null> {
  const supabase = getSupabase();
  const { data: row } = await supabase.from("document_template").select("*").eq("id", id).maybeSingle();
  if (!row) return null;

  const { data: file, error } = await supabase.storage.from(BUCKET).download((row as TemplateRow).storage_path);
  if (error || !file) return null;
  return { blob: file, name: (row as TemplateRow).name };
}

export async function deleteTemplate(id: number) {
  const supabase = getSupabase();
  const { data: row } = await supabase.from("document_template").select("storage_path").eq("id", id).maybeSingle();
  if (row) await supabase.storage.from(BUCKET).remove([(row as { storage_path: string }).storage_path]);
  return supabase.from("document_template").delete().eq("id", id);
}

export async function listClientDocuments(clientId: number) {
  const { data, error } = await getSupabase()
    .from("client_document")
    .select("*")
    .eq("client_id", clientId)
    .order("signed_at", { ascending: false });
  if (error) return { error };
  return { data: (data as ClientDocumentRow[]).map(clientDocumentDict) };
}

export async function signClientDocument(
  clientId: number,
  templateId: number,
  signatureImageB64: string
): Promise<ClientDocument> {
  const supabase = getSupabase();

  const { data: client } = await supabase.from("client").select("id, name").eq("id", clientId).maybeSingle();
  if (!client) throw Object.assign(new Error("Nie znaleziono klientki."), { status: 404 });

  const { data: template } = await supabase
    .from("document_template")
    .select("*")
    .eq("id", templateId)
    .maybeSingle();
  if (!template) throw Object.assign(new Error("Nie znaleziono dokumentu."), { status: 404 });

  const { data: templateFile, error: downloadError } = await supabase.storage
    .from(BUCKET)
    .download((template as TemplateRow).storage_path);
  if (downloadError || !templateFile) {
    throw Object.assign(new Error("Nie udało się pobrać wzoru dokumentu."), { status: 500 });
  }

  const signedAt = new Date();
  const signaturePng = decodeSignaturePng(signatureImageB64);
  const templateBytes = new Uint8Array(await templateFile.arrayBuffer());
  const mergedPdf = await appendSignaturePage(templateBytes, signaturePng, {
    clientName: client.name,
    documentName: (template as TemplateRow).name,
    signedAtLabel: formatWarsawDateTime(signedAt),
  });

  const docPath = `clients/${clientId}/${crypto.randomUUID()}.pdf`;
  const signaturePath = `clients/${clientId}/${crypto.randomUUID()}-signature.png`;

  const [{ error: docUploadError }, { error: sigUploadError }] = await Promise.all([
    supabase.storage.from(BUCKET).upload(docPath, mergedPdf, { contentType: "application/pdf" }),
    supabase.storage.from(BUCKET).upload(signaturePath, signaturePng, { contentType: "image/png" }),
  ]);
  if (docUploadError) throw Object.assign(new Error(docUploadError.message), { status: 500 });
  if (sigUploadError) throw Object.assign(new Error(sigUploadError.message), { status: 500 });

  const { data, error } = await supabase
    .from("client_document")
    .insert({
      client_id: clientId,
      document_type: (template as TemplateRow).name,
      storage_path: docPath,
      signature_storage_path: signaturePath,
      signed_at: signedAt.toISOString(),
    })
    .select()
    .single();
  if (error) throw Object.assign(new Error(error.message), { status: 500 });
  return clientDocumentDict(data as ClientDocumentRow);
}

export async function getClientDocumentFile(
  clientId: number,
  documentId: number
): Promise<{ blob: Blob; name: string } | null> {
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from("client_document")
    .select("*")
    .eq("id", documentId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (!row) return null;

  const { data: file, error } = await supabase.storage.from(BUCKET).download((row as ClientDocumentRow).storage_path);
  if (error || !file) return null;
  return { blob: file, name: (row as ClientDocumentRow).document_type };
}

export async function deleteClientDocument(clientId: number, documentId: number) {
  const supabase = getSupabase();
  const { data: row } = await supabase
    .from("client_document")
    .select("storage_path, signature_storage_path")
    .eq("id", documentId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (row) {
    const r = row as { storage_path: string; signature_storage_path: string };
    await supabase.storage.from(BUCKET).remove([r.storage_path, r.signature_storage_path]);
  }
  return supabase.from("client_document").delete().eq("id", documentId).eq("client_id", clientId);
}
