import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "FileForge — Smart File Studio", description: "Drop any file. FileForge detects its type and shows only the actions that make sense: convert, compress, resize, remove background, make PDF, extract text and more. 100% local, no uploads." };
export default function RootLayout({ children }: { children: React.ReactNode }) { return (<html lang="en"><body className="bg-[#070b14] text-slate-100 antialiased">{children}</body></html>); }
