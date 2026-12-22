import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";
import "./globals.css";

const font = Inter({ subsets: ["latin"] });

const display = Instrument_Serif({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-serif-display" });

export const metadata: Metadata = {
  title: "Bharat Voice Agent",
  description: "AI-Powered Multilingual Government Scheme Discovery Assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${font.className} ${display.variable}`}>{children}</body>
    </html>
  );
}