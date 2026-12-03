import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Frota+ Manutenção", template: "%s · Frota+ Manutenção" },
  description: "Gestão de frota e manutenção — MVP de demonstração com dados fictícios.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
