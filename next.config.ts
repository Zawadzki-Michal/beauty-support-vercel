import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // DejaVu fonts (assets/fonts) are read via fs at request time for Polish
  // diacritics in generated PDFs (src/lib/pdfUtils.ts) — not imported as a
  // module, so Next's file tracing won't pick them up on its own; without
  // this they're missing from the Vercel serverless function bundle.
  outputFileTracingIncludes: {
    "/api/**": ["./assets/fonts/**"],
  },
};

export default nextConfig;
