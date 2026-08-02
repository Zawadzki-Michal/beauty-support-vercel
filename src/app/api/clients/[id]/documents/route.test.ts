import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listClientDocuments = vi.fn();
const signClientDocument = vi.fn();
vi.mock("@/lib/documents", () => ({
  listClientDocuments: (...args: unknown[]) => listClientDocuments(...args),
  signClientDocument: (...args: unknown[]) => signClientDocument(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]/documents", () => {
  it("returns the client's signed documents", async () => {
    listClientDocuments.mockResolvedValueOnce({ data: [{ id: 1, document_type: "Zgoda" }] });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/documents"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(listClientDocuments).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, document_type: "Zgoda" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listClientDocuments.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/documents"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/clients/[id]/documents", () => {
  it("requires template_id and signature_image", async () => {
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/documents", { method: "POST", body: JSON.stringify({}) }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "template_id i signature_image są wymagane" });
  });

  it("signs the document and returns 201", async () => {
    signClientDocument.mockResolvedValueOnce({ id: 5, document_type: "Zgoda" });
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/documents", {
        method: "POST",
        body: JSON.stringify({ template_id: 2, signature_image: "data:image/png;base64,AAA" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(signClientDocument).toHaveBeenCalledWith(1, 2, "data:image/png;base64,AAA");
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 5, document_type: "Zgoda" });
  });

  it("propagates the thrown error's status code", async () => {
    signClientDocument.mockRejectedValueOnce(Object.assign(new Error("Nie znaleziono klientki."), { status: 404 }));
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/documents", {
        method: "POST",
        body: JSON.stringify({ template_id: 2, signature_image: "AAA" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Nie znaleziono klientki." });
  });

  it("defaults to 500 when the thrown error has no status", async () => {
    signClientDocument.mockRejectedValueOnce(new Error("unexpected"));
    const res = await POST(
      new NextRequest("http://localhost/api/clients/1/documents", {
        method: "POST",
        body: JSON.stringify({ template_id: 2, signature_image: "AAA" }),
      }),
      { params: Promise.resolve({ id: "1" }) }
    );
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "unexpected" });
  });
});
