import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AFORO — Reservas y compradores automáticos",
  description:
    "AFORO. Una demostración de reservas para un concierto ficticio: elige asientos o lanza compradores automáticos que compiten por la misma sala.",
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
