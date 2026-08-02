import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const listTemplates = vi.fn();
const uploadTemplate = vi.fn();
vi.mock("@/lib/documents", () => ({
  listTemplates: (...args: unknown[]) => listTemplates(...args),
  uploadTemplate: (...args: unknown[]) => uploadTemplate(...args),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

// NextRequest's real multipart body parsing doesn't round-trip File objects
// reliably under vitest's jsdom environment (the File produced by
// request.formData() isn't `instanceof` the test's global File). Since the
// route only cares about what request.formData() resolves to, build the
// FormData directly in-memory and stub formData() to return it — this keeps
// the File instances identical to the ones the route checks against.
function requestWithForm(form: FormData) {
  const req = new NextRequest("http://localhost/api/documents/templates", { method: "POST" });
  req.formData = async () => form;
  return req;
}

describe("GET /api/documents/templates", () => {
  it("returns the template list", async () => {
    listTemplates.mockResolvedValueOnce({ data: [{ id: 1, name: "Zgoda" }] });
    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual([{ id: 1, name: "Zgoda" }]);
  });

  it("returns 500 with the db error message on failure", async () => {
    listTemplates.mockResolvedValueOnce({ error: { message: "boom" } });
    const res = await GET();
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toEqual({ error: "boom" });
  });
});

describe("POST /api/documents/templates", () => {
  it("rejects a request missing name or file", async () => {
    const form = new FormData();
    form.set("name", "Zgoda");
    const res = await POST(requestWithForm(form));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Brak nazwy dokumentu lub pliku." });
  });

  it("rejects a non-PDF file", async () => {
    const form = new FormData();
    form.set("name", "Zgoda");
    form.set("file", new File(["hello"], "zgoda.txt", { type: "text/plain" }));
    const res = await POST(requestWithForm(form));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Plik musi być w formacie PDF." });
  });

  it("uploads the template and returns 201", async () => {
    uploadTemplate.mockResolvedValueOnce({ id: 3, name: "Zgoda", uploaded_at: "2026-01-01T00:00:00.000Z" });
    const form = new FormData();
    form.set("name", "Zgoda");
    form.set("file", new File(["%PDF-1.4"], "zgoda.pdf", { type: "application/pdf" }));
    const res = await POST(requestWithForm(form));
    expect(uploadTemplate).toHaveBeenCalledWith("Zgoda", expect.any(File));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ id: 3, name: "Zgoda", uploaded_at: "2026-01-01T00:00:00.000Z" });
  });

  it("propagates the thrown error's status code", async () => {
    uploadTemplate.mockRejectedValueOnce(Object.assign(new Error("Nieprawidłowy plik PDF."), { status: 400 }));
    const form = new FormData();
    form.set("name", "Zgoda");
    form.set("file", new File(["nope"], "zgoda.pdf", { type: "application/pdf" }));
    const res = await POST(requestWithForm(form));
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "Nieprawidłowy plik PDF." });
  });
});
