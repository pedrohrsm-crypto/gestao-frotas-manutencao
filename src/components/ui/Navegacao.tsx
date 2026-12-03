"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type ItemNavegacao = { href: string; rotulo: string };

function ativo(caminho: string, href: string): boolean {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

/** Recebe do servidor só os itens que o perfil pode ver (src/lib/navegacao.ts). */
export function Navegacao({ itens }: { itens: readonly ItemNavegacao[] }) {
  const caminho = usePathname();
  return (
    <nav className="navegacao" aria-label="Navegação principal">
      <ul className="navegacao__lista">
        {itens.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="navegacao__link"
              aria-current={ativo(caminho, item.href) ? "page" : undefined}
            >
              {item.rotulo}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
