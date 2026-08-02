import { afterEach, describe, expect, it, vi } from "vitest";
import { documentsApi } from "./documentsApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("documentsApi.listTemplates", () => {
  it("calls GET /api/documents/templates and resolves with the parsed list", async () => {
    const fetchMock = mockFetch([{ id: 1, name: "Consent", uploaded_at: "2026-01-01" }]);
    const result = await documentsApi.listTemplates();
    expect(fetchMock).toHaveBeenCalledWith("/api/documents/templates");
    expect(result).toEqual([{ id: 1, name: "Consent", uploaded_at: "2026-01-01" }]);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(documentsApi.listTemplates()).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(documentsApi.listTemplates()).rejects.toThrow("Request failed (500)");
  });
});

describe("documentsApi.uploadTemplate", () => {
  it("POSTs a FormData with name and file, resolving with the created template", async () => {
    const fetchMock = mockFetch({ id: 2, name: "Waiver", uploaded_at: "2026-01-02" }, 201);
    const file = new File(["content"], "waiver.pdf", { type: "application/pdf" });
    const result = await documentsApi.uploadTemplate("Waiver", file);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/documents/templates");
    expect(options.method).toBe("POST");
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get("name")).toBe("Waiver");
    expect(options.body.get("file")).toBe(file);
    expect(result).toEqual({ id: 2, name: "Waiver", uploaded_at: "2026-01-02" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "unsupported file type" }, 400);
    const file = new File(["x"], "x.exe");
    await expect(documentsApi.uploadTemplate("Bad", file)).rejects.toThrow("unsupported file type");
  });
});

describe("documentsApi.removeTemplate", () => {
  it("calls DELETE /api/documents/templates/:id and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await documentsApi.removeTemplate(4);
    expect(fetchMock).toHaveBeenCalledWith("/api/documents/templates/4", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(documentsApi.removeTemplate(4)).rejects.toThrow("not found");
  });
});

describe("documentsApi.templateFileUrl", () => {
  it("builds the file URL without calling fetch", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(documentsApi.templateFileUrl(7)).toBe("/api/documents/templates/7/file");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("documentsApi.listClientDocuments", () => {
  it("calls GET /api/clients/:clientId/documents and resolves with the parsed list", async () => {
    const fetchMock = mockFetch([{ id: 1, client_id: 9, document_type: "consent", signed_at: "2026-01-01" }]);
    const result = await documentsApi.listClientDocuments(9);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/9/documents");
    expect(result).toEqual([{ id: 1, client_id: 9, document_type: "consent", signed_at: "2026-01-01" }]);
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(documentsApi.listClientDocuments(9)).rejects.toThrow("boom");
  });
});

describe("documentsApi.signClientDocument", () => {
  it("POSTs template_id and signature_image as JSON and resolves with the created document", async () => {
    const fetchMock = mockFetch({ id: 5, client_id: 9, document_type: "consent", signed_at: "2026-01-03" }, 201);
    const result = await documentsApi.signClientDocument(9, 3, "data:image/png;base64,abc");
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/9/documents", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template_id: 3, signature_image: "data:image/png;base64,abc" }),
    });
    expect(result).toEqual({ id: 5, client_id: 9, document_type: "consent", signed_at: "2026-01-03" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "already signed" }, 409);
    await expect(documentsApi.signClientDocument(9, 3, "sig")).rejects.toThrow("already signed");
  });
});

describe("documentsApi.removeClientDocument", () => {
  it("calls DELETE /api/clients/:clientId/documents/:documentId and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await documentsApi.removeClientDocument(9, 5);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/9/documents/5", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(documentsApi.removeClientDocument(9, 5)).rejects.toThrow("not found");
  });
});

describe("documentsApi.clientDocumentFileUrl", () => {
  it("builds the file URL without calling fetch", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(documentsApi.clientDocumentFileUrl(9, 5)).toBe("/api/clients/9/documents/5/file");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
