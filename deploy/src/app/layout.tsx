import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "./providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://fichr-ai.vercel.app"),
  title: {
    default: "Fichr AI — Fikirden Aksiyona",
    template: "%s · Fichr AI",
  },
  description:
    "Fichr AI: fikirlerini yakala, yapay zeka ile analiz et, canlı web araştırmasıyla doğrula ve aksiyon planına dönüştür. Fikirden aksiyona.",
  keywords: [
    "fikir",
    "beyin fırtınası",
    "yapay zeka",
    "fikir doğrulama",
    "iş planı",
    "startup",
  ],
  authors: [{ name: "Fichr AI" }],
  icons: {
    icon: "/fichr-logo.png",
  },
  openGraph: {
    title: "Fichr AI — Fikirden Aksiyona",
    description:
      "Fikrinin kıvılcımını aksiyona dönüştür: AI analiz, canlı araştırma ve aksiyon planı.",
    siteName: "Fichr AI",
    type: "website",
    images: [
      {
        url: "/fichr-hero.png",
        width: 1344,
        height: 768,
        alt: "Fichr AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fichr AI — Fikirden Aksiyona",
    description:
      "Fikrinin kıvılcımını aksiyona dönüştür: AI analiz, canlı araştırma ve aksiyon planı.",
    images: ["/fichr-hero.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
