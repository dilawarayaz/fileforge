# FileForge — Smart File Studio

Drop any file. FileForge detects its real type (magic bytes + MIME + extension) and shows only the actions that make sense for it. 100% local in your browser — no uploads, no sign-up, no API keys.

**Live demo:** https://fileforge-dilawars-projects-825d5766.vercel.app/

## What it does
- **Images** (JPG/PNG/WebP/GIF/BMP/SVG): convert PNG/JPG/WebP, compress with quality slider (before/after size), resize, rotate, crop 1:1/16:9/4:3/9:16, filters + brightness/contrast/blur, background removal (plain backgrounds), images → PDF (multi-image too), watermark, rounded corners, favicon sizes, Base64 copy, color palette, metadata strip.
- **PDF**: page count, extract text, pages → images, merge multiple PDFs.
- **Text/CSV/JSON/Markdown**: word count, CSV → JSON, JSON format/minify, Markdown → HTML/PDF, text → PDF, case change, remove duplicate lines.
- **Audio/Video**: duration, resolution, video thumbnail extract, audio waveform peaks.
- **Any file**: SHA-256 hash, rename download.

## Tech
Next.js (App Router) · TypeScript · Tailwind CSS · pdf-lib · pdf.js · Canvas API · WebCrypto

## Run locally
```bash
npm install
npm run dev
```
