import { afterEach, describe, expect, it, vi } from "vitest";
import { clientsApi } from "./clientsApi";

function mockFetch(body: unknown, status = 200) {
  const fn = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("clientsApi.list", () => {
  it("calls GET /api/clients with no query string when no search term is given", async () => {
    const fetchMock = mockFetch([{ id: 1, name: "Ala" }]);
    const result = await clientsApi.list();
    expect(fetchMock).toHaveBeenCalledWith("/api/clients");
    expect(result).toEqual([{ id: 1, name: "Ala" }]);
  });

  it("appends an encoded search query string when a search term is given", async () => {
    const fetchMock = mockFetch([]);
    await clientsApi.list("Ala Kowalska");
    expect(fetchMock).toHaveBeenCalledWith("/api/clients?search=Ala%20Kowalska");
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "boom" }, 500);
    await expect(clientsApi.list()).rejects.toThrow("boom");
  });

  it("throws a default message when the server gives no error field", async () => {
    mockFetch({}, 500);
    await expect(clientsApi.list()).rejects.toThrow("Request failed (500)");
  });
});

describe("clientsApi.get", () => {
  it("calls GET /api/clients/:id and resolves with the parsed client detail", async () => {
    const fetchMock = mockFetch({ id: 5, name: "Basia", appointments: [] });
    const result = await clientsApi.get(5);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/5");
    expect(result).toEqual({ id: 5, name: "Basia", appointments: [] });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(clientsApi.get(999)).rejects.toThrow("not found");
  });
});

describe("clientsApi.create", () => {
  it("POSTs the form as JSON and resolves with the created client", async () => {
    const fetchMock = mockFetch({ id: 2, name: "Basia" }, 201);
    const form = { name: "Basia", phone: "123" };
    const result = await clientsApi.create(form);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    expect(result).toEqual({ id: 2, name: "Basia" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "invalid phone" }, 400);
    await expect(clientsApi.create({ name: "Basia" })).rejects.toThrow("invalid phone");
  });
});

describe("clientsApi.update", () => {
  it("PATCHes the form as JSON and resolves with the updated client", async () => {
    const fetchMock = mockFetch({ id: 2, name: "Basia Updated" });
    const form = { name: "Basia Updated" };
    const result = await clientsApi.update(2, form);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/2", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(form),
    });
    expect(result).toEqual({ id: 2, name: "Basia Updated" });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "not found" }, 404);
    await expect(clientsApi.update(2, {})).rejects.toThrow("not found");
  });
});

describe("clientsApi.remove", () => {
  it("calls DELETE /api/clients/:id and resolves with ok", async () => {
    const fetchMock = mockFetch({ ok: true });
    const result = await clientsApi.remove(3);
    expect(fetchMock).toHaveBeenCalledWith("/api/clients/3", { method: "DELETE" });
    expect(result).toEqual({ ok: true });
  });

  it("throws the server error message on a non-ok response", async () => {
    mockFetch({ error: "cannot delete" }, 409);
    await expect(clientsApi.remove(3)).rejects.toThrow("cannot delete");
  });
});
