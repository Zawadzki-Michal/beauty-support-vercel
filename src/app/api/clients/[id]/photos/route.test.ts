import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listClientPhotos = vi.fn();
const uploadClientPhoto = vi.fn();
vi.mock("@/lib/clientPhotos", () => ({
  listClientPhotos: (...args: unknown[]) => listClientPhotos(...args),
  uploadClientPhoto: (...args: unknown[]) => uploadClientPhoto(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

// See src/app/api/documents/templates/route.test.ts for why formData() is stubbed directly.
function requestWithForm(form: FormData) {
  const req = new NextRequest("http://localhost/api/clients/1/photos", { method: "POST" });
  req.formData = async () => form;
  return req;
}

describe("GET /api/clients/[id]/photos", () => {
  it("returns the client's photos", async () => {
    listClientPhotos.mockResolvedValueOnce({ data: [{ id: 1, kind: "before" }] });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/photos"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(listClientPhotos).toHaveBeenCalledWith(1);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, kind: "before" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listClientPhotos.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET(new NextRequest("http://localhost/api/clients/1/photos"), {
      params: Promise.resolve({ id: "1" }),
    });
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/clients/[id]/photos", () => {
  it("rejects a request with no file", async () => {
    const form = new FormData();
    form.set("kind", "before");
    const res = await POST(requestWithForm(form), { params: Promise.resolve({ id: "1" }) });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Brak pliku." });
    expect(uploadClientPhoto).not.toHaveBeenCalled();
  });

  it("defaults an unrecognized kind to 'other'", async () => {
    uploadClientPhoto.mockResolvedValueOnce({ id: 1, kind: "other" });
    const form = new FormData();
    form.set("kind", "bogus");
    form.set("file", new File(["x"], "a.jpg", { type: "image/jpeg" }));
    await POST(requestWithForm(form), { params: Promise.resolve({ id: "1" }) });
    expect(uploadClientPhoto).toHaveBeenCalledWith(1, "other", expect.any(File), null, null);
  });

  it("uploads the photo with kind, caption and appointment_id, returns 201", async () => {
    uploadClientPhoto.mockResolvedValueOnce({ id: 5, kind: "after", caption: "po zabiegu" });
    const form = new FormData();
    form.set("kind", "after");
    form.set("caption", "po zabiegu");
    form.set("appointment_id", "9");
    form.set("file", new File(["x"], "a.jpg", { type: "image/jpeg" }));
    const res = await POST(requestWithForm(form), { params: Promise.resolve({ id: "1" }) });
    expect(uploadClientPhoto).toHaveBeenCalledWith(1, "after", expect.any(File), "po zabiegu", 9);
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 5, kind: "after", caption: "po zabiegu" });
  });

  it("propagates the thrown error's status code", async () => {
    uploadClientPhoto.mockRejectedValueOnce(Object.assign(new Error("Zdjęcie jest zbyt duże (limit 10 MB)."), { status: 400 }));
    const form = new FormData();
    form.set("file", new File(["x"], "a.jpg", { type: "image/jpeg" }));
    const res = await POST(requestWithForm(form), { params: Promise.resolve({ id: "1" }) });
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Zdjęcie jest zbyt duże (limit 10 MB)." });
  });
});
