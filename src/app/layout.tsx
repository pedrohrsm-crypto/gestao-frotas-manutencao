import type { Metadata } from "next";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./globals.css";
import { SCRIPT_TEMA_INICIAL } from "@/components/ui/tema";

export const metadata: Metadata = {
  title: { default: "Frota+ Manutenção", template: "%s · Frota+ Manutenção" },
  description: "Gestão de frota e manutenção — MVP de demonstração com dados fictícios.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Define o tema antes da primeira pintura, para a página não piscar. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA_INICIAL }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
