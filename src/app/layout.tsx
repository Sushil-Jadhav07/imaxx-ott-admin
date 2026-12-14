import type { Metadata } from "next";
import "@fontsource/bebas-neue/400.css";
import "@fontsource-variable/inter/index.css";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { Shell } from "@/components/Shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "IMAXX Admin", template: "%s | IMAXX Admin" }, description: "IMAXX TV admin dashboard (demo)." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-bg text-text antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-md focus:bg-amber focus:px-3 focus:py-2 focus:text-black">Skip to content</a>
        <Providers><Shell>{children}</Shell></Providers>
      </body>
    </html>
  );
}
