import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

const DESCRIPCION =
  "AFORO. Una demostración de reservas para un concierto ficticio: elige asientos o lanza compradores automáticos que compiten por la misma sala.";

export const metadata: Metadata = {
  // Las demás rutas sólo ponen su nombre; la plantilla añade la marca.
  title: {
    default: "AFORO — Reservas y compradores automáticos",
    template: "%s · AFORO",
  },
  description: DESCRIPCION,
  applicationName: "AFORO",
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "AFORO",
    title: "AFORO — Reservas y compradores automáticos",
    description: DESCRIPCION,
  },
};

export const viewport: Viewport = {
  themeColor: "#fafaf7",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
