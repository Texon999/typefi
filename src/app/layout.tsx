import type { Metadata } from "next";
import { VT323 } from "next/font/google";
import type { ReactNode } from "react";
import "@/app/globals.css";

const pixelFont = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-pixel",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Typefi",
  description: "Practica mecanografía con frases para pensar y un cielo que reacciona a cada palabra.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="es">
      <body className={pixelFont.variable}>{children}</body>
    </html>
  );
}
