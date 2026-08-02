import zlib from "node:zlib";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { appendSignaturePage, contentDisposition, decodeSignaturePng, loadPdfOrThrowFriendly } from "./pdfUtils";

// --- test helpers -----------------------------------------------------

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let k = 0; k < 8; k++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

/** Builds a real, valid 1x1 RGBA PNG from scratch (no external fixture). */
function makeMinimalPng(): Uint8Array {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); // width
  ihdr.writeUInt32BE(1, 4); // height
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const rawScanline = Buffer.from([0, 255, 0, 0, 255]); // filter byte + one red opaque pixel
  const idatData = zlib.deflateSync(rawScanline);

  return new Uint8Array(
    Buffer.concat([signature, pngChunk("IHDR", ihdr), pngChunk("IDAT", idatData), pngChunk("IEND", Buffer.alloc(0))])
  );
}

async function makeMinimalPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  return doc.save();
}

// --- decodeSignaturePng -------------------------------------------------

describe("decodeSignaturePng", () => {
  it("decodes a data: URI prefix", () => {
    const b64 = Buffer.from([1, 2, 3, 4]).toString("base64");
    const result = decodeSignaturePng(`data:image/png;base64,${b64}`);
    expect(Array.from(result)).toEqual([1, 2, 3, 4]);
  });

  it("decodes a bare base64 string with no data: prefix", () => {
    const b64 = Buffer.from([9, 8, 7]).toString("base64");
    const result = decodeSignaturePng(b64);
    expect(Array.from(result)).toEqual([9, 8, 7]);
  });
});

// --- loadPdfOrThrowFriendly ----------------------------------------------

describe("loadPdfOrThrowFriendly", () => {
  it("loads a valid PDF", async () => {
    const bytes = await makeMinimalPdf();
    const doc = await loadPdfOrThrowFriendly(bytes);
    // PDFDocument.create() starts with a single default page.
    expect(doc.getPageCount()).toBe(1);
  });

  it("throws a generic friendly error for garbage bytes", async () => {
    const garbage = new Uint8Array([1, 2, 3, 4, 5]);
    await expect(loadPdfOrThrowFriendly(garbage)).rejects.toMatchObject({
      message: "Nieprawidłowy plik PDF.",
      status: 400,
    });
  });

  it("throws a specific Polish message when pdf-lib reports the document is encrypted", async () => {
    const spy = vi
      .spyOn(PDFDocument, "load")
      .mockRejectedValueOnce(new Error("Input document to `PDFDocument.load` is encrypted."));
    try {
      await expect(loadPdfOrThrowFriendly(new Uint8Array([1]))).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining("zabezpieczony/zaszyfrowany"),
      });
    } finally {
      spy.mockRestore();
    }
  });
});

// --- appendSignaturePage --------------------------------------------------

describe("appendSignaturePage", () => {
  it("appends exactly one A4 page containing the signature to the template", async () => {
    const template = await makeMinimalPdf();
    const signaturePng = makeMinimalPng();

    const merged = await appendSignaturePage(template, signaturePng, {
      clientName: "Anna Kowalska",
      documentName: "Zgoda na zabieg",
      signedAtLabel: "2026-01-15 12:00",
    });

    expect(merged.slice(0, 5)).toEqual(new Uint8Array(Buffer.from("%PDF-")));

    const reloaded = await PDFDocument.load(merged);
    // The template starts with one default page; appendSignaturePage adds one more.
    expect(reloaded.getPageCount()).toBe(2);
    const page = reloaded.getPage(1);
    expect(page.getSize()).toEqual({ width: 595.28, height: 841.89 });
  });

  it("preserves existing pages in the template and adds the signature page after them", async () => {
    const doc = await PDFDocument.create();
    const startingPageCount = doc.getPageCount();
    doc.addPage([200, 200]);
    doc.addPage([200, 200]);
    const template = await doc.save();

    const merged = await appendSignaturePage(template, makeMinimalPng(), {
      clientName: "Ala",
      documentName: "Umowa",
      signedAtLabel: "2026-01-15 12:00",
    });

    const reloaded = await PDFDocument.load(merged);
    expect(reloaded.getPageCount()).toBe(startingPageCount + 2 + 1);
  });

  it("rejects an invalid template with the same friendly error as loadPdfOrThrowFriendly", async () => {
    await expect(
      appendSignaturePage(new Uint8Array([1, 2, 3]), makeMinimalPng(), {
        clientName: "Ala",
        documentName: "Umowa",
        signedAtLabel: "2026-01-15 12:00",
      })
    ).rejects.toMatchObject({ message: "Nieprawidłowy plik PDF.", status: 400 });
  });
});

// --- contentDisposition ---------------------------------------------------

describe("contentDisposition", () => {
  it("keeps a plain ASCII filename unchanged in both parts", () => {
    expect(contentDisposition("umowa.pdf")).toBe(`inline; filename="umowa.pdf"; filename*=UTF-8''umowa.pdf`);
  });

  it("replaces non-ASCII characters with ? in the fallback but preserves them URI-encoded in filename*", () => {
    const header = contentDisposition("Zgoda – Kowalska ąćę.pdf");
    expect(header).toBe(
      `inline; filename="Zgoda ? Kowalska ???.pdf"; filename*=UTF-8''${encodeURIComponent("Zgoda – Kowalska ąćę.pdf")}`
    );
  });
});
