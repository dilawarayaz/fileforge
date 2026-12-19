"use client";
import { useRef, useState } from "react";
import { detectKind, fmtSize, csvToJson, mdToHtml, dedupe, wordCount, actionsFor, Kind } from "../lib/file";

function download(blob: Blob, name: string) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
const base = (n: string) => n.replace(/\.[^.]+$/, "");

export default function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [extra, setExtra] = useState<File[]>([]);
  const [kind, setKind] = useState<Kind>("other");
  const [info, setInfo] = useState<string[]>([]);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [out, setOut] = useState("");
  const [quality, setQuality] = useState(70);
  const [w, setW] = useState(800); const [h, setH] = useState(600);
  const [tol, setTol] = useState(40); const [wm, setWm] = useState("FileForge");
  const [bright, setBright] = useState(100); const [contrast, setContrast] = useState(100); const [blur, setBlur] = useState(0);
  const [palette, setPalette] = useState<string[]>([]);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function handle(files: FileList | File[]) {
    const arr = [...files]; if (!arr.length) return;
    const f = arr[0]; setFile(f); setExtra(arr.slice(1)); setOut(""); setPalette([]);
    const bytes = new Uint8Array(await f.slice(0, 64).arrayBuffer());
    const k = detectKind(f.name, f.type, bytes); setKind(k);
    const inf = [`Type detected: ${k.toUpperCase()}`, `Size: ${fmtSize(f.size)}`, `MIME: ${f.type || "unknown"}`, `Modified: ${new Date(f.lastModified).toLocaleString()}`];
    setPreview(""); setText("");
    if (k === "image") { const url = URL.createObjectURL(f); setPreview(url); const img = new Image(); img.onload = () => { setW(img.width); setH(img.height); setInfo([...inf, `Dimensions: ${img.width} × ${img.height}px`, `Aspect: ${(img.width / img.height).toFixed(2)}`]); }; img.src = url; }
    else if (["text","csv","json","markdown"].includes(k)) { const t = await f.text(); setText(t); const wc = wordCount(t); setInfo([...inf, `Words: ${wc.words}`, `Lines: ${wc.lines}`, `Characters: ${wc.chars}`]); }
    else if (k === "pdf") { try { const { PDFDocument } = await import("pdf-lib"); const doc = await PDFDocument.load(await f.arrayBuffer()); setInfo([...inf, `Pages: ${doc.getPageCount()}`, `Title: ${doc.getTitle() || "—"}`]); } catch { setInfo(inf); } }
    else if (k === "audio" || k === "video") { const url = URL.createObjectURL(f); const el = document.createElement(k) as HTMLMediaElement; el.onloadedmetadata = () => setInfo([...inf, `Duration: ${el.duration.toFixed(1)}s`, ...(k === "video" ? [`Resolution: ${(el as HTMLVideoElement).videoWidth}×${(el as HTMLVideoElement).videoHeight}`] : [])]); el.src = url; setPreview(url); setInfo(inf); }
    else setInfo(inf);
  }

  async function canvasFromImage(transform?: (c: HTMLCanvasElement, ctx: CanvasRenderingContext2D, img: HTMLImageElement) => void) {
    if (!file) return null;
    const img = new Image(); img.src = URL.createObjectURL(file); await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const ctx = c.getContext("2d")!;
    if (transform) transform(c, ctx, img); else ctx.drawImage(img, 0, 0);
    return c;
  }
  const saveCanvas = async (c: HTMLCanvasElement | null, type = "image/png", name?: string, q?: number) => { if (!c || !file) return; c.toBlob(b => { if (b) { download(b, name || base(file.name) + "." + type.split("/")[1].replace("jpeg","jpg")); setOut(`Done: ${fmtSize(file.size)} → ${fmtSize(b.size)}`); } }, type, q); };

  async function imagePdf() {
    if (!file) return; const { PDFDocument } = await import("pdf-lib"); const doc = await PDFDocument.create();
    for (const f of [file, ...extra.filter(x => x.type.startsWith("image/"))]) {
      const bytes = new Uint8Array(await f.arrayBuffer());
      let emb; try { emb = f.type.includes("png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes); }
      catch { const c = await canvasFromImage(); const blob: Blob = await new Promise(r => c!.toBlob(b => r(b!), "image/png")); emb = await doc.embedPng(new Uint8Array(await blob.arrayBuffer())); }
      const page = doc.addPage([emb.width, emb.height]); page.drawImage(emb, { x: 0, y: 0, width: emb.width, height: emb.height });
    }
    download(new Blob([await doc.save() as any], { type: "application/pdf" }), base(file.name) + ".pdf"); setOut("PDF created (" + doc.getPageCount() + " pages)");
  }

  async function pdfAction(act: string) {
    if (!file) return;
    if (act === "Merge PDFs") { const { PDFDocument } = await import("pdf-lib"); const outDoc = await PDFDocument.create(); for (const f of [file, ...extra]) { const d = await PDFDocument.load(await f.arrayBuffer()); (await outDoc.copyPages(d, d.getPageIndices())).forEach(p => outDoc.addPage(p)); } download(new Blob([await outDoc.save() as any], { type: "application/pdf" }), "merged.pdf"); setOut("Merged " + outDoc.getPageCount() + " pages. Tip: select multiple PDFs at once."); return; }
    const pdfjs: any = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    if (act === "Extract text") { let t = ""; for (let i = 1; i <= doc.numPages; i++) { const p = await doc.getPage(i); const tc = await p.getTextContent(); t += tc.items.map((x: any) => x.str).join(" ") + "\n\n"; } download(new Blob([t], { type: "text/plain" }), base(file.name) + ".txt"); setOut("Extracted text from " + doc.numPages + " pages"); }
    if (act === "PDF pages to images") { for (let i = 1; i <= Math.min(doc.numPages, 10); i++) { const p = await doc.getPage(i); const vp = p.getViewport({ scale: 1.5 }); const c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height; await p.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise; await saveCanvas(c, "image/png", `${base(file.name)}-page${i}.png`); } setOut("Downloaded page images (max 10)"); }
    if (act === "Page count") setOut(doc.numPages + " pages");
  }

  async function textPdf(t: string) { const { PDFDocument, StandardFonts } = await import("pdf-lib"); const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica); const lines = t.split("\n").flatMap(l => l.match(/.{1,90}/g) || [""]); let page = doc.addPage(); let y = 780; for (const l of lines) { if (y < 50) { page = doc.addPage(); y = 780; } page.drawText(l.replace(/[^\x20-\x7E]/g, ""), { x: 40, y, size: 11, font }); y -= 16; } download(new Blob([await doc.save() as any], { type: "application/pdf" }), base(file!.name) + ".pdf"); }

  async function act(a: string) {
    if (!file) return; setOut("Working…");
    try {
      if (a === "Hash") { const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer()); setOut("SHA-256: " + [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("")); return; }
      if (a === "Rename download") { download(file, "fileforge-" + file.name); setOut("Downloaded renamed copy"); return; }
      if (kind === "pdf") return pdfAction(a);
      if (["text","csv","json","markdown"].includes(kind)) {
        if (a === "CSV to JSON") download(new Blob([JSON.stringify(csvToJson(text), null, 2)], { type: "application/json" }), base(file.name) + ".json");
        else if (a === "Format JSON") download(new Blob([JSON.stringify(JSON.parse(text), null, 2)], { type: "application/json" }), file.name);
        else if (a === "Minify JSON") download(new Blob([JSON.stringify(JSON.parse(text))], { type: "application/json" }), file.name);
        else if (a === "Markdown to HTML") download(new Blob(["<html><body>" + mdToHtml(text) + "</body></html>"], { type: "text/html" }), base(file.name) + ".html");
        else if (a === "Uppercase") download(new Blob([text.toUpperCase()]), file.name);
        else if (a === "Lowercase") download(new Blob([text.toLowerCase()]), file.name);
        else if (a === "Remove duplicate lines") download(new Blob([dedupe(text)]), file.name);
        else if (a.includes("to PDF")) await textPdf(text);
        else if (a === "Word count") { const wc = wordCount(text); setOut(`${wc.words} words · ${wc.lines} lines · ${wc.chars} chars`); return; }
        setOut("Done"); return;
      }
      if (kind === "video" && a === "Extract thumbnail") { const v = document.createElement("video"); v.src = preview; v.muted = true; await v.play().catch(() => {}); v.currentTime = Math.min(1, v.duration / 2 || 0); await new Promise(r => v.onseeked = r); const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext("2d")!.drawImage(v, 0, 0); return saveCanvas(c, "image/png", base(file.name) + "-thumb.png"); }
      if (kind === "audio" && a === "Waveform peaks") { const ctx = new AudioContext(); const buf = await ctx.decodeAudioData(await file.arrayBuffer()); const d = buf.getChannelData(0); const peaks: number[] = []; const step = Math.floor(d.length / 50); for (let i = 0; i < 50; i++) { let m = 0; for (let j = 0; j < step; j += 100) m = Math.max(m, Math.abs(d[i * step + j] || 0)); peaks.push(+m.toFixed(2)); } setOut("Peaks: " + peaks.map(p => "▁▂▃▄▅▆▇█"[Math.min(7, Math.floor(p * 8))]).join("")); return; }
      // image actions
      if (a === "Make PDF") return imagePdf();
      if (a === "Base64") { const r = new FileReader(); r.onload = () => { navigator.clipboard.writeText(r.result as string); setOut("Base64 copied to clipboard (" + fmtSize((r.result as string).length) + ")"); }; r.readAsDataURL(file); return; }
      if (a === "Color palette") { const c = await canvasFromImage(); const ctx = c!.getContext("2d")!; const d = ctx.getImageData(0, 0, c!.width, c!.height).data; const counts = new Map<string, number>(); for (let i = 0; i < d.length; i += 400) { const hex = "#" + [d[i], d[i+1], d[i+2]].map(v => v.toString(16).padStart(2, "0")).join(""); counts.set(hex, (counts.get(hex) || 0) + 1); } setPalette([...counts.entries()].sort((x, y) => y[1] - x[1]).slice(0, 8).map(x => x[0])); setOut("Top colors extracted"); return; }
      if (a === "Convert") { const fmt = (document.getElementById("fmt") as HTMLSelectElement).value; return saveCanvas(await canvasFromImage(), fmt, undefined, quality / 100); }
      if (a === "Compress" || a === "Strip metadata") return saveCanvas(await canvasFromImage(), "image/jpeg", base(file.name) + "-compressed.jpg", quality / 100);
      if (a === "Resize") return saveCanvas(await canvasFromImage((c, ctx, img) => { c.width = w; c.height = h; ctx.drawImage(img, 0, 0, w, h); }));
      if (a === "Rotate / Flip") return saveCanvas(await canvasFromImage((c, ctx, img) => { c.width = img.height; c.height = img.width; ctx.translate(c.width / 2, c.height / 2); ctx.rotate(Math.PI / 2); ctx.drawImage(img, -img.width / 2, -img.height / 2); }));
      if (a === "Crop") { const ratio = parseFloat((document.getElementById("ratio") as HTMLSelectElement).value); return saveCanvas(await canvasFromImage((c, ctx, img) => { let cw = img.width, ch = img.width / ratio; if (ch > img.height) { ch = img.height; cw = img.height * ratio; } c.width = cw; c.height = ch; ctx.drawImage(img, (img.width - cw) / 2, (img.height - ch) / 2, cw, ch, 0, 0, cw, ch); })); }
      if (a === "Filters") { const f = (document.getElementById("filter") as HTMLSelectElement).value; return saveCanvas(await canvasFromImage((c, ctx, img) => { ctx.filter = `${f} brightness(${bright}%) contrast(${contrast}%) blur(${blur}px)`; ctx.drawImage(img, 0, 0); })); }
      if (a === "Remove background") { const c = await canvasFromImage(); const ctx = c!.getContext("2d")!; const id = ctx.getImageData(0, 0, c!.width, c!.height); const d = id.data; const [r0, g0, b0] = [d[0], d[1], d[2]]; for (let i = 0; i < d.length; i += 4) { if (Math.abs(d[i]-r0) < tol && Math.abs(d[i+1]-g0) < tol && Math.abs(d[i+2]-b0) < tol) d[i+3] = 0; } ctx.putImageData(id, 0, 0); return saveCanvas(c, "image/png", base(file.name) + "-nobg.png"); }
      if (a === "Watermark") return saveCanvas(await canvasFromImage((c, ctx, img) => { ctx.drawImage(img, 0, 0); ctx.font = `bold ${Math.max(24, img.width / 18)}px sans-serif`; ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillText(wm, 24, img.height - 24); }));
      if (a === "Rounded corners") return saveCanvas(await canvasFromImage((c, ctx, img) => { const r = Math.min(img.width, img.height) / 8; ctx.beginPath(); ctx.roundRect(0, 0, img.width, img.height, r); ctx.clip(); ctx.drawImage(img, 0, 0); }));
      if (a === "Favicon") { for (const s of [16, 32, 64]) await saveCanvas(await canvasFromImage((c, ctx, img) => { c.width = s; c.height = s; ctx.drawImage(img, 0, 0, s, s); }), "image/png", `favicon-${s}.png`); setOut("Downloaded favicon 16/32/64"); return; }
      setOut("Done");
    } catch (e: any) { setOut("Error: " + e.message); }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-4xl font-black">📁 FileForge <span className="text-sky-400">Smart File Studio</span></h1>
      <p className="mt-2 text-slate-300">Drop <b>any file</b> — FileForge detects what it is and shows only the actions that make sense for it. Everything runs locally in your browser. No uploads, no sign-up.</p>

      <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        className={`mt-6 cursor-pointer rounded-3xl border-2 border-dashed p-10 text-center transition ${drag ? "border-sky-400 bg-sky-400/10" : "border-slate-600 hover:border-sky-500"}`}>
        <div className="text-5xl">⬆️</div>
        <p className="mt-2 font-bold">Drag & drop any file here, or tap to browse</p>
        <p className="text-sm text-slate-400">Image · PDF · Text · CSV · JSON · Audio · Video · ZIP — select multiple images/PDFs to merge them into one PDF</p>
        <input ref={input} type="file" multiple className="hidden" onChange={e => e.target.files && handle(e.target.files)} />
      </div>

      {file && (
        <section className="mt-6 grid gap-6 md:grid-cols-[1fr_1.4fr]">
          <div className="rounded-3xl bg-slate-900 p-5">
            <h2 className="break-all font-bold">{file.name}{extra.length ? ` +${extra.length} more` : ""}</h2>
            {kind === "image" && preview && <img src={preview} alt="" className="mt-3 max-h-64 w-full rounded-xl object-contain bg-[repeating-conic-gradient(#1e293b_0_25%,#0f172a_0_50%)] bg-[length:20px_20px]" />}
            {kind === "video" && preview && <video src={preview} controls className="mt-3 max-h-64 w-full rounded-xl" />}
            {kind === "audio" && preview && <audio src={preview} controls className="mt-3 w-full" />}
            {text && <pre className="mt-3 max-h-48 overflow-auto rounded-xl bg-black/40 p-3 text-xs">{text.slice(0, 1200)}</pre>}
            <ul className="mt-3 space-y-1 text-sm text-slate-300">{info.map(i => <li key={i}>• {i}</li>)}</ul>
            {palette.length > 0 && <div className="mt-3 flex gap-2">{palette.map(p => <button key={p} title={p} onClick={() => navigator.clipboard.writeText(p)} className="h-10 w-10 rounded-lg border border-white/20" style={{ background: p }} />)}</div>}
          </div>

          <div className="rounded-3xl bg-slate-900 p-5">
            <h2 className="font-bold">What do you want to do with this {kind}?</h2>
            {kind === "image" && (
              <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                <label>Convert to <select id="fmt" className="w-full rounded bg-slate-800 p-2"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>
                <label>Crop ratio <select id="ratio" className="w-full rounded bg-slate-800 p-2"><option value="1">Square 1:1</option><option value="1.777">16:9</option><option value="1.333">4:3</option><option value="0.5625">Story 9:16</option></select></label>
                <label>Filter <select id="filter" className="w-full rounded bg-slate-800 p-2"><option value="">None</option><option value="grayscale(1)">Grayscale</option><option value="sepia(1)">Sepia</option><option value="invert(1)">Invert</option><option value="saturate(2)">Vivid</option></select></label>
                <label>Watermark text <input value={wm} onChange={e => setWm(e.target.value)} className="w-full rounded bg-slate-800 p-2" /></label>
                <label>Quality {quality}% <input type="range" min={10} max={100} value={quality} onChange={e => setQuality(+e.target.value)} className="w-full" /></label>
                <label>BG tolerance {tol} <input type="range" min={5} max={120} value={tol} onChange={e => setTol(+e.target.value)} className="w-full" /></label>
                <label>Width <input type="number" value={w} onChange={e => setW(+e.target.value)} className="w-full rounded bg-slate-800 p-2" /></label>
                <label>Height <input type="number" value={h} onChange={e => setH(+e.target.value)} className="w-full rounded bg-slate-800 p-2" /></label>
                <label>Brightness {bright}% <input type="range" min={30} max={200} value={bright} onChange={e => setBright(+e.target.value)} className="w-full" /></label>
                <label>Contrast {contrast}% <input type="range" min={30} max={200} value={contrast} onChange={e => setContrast(+e.target.value)} className="w-full" /></label>
                <label>Blur {blur}px <input type="range" min={0} max={10} value={blur} onChange={e => setBlur(+e.target.value)} className="w-full" /></label>
              </div>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {actionsFor(kind).map(a => <button key={a} onClick={() => act(a)} className="rounded-xl bg-sky-600 px-3 py-3 text-sm font-bold hover:bg-sky-500">{a}</button>)}
            </div>
            {kind === "image" && <p className="mt-3 text-xs text-slate-400">Background removal works best on plain/solid backgrounds (it removes the corner color). For photos with busy backgrounds results will be rough — honest label, no fake AI claim.</p>}
            {out && <p className="mt-4 break-all rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">{out}</p>}
          </div>
        </section>
      )}
      <footer className="mt-10 text-center text-xs text-slate-500">🔒 100% private — files never leave your device. Built by Dilawar Ayaz · Next.js + TypeScript</footer>
    </main>
  );
}
