import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const getClientDocumentFile = vi.fn();
vi.mock("@/lib/documents", () => ({
  getClientDocumentFile: (...args: unknown[]) => getClientDocumentFile(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]/documents/[docId]/file", () => {
  it("returns 404 when the document does not exist", async () => {
    getClientDocumentFile.mockResolvedValueOnce(null);
    const res = await GET(new NextRequest("http://localhost/api/clients/1/documents/2/file"), {
      params: Promise.resolve({ id: "1", docId: "2" }),
    });
    expect(getClientDocumentFile).toHaveBeenCalledWith(1, 2);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Nie znaleziono dokumentu." });
  });

  it("streams the PDF blob with the right headers", async () => {
    // Response(Blob) doesn't round-trip reliably under vitest's jsdom
    // environment, so use a Uint8Array — a BodyInit type Response handles
    // consistently there — standing in for the storage download's blob.
    const blob = new TextEncoder().encode("%PDF-1.4 fake pdf content");
    getClientDocumentFile.mockResolvedValueOnce({ blob, name: "Zgoda" });

    const res = await GET(new NextRequest("http://localhost/api/clients/1/documents/2/file"), {
      params: Promise.resolve({ id: "1", docId: "2" }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain('filename="Zgoda.pdf"');
    const text = await res.text();
    expect(text).toBe("%PDF-1.4 fake pdf content");
  });
});
