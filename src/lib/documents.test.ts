import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const storage = {
  upload: vi.fn(),
  download: vi.fn(),
  remove: vi.fn(),
};
const supabase = { ...makeSupabaseMock({}), storage: { from: vi.fn(() => storage) } };
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

const loadPdfOrThrowFriendlyMock = vi.fn();
const decodeSignaturePngMock = vi.fn();
const appendSignaturePageMock = vi.fn();
vi.mock("@/lib/pdfUtils", () => ({
  loadPdfOrThrowFriendly: (...args: unknown[]) => loadPdfOrThrowFriendlyMock(...args),
  decodeSignaturePng: (...args: unknown[]) => decodeSignaturePngMock(...args),
  appendSignaturePage: (...args: unknown[]) => appendSignaturePageMock(...args),
}));

import {
  deleteClientDocument,
  deleteTemplate,
  getClientDocumentFile,
  getTemplateFile,
  listClientDocuments,
  listTemplates,
  signClientDocument,
  uploadTemplate,
} from "./documents";

function fakeFile(bytes: number[]): File {
  return {
    arrayBuffer: async () => new Uint8Array(bytes).buffer,
  } as unknown as File;
}

beforeEach(() => {
  vi.clearAllMocks();
  loadPdfOrThrowFriendlyMock.mockResolvedValue(undefined);
  decodeSignaturePngMock.mockReturnValue(new Uint8Array([9, 9, 9]));
  appendSignaturePageMock.mockResolvedValue(new Uint8Array([1, 2, 3]));
});

describe("listTemplates", () => {
  it("maps rows, dropping storage_path", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok([{ id: 1, name: "Zgoda RODO", uploaded_at: "2026-01-01", storage_path: "templates/x.pdf" }]))
    );
    const result = await listTemplates();
    expect(result).toEqual({ data: [{ id: 1, name: "Zgoda RODO", uploaded_at: "2026-01-01" }] });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    const result = await listTemplates();
    expect(result).toEqual({ error: { message: "boom" } });
  });
});

describe("uploadTemplate", () => {
  it("rejects an invalid PDF before touching storage", async () => {
    loadPdfOrThrowFriendlyMock.mockRejectedValueOnce(Object.assign(new Error("Nieprawidłowy plik PDF."), { status: 400 }));
    await expect(uploadTemplate("Zgoda", fakeFile([1, 2, 3]))).rejects.toMatchObject({ message: "Nieprawidłowy plik PDF." });
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it("uploads the file then inserts the template row", async () => {
    storage.upload.mockResolvedValueOnce({ error: null });
    const builder = makeQueryBuilder(ok({ id: 5, name: "Zgoda", uploaded_at: "2026-01-01", storage_path: "templates/a.pdf" }));
    supabase.from.mockReturnValueOnce(builder);

    const result = await uploadTemplate("Zgoda", fakeFile([1, 2, 3]));

    expect(result).toEqual({ id: 5, name: "Zgoda", uploaded_at: "2026-01-01" });
    expect(storage.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^templates\/.+\.pdf$/),
      expect.any(Uint8Array),
      { contentType: "application/pdf" }
    );
    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Zgoda", storage_path: expect.stringMatching(/^templates\//) })
    );
  });

  it("throws a 500 when the storage upload fails", async () => {
    storage.upload.mockResolvedValueOnce({ error: { message: "storage down" } });
    await expect(uploadTemplate("Zgoda", fakeFile([1]))).rejects.toMatchObject({ message: "storage down", status: 500 });
  });

  it("throws a 500 when the db insert fails", async () => {
    storage.upload.mockResolvedValueOnce({ error: null });
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    await expect(uploadTemplate("Zgoda", fakeFile([1]))).rejects.toMatchObject({ message: "insert failed", status: 500 });
  });
});

describe("getTemplateFile", () => {
  it("returns null when the template row doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    expect(await getTemplateFile(1)).toBeNull();
    expect(storage.download).not.toHaveBeenCalled();
  });

  it("returns null when the download fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Zgoda", storage_path: "templates/a.pdf" })));
    storage.download.mockResolvedValueOnce({ data: null, error: { message: "not found" } });
    expect(await getTemplateFile(1)).toBeNull();
  });

  it("returns the blob and name on success", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Zgoda", storage_path: "templates/a.pdf" })));
    const blob = new Blob(["pdf-bytes"]);
    storage.download.mockResolvedValueOnce({ data: blob, error: null });
    expect(await getTemplateFile(1)).toEqual({ blob, name: "Zgoda" });
    expect(storage.download).toHaveBeenCalledWith("templates/a.pdf");
  });
});

describe("deleteTemplate", () => {
  it("removes the stored file then deletes the row", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ storage_path: "templates/a.pdf" })));
    const deleteBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(deleteBuilder);

    await deleteTemplate(1);

    expect(storage.remove).toHaveBeenCalledWith(["templates/a.pdf"]);
    expect(deleteBuilder.delete).toHaveBeenCalled();
    expect(deleteBuilder.eq).toHaveBeenCalledWith("id", 1);
  });

  it("skips storage removal when the row is already gone", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await deleteTemplate(1);
    expect(storage.remove).not.toHaveBeenCalled();
  });
});

describe("listClientDocuments", () => {
  it("maps rows, dropping storage paths", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            client_id: 2,
            document_type: "Zgoda",
            signed_at: "2026-01-01",
            storage_path: "x",
            signature_storage_path: "y",
          },
        ])
      )
    );
    const result = await listClientDocuments(2);
    expect(result).toEqual({ data: [{ id: 1, client_id: 2, document_type: "Zgoda", signed_at: "2026-01-01" }] });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listClientDocuments(2)).toEqual({ error: { message: "boom" } });
  });
});

describe("signClientDocument", () => {
  it("throws 404 when the client doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(signClientDocument(1, 2, "data:image/png;base64,AAAA")).rejects.toMatchObject({
      message: "Nie znaleziono klientki.",
      status: 404,
    });
  });

  it("throws 404 when the template doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await expect(signClientDocument(1, 2, "data:image/png;base64,AAAA")).rejects.toMatchObject({
      message: "Nie znaleziono dokumentu.",
      status: 404,
    });
  });

  it("throws 500 when the template download fails", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 2, name: "Zgoda", storage_path: "templates/a.pdf" })));
    storage.download.mockResolvedValueOnce({ data: null, error: { message: "gone" } });
    await expect(signClientDocument(1, 2, "data:image/png;base64,AAAA")).rejects.toMatchObject({
      message: "Nie udało się pobrać wzoru dokumentu.",
      status: 500,
    });
  });

  it("merges the signature and stores the signed document on success", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 2, name: "Zgoda", storage_path: "templates/a.pdf" })));
    const templateBlob = { arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer } as unknown as Blob;
    storage.download.mockResolvedValueOnce({ data: templateBlob, error: null });
    storage.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: null });
    const insertBuilder = makeQueryBuilder(
      ok({ id: 9, client_id: 1, document_type: "Zgoda", signed_at: "2026-01-01T00:00:00.000Z" })
    );
    supabase.from.mockReturnValueOnce(insertBuilder);

    const result = await signClientDocument(1, 2, "data:image/png;base64,AAAA");

    expect(decodeSignaturePngMock).toHaveBeenCalledWith("data:image/png;base64,AAAA");
    expect(appendSignaturePageMock).toHaveBeenCalledWith(
      expect.any(Uint8Array),
      expect.any(Uint8Array),
      expect.objectContaining({ clientName: "Ala", documentName: "Zgoda" })
    );
    expect(storage.upload).toHaveBeenCalledTimes(2);
    expect(insertBuilder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 1, document_type: "Zgoda" })
    );
    expect(result).toEqual({ id: 9, client_id: 1, document_type: "Zgoda", signed_at: "2026-01-01T00:00:00.000Z" });
  });

  it("throws 500 when the db insert fails after a successful upload", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 1, name: "Ala" })));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ id: 2, name: "Zgoda", storage_path: "templates/a.pdf" })));
    const templateBlob = { arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer } as unknown as Blob;
    storage.download.mockResolvedValueOnce({ data: templateBlob, error: null });
    storage.upload.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: null });
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));

    await expect(signClientDocument(1, 2, "data:image/png;base64,AAAA")).rejects.toMatchObject({
      message: "insert failed",
      status: 500,
    });
  });
});

describe("getClientDocumentFile", () => {
  it("returns null when not found", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    expect(await getClientDocumentFile(1, 2)).toBeNull();
  });

  it("returns the blob and document type on success", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 2, client_id: 1, document_type: "Zgoda", storage_path: "clients/1/x.pdf" }))
    );
    const blob = new Blob(["bytes"]);
    storage.download.mockResolvedValueOnce({ data: blob, error: null });
    expect(await getClientDocumentFile(1, 2)).toEqual({ blob, name: "Zgoda" });
  });
});

describe("deleteClientDocument", () => {
  it("removes both stored files then deletes the row", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ storage_path: "clients/1/a.pdf", signature_storage_path: "clients/1/a-sig.png" }))
    );
    const deleteBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(deleteBuilder);

    await deleteClientDocument(1, 2);

    expect(storage.remove).toHaveBeenCalledWith(["clients/1/a.pdf", "clients/1/a-sig.png"]);
    expect(deleteBuilder.delete).toHaveBeenCalled();
    expect(deleteBuilder.eq).toHaveBeenCalledWith("id", 2);
  });

  it("skips storage removal when the row is already gone", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await deleteClientDocument(1, 2);
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
