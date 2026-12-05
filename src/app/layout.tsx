import "./globals.css";
import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Wonder Tea · Faça seu pedido",
  description: "Chás artesanais cristalizados em formatos encantadores. Peça pelo site.",
};
// viewportFit "cover": o fundo dourado/rosa estende-se sob a barra de status do iPhone (o conteúdo respeita a área segura).
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f5e2c0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: `try{var h=location.hash.indexOf("#passo")===0;var c=sessionStorage.getItem("wt-cover-v1");document.documentElement.dataset.cover=(h||c||location.pathname!=="/")?"off":"on"}catch(e){document.documentElement.dataset.cover="on"}` }} />
        {children}
      </body>
    </html>
  );
}
