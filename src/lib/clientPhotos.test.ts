import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeQueryBuilder, makeSupabaseMock, ok, dbError } from "@/test/supabaseMock";

const storage = {
  upload: vi.fn(),
  download: vi.fn(),
  remove: vi.fn(),
};
const supabase = { ...makeSupabaseMock({}), storage: { from: vi.fn(() => storage) } };
vi.mock("@/lib/supabase", () => ({ getSupabase: () => supabase }));

import { deleteClientPhoto, getClientPhotoFile, listClientPhotos, uploadClientPhoto } from "./clientPhotos";

function fakeFile(type: string, size: number): File {
  return {
    type,
    size,
    arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
  } as unknown as File;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("listClientPhotos", () => {
  it("maps rows, dropping the storage path and content type", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(
        ok([
          {
            id: 1,
            client_id: 2,
            appointment_id: null,
            kind: "before",
            caption: "przed",
            created_at: "2026-01-01",
            storage_path: "clients/2/x.jpg",
            content_type: "image/jpeg",
          },
        ])
      )
    );
    const result = await listClientPhotos(2);
    expect(result).toEqual({
      data: [{ id: 1, client_id: 2, appointment_id: null, kind: "before", caption: "przed", created_at: "2026-01-01" }],
    });
  });

  it("returns the error on failure", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("boom")));
    expect(await listClientPhotos(2)).toEqual({ error: { message: "boom" } });
  });
});

describe("uploadClientPhoto", () => {
  it("rejects an unsupported content type before touching storage", async () => {
    await expect(uploadClientPhoto(1, "before", fakeFile("application/pdf", 10), null, null)).rejects.toMatchObject({
      status: 400,
    });
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it("rejects a file over the size limit", async () => {
    await expect(uploadClientPhoto(1, "before", fakeFile("image/jpeg", 20 * 1024 * 1024), null, null)).rejects.toMatchObject({
      status: 400,
    });
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it("uploads then inserts the row", async () => {
    storage.upload.mockResolvedValueOnce({ error: null });
    const builder = makeQueryBuilder(
      ok({
        id: 5,
        client_id: 1,
        appointment_id: null,
        kind: "after",
        caption: "po",
        created_at: "2026-01-01",
        storage_path: "clients/1/a.jpg",
        content_type: "image/jpeg",
      })
    );
    supabase.from.mockReturnValueOnce(builder);

    const result = await uploadClientPhoto(1, "after", fakeFile("image/jpeg", 100), "po", null);

    expect(storage.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^clients\/1\/.+\.jpg$/),
      expect.any(Uint8Array),
      { contentType: "image/jpeg" }
    );
    expect(builder.insert).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 1, kind: "after", caption: "po", content_type: "image/jpeg" })
    );
    expect(result.id).toBe(5);
  });

  it("throws a 500 when the storage upload fails", async () => {
    storage.upload.mockResolvedValueOnce({ error: { message: "storage down" } });
    await expect(uploadClientPhoto(1, "before", fakeFile("image/jpeg", 10), null, null)).rejects.toMatchObject({
      message: "storage down",
      status: 500,
    });
  });

  it("throws a 500 when the db insert fails", async () => {
    storage.upload.mockResolvedValueOnce({ error: null });
    supabase.from.mockReturnValueOnce(makeQueryBuilder(dbError("insert failed")));
    await expect(uploadClientPhoto(1, "before", fakeFile("image/jpeg", 10), null, null)).rejects.toMatchObject({
      message: "insert failed",
      status: 500,
    });
  });
});

describe("getClientPhotoFile", () => {
  it("returns null when the row doesn't exist", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    expect(await getClientPhotoFile(1, 2)).toBeNull();
  });

  it("returns the blob and content type on success", async () => {
    supabase.from.mockReturnValueOnce(
      makeQueryBuilder(ok({ id: 2, client_id: 1, storage_path: "clients/1/a.jpg", content_type: "image/jpeg" }))
    );
    const blob = new Blob(["bytes"]);
    storage.download.mockResolvedValueOnce({ data: blob, error: null });
    expect(await getClientPhotoFile(1, 2)).toEqual({ blob, contentType: "image/jpeg" });
  });
});

describe("deleteClientPhoto", () => {
  it("removes the stored file then deletes the row", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok({ storage_path: "clients/1/a.jpg" })));
    const deleteBuilder = makeQueryBuilder(ok(null));
    supabase.from.mockReturnValueOnce(deleteBuilder);

    await deleteClientPhoto(1, 2);

    expect(storage.remove).toHaveBeenCalledWith(["clients/1/a.jpg"]);
    expect(deleteBuilder.delete).toHaveBeenCalled();
  });

  it("skips storage removal when the row is already gone", async () => {
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    supabase.from.mockReturnValueOnce(makeQueryBuilder(ok(null)));
    await deleteClientPhoto(1, 2);
    expect(storage.remove).not.toHaveBeenCalled();
  });
});
