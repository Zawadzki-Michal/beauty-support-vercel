import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PageSizes, rgb } from "pdf-lib";

// Informal e-signature: appends a signature page to an existing PDF. Not an
// accredited/legally-binding e-signature provider (see the original repo's
// 00-MASTER_SPEC.md section 1) — this just produces a self-contained PDF
// that visibly records who signed, when, and their drawn signature.

const FONT_DIR = path.join(process.cwd(), "assets", "fonts");
const MM = 72 / 25.4;

// DejaVu Sans (not Helvetica) because pdf-lib's standard fonts use WinAnsi
// encoding, which can't render Polish diacritics (ą, ć, ę, ł, ń, ó, ś, ź, ż)
// that routinely show up in client names and document titles.
function loadFont(filename: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(FONT_DIR, filename)));
}

export function decodeSignaturePng(signatureImageB64: string): Uint8Array {
  const base64 = signatureImageB64.startsWith("data:")
    ? signatureImageB64.slice(signatureImageB64.indexOf(",") + 1)
    : signatureImageB64;
  return new Uint8Array(Buffer.from(base64, "base64"));
}

/** pdf-lib's `ignoreEncryption` only skips the load-time error — it doesn't
 * actually decrypt content streams, so re-saving an encrypted PDF (common
 * for Word exports with "restrict editing") silently produces a corrupted
 * file. There's no reliable pure-JS PDF decryption available for a
 * serverless environment, so encrypted templates are rejected outright
 * here rather than producing broken signed documents. */
export async function loadPdfOrThrowFriendly(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.toLowerCase().includes("encrypted")) {
      throw Object.assign(
        new Error(
          "Ten plik PDF jest zabezpieczony/zaszyfrowany (częste przy eksporcie z Worda z ograniczeniami edycji) — " +
            "nie można go użyć jako wzoru dokumentu. Zapisz go ponownie bez zabezpieczeń (np. Podgląd na Macu → " +
            "Plik → Eksportuj jako PDF, albo wydrukuj do PDF) i spróbuj ponownie."
        ),
        { status: 400 }
      );
    }
    throw Object.assign(new Error("Nieprawidłowy plik PDF."), { status: 400 });
  }
}

export async function appendSignaturePage(
  templatePdf: Uint8Array,
  signaturePng: Uint8Array,
  opts: { clientName: string; documentName: string; signedAtLabel: string }
): Promise<Uint8Array> {
  const pdfDoc = await loadPdfOrThrowFriendly(templatePdf);
  pdfDoc.registerFontkit(fontkit);

  const [regularFont, boldFont, signatureImage] = await Promise.all([
    pdfDoc.embedFont(loadFont("DejaVuSans.ttf"), { subset: true }),
    pdfDoc.embedFont(loadFont("DejaVuSans-Bold.ttf"), { subset: true }),
    pdfDoc.embedPng(signaturePng),
  ]);

  const [width, height] = PageSizes.A4;
  const page = pdfDoc.addPage([width, height]);

  page.drawText("Potwierdzenie podpisu", {
    x: 20 * MM,
    y: height - 30 * MM,
    size: 14,
    font: boldFont,
  });

  const lines = [
    `Dokument: ${opts.documentName}`,
    `Klientka: ${opts.clientName}`,
    `Data podpisu: ${opts.signedAtLabel}`,
  ];
  lines.forEach((line, i) => {
    page.drawText(line, {
      x: 20 * MM,
      y: height - (45 + i * 8) * MM,
      size: 11,
      font: regularFont,
    });
  });

  const sigDims = signatureImage.scaleToFit(80 * MM, 50 * MM);
  page.drawImage(signatureImage, {
    x: 20 * MM,
    y: height - 130 * MM,
    width: sigDims.width,
    height: sigDims.height,
  });

  page.drawText("Podpis elektroniczny nieformalny — nie jest to podpis kwalifikowany.", {
    x: 20 * MM,
    y: height - 140 * MM,
    size: 8,
    font: regularFont,
    color: rgb(0.4, 0.4, 0.4),
  });

  return pdfDoc.save();
}

/** Content-Disposition headers must be latin-1; document names routinely
 * contain Polish diacritics or an em dash, so fall back to an ASCII-safe
 * name and carry the real one via the filename* extension (RFC 5987). */
export function contentDisposition(filename: string): string {
  const asciiFallback = filename.replace(/[^\x00-\x7F]/g, "?");
  return `inline; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
