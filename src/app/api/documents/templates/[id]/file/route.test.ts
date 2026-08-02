import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const getTemplateFile = vi.fn();
vi.mock("@/lib/documents", () => ({
  getTemplateFile: (...args: unknown[]) => getTemplateFile(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/documents/templates/[id]/file", () => {
  it("returns 404 when the template does not exist", async () => {
    getTemplateFile.mockResolvedValueOnce(null);
    const res = await GET(new NextRequest("http://localhost/api/documents/templates/1/file"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(getTemplateFile).toHaveBeenCalledWith(1);
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Nie znaleziono dokumentu." });
  });

  it("streams the PDF blob with the right headers", async () => {
    // Response(Blob) doesn't round-trip reliably under vitest's jsdom
    // environment, so use a Uint8Array — a BodyInit type Response handles
    // consistently there — standing in for the storage download's blob.
    const blob = new TextEncoder().encode("%PDF-1.4 fake pdf content");
    getTemplateFile.mockResolvedValueOnce({ blob, name: "Zgoda" });

    const res = await GET(new NextRequest("http://localhost/api/documents/templates/1/file"), {
      params: Promise.resolve({ id: "1" }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain('filename="Zgoda.pdf"');
    const text = await res.text();
    expect(text).toBe("%PDF-1.4 fake pdf content");
  });
});
