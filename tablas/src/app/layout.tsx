import type { Metadata, Viewport } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { Pwa } from "@/components/Pwa";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
});

const sans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  title: "Tablas",
  description: "Tablas de trabajo para Android: tareas, contactos, inventario y lo que necesites.",
  applicationName: "Tablas",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Tablas",
    statusBarStyle: "default",
  },
  icons: { icon: "/favicon.svg", apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#c45c26",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <head>
        <meta property="og:title" content="Tablas" />
        <meta property="og:image" content="/og.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <link rel="manifest" href="/manifest.webmanifest" />
      </head>
      <body className={`${display.variable} ${sans.variable} antialiased`}>
        <Pwa />
        {children}
      </body>
    </html>
  );
}
