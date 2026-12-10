import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { getShop, shopColors } from "@/lib/shop";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Drop Brechó",
  description: "Sala da cliente para o drop: peças, palavra-chave e fila.",
};

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const shop = await getShop();

  return (
    <html lang="pt-BR">
      <body
        style={shopColors(shop)}
        className={`${outfit.variable} ${fraunces.variable} bg-shop-paper font-sans text-shop-ink antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
