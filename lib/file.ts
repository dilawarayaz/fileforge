export type Kind = "image"|"pdf"|"text"|"csv"|"json"|"markdown"|"audio"|"video"|"zip"|"other";
export function detectKind(name:string, mime:string, bytes:Uint8Array):Kind{
 const ext=name.split(".").pop()?.toLowerCase()||"";
 const hex=[...bytes.slice(0,12)].map(b=>b.toString(16).padStart(2,"0")).join("");
 if(hex.startsWith("89504e47")||hex.startsWith("ffd8ff")||hex.startsWith("474946")||hex.startsWith("424d")||(hex.startsWith("52494646")&&hex.slice(16,24)==="57454250"))return"image";
 if(hex.startsWith("25504446"))return"pdf";
 if(hex.startsWith("504b0304"))return"zip";
 if(hex.startsWith("494433")||hex.startsWith("fffb")||hex.startsWith("4f676753")||hex.startsWith("664c6143"))return"audio";
 if(hex.slice(8,16)==="66747970"||hex.startsWith("1a45dfa3"))return"video";
 if(ext==="svg"||mime.startsWith("image/"))return"image";
 if(ext==="pdf"||mime==="application/pdf")return"pdf";
 if(ext==="csv")return"csv"; if(ext==="json")return"json"; if(ext==="md"||ext==="markdown")return"markdown";
 if(["txt","log","xml","html","css","js","ts","py","java","c","cpp"].includes(ext)||mime.startsWith("text/"))return"text";
 if(mime.startsWith("audio/"))return"audio"; if(mime.startsWith("video/"))return"video";
 if(["zip","rar","7z","tar","gz"].includes(ext))return"zip";
 return"other";
}
export const fmtSize=(n:number)=>n<1024?n+" B":n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB";
export function csvToJson(csv:string){const lines=csv.trim().split(/\r?\n/);const head=lines[0].split(",").map(s=>s.trim());return lines.slice(1).map(l=>{const v=l.split(",");const o:any={};head.forEach((h,i)=>o[h]=(v[i]||"").trim());return o})}
export function mdToHtml(md:string){return md.replace(/^### (.*)$/gm,"<h3>$1</h3>").replace(/^## (.*)$/gm,"<h2>$1</h2>").replace(/^# (.*)$/gm,"<h1>$1</h1>").replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\n\n/g,"</p><p>")}
export const dedupe=(t:string)=>[...new Set(t.split(/\r?\n/))].join("\n");
export const wordCount=(t:string)=>({words:t.trim()?t.trim().split(/\s+/).length:0,lines:t.split(/\r?\n/).length,chars:t.length});
export function actionsFor(k:Kind):string[]{return{
 image:["Convert","Compress","Resize","Rotate / Flip","Crop","Filters","Remove background","Make PDF","Watermark","Rounded corners","Favicon","Base64","Color palette","Strip metadata"],
 pdf:["Page count","Extract text","PDF pages to images","Merge PDFs","Hash"],
 text:["Word count","Text to PDF","Uppercase","Lowercase","Remove duplicate lines","Hash"],
 csv:["CSV to JSON","Word count","Hash"],json:["Format JSON","Minify JSON","Hash"],markdown:["Markdown to HTML","Markdown to PDF","Word count"],
 audio:["Duration","Waveform peaks","Hash"],video:["Duration","Extract thumbnail","Hash"],zip:["Hash","Rename download"],other:["Hash","Rename download"]}[k]}
