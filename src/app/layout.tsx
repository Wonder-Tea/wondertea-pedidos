import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Wonder Tea · Faça seu pedido",
  description: "Chás artesanais cristalizados em formatos encantadores. Peça pelo site.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#c08a2e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
