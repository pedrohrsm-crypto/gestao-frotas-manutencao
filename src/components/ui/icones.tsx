import {
  ChartColumn,
  ClipboardList,
  Cog,
  Hammer,
  LayoutDashboard,
  ScrollText,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const ICONES: Record<string, LucideIcon> = {
  "/": LayoutDashboard,
  "/veiculos": Truck,
  "/oficinas": Wrench,
  "/pecas": Cog,
  "/servicos": ClipboardList,
  "/manutencoes": Hammer,
  "/relatorios": ChartColumn,
  "/auditoria": ScrollText,
};

/** Ícone de linha (Lucide) de uma seção, pela rota. Decorativo: o texto sempre acompanha. */
export function IconeSecao({ href, tamanho = 20 }: { href: string; tamanho?: number }) {
  const Icone = ICONES[href] ?? LayoutDashboard;
  return <Icone size={tamanho} strokeWidth={1.75} aria-hidden="true" />;
}
