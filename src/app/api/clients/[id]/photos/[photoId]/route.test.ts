import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";

const deleteClientPhoto = vi.fn();
vi.mock("@/lib/clientPhotos", () => ({
  deleteClientPhoto: (...args: unknown[]) => deleteClientPhoto(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("DELETE /api/clients/[id]/photos/[photoId]", () => {
  it("deletes the photo", async () => {
    deleteClientPhoto.mockResolvedValueOnce({ error: null });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/photos/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", photoId: "2" }),
    });
    expect(deleteClientPhoto).toHaveBeenCalledWith(1, 2);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true });
  });

  it("returns 500 with the db error message on failure", async () => {
    deleteClientPhoto.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await DELETE(new NextRequest("http://localhost/api/clients/1/photos/2", { method: "DELETE" }), {
      params: Promise.resolve({ id: "1", photoId: "2" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});
