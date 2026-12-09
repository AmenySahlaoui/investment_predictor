import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "FinVision AI - Prédiction d'Investissement & Big Data",
  description: "Plateforme d'aide à la décision d'investissement propulsée par FinBERT, PySpark et PostgreSQL",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className="h-full antialiased dark">
      <body className="min-h-full flex flex-col font-sans bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
