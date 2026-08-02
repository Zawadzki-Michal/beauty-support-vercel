import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteClientDocument = vi.fn();
vi.mock("@/lib/documents", () => ({
  deleteClientDocument: (...args: unknown[]) => deleteClientDocument(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/clients/[id]/documents/[docId]", () => {
  it("deletes the document", async () => {
    deleteClientDocument.mockResolvedValueOnce({ error: null });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/documents/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", docId: "2" }),
    });
    expect(deleteClientDocument).toHaveBeenCalledWith(1, 2);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteClientDocument.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/documents/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", docId: "2" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});
