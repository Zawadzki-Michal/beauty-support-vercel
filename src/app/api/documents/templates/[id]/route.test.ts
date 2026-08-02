import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteTemplate = vi.fn();
vi.mock("@/lib/documents", () => ({
  deleteTemplate: (...args: unknown[]) => deleteTemplate(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/documents/templates/[id]", () => {
  it("deletes the template", async () => {
    deleteTemplate.mockResolvedValueOnce({ error: null });
    const res = await DELETE(new NextRequest("http://localhost/api/documents/templates/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(deleteTemplate).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteTemplate.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/documents/templates/1", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});
