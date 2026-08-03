import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const getClientPhotoFile = vi.fn();
vi.mock("@/lib/clientPhotos", () => ({
  getClientPhotoFile: (...args: unknown[]) => getClientPhotoFile(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/clients/[id]/photos/[photoId]/file", () => {
  it("returns 404 when the photo isn't found", async () => {
    getClientPhotoFile.mockResolvedValueOnce(null);
    const res = await GET(new NextRequest("http://localhost/api/clients/1/photos/2/file"), {
      params: Promise.resolve({ id: "1", photoId: "2" }),
    });
    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: "Nie znaleziono zdjęcia." });
  });

  it("streams the image with its content type", async () => {
    const blob = new Blob(["bytes"]);
    getClientPhotoFile.mockResolvedValueOnce({ blob, contentType: "image/jpeg" });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/photos/2/file"), {
      params: Promise.resolve({ id: "1", photoId: "2" }),
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/jpeg");
  });
});
