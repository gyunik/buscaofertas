import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "BuscaOfertas Tech — Radar de Descuentos Reales en Argentina",
  description:
    "Comparador de ofertas reales de tecnología y gaming en Mercado Libre, Frávega, On City, Cetrogar, Samsung y Motorola.",
  icons: {
    icon: "/logo.jpg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#ededed] text-[#333333]">
        {children}
      </body>
    </html>
  );
}
