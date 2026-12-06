"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { IconeSecao } from "./icones";
import { useMenu } from "./MenuContexto";

export type ItemNavegacao = { href: string; rotulo: string };

function ativo(caminho: string, href: string): boolean {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

/**
 * Barra lateral no desktop, gaveta no celular. Recebe do servidor só os itens que o perfil pode ver
 * (src/lib/navegacao.ts); `children` é o bloco do usuário (trocar de perfil, sair), fora da `<nav>`.
 */
export function Navegacao({ itens, children }: { itens: readonly ItemNavegacao[]; children?: ReactNode }) {
  const caminho = usePathname();
  const { aberto, fechar } = useMenu();
  const botaoFechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (aberto) botaoFechar.current?.focus();
  }, [aberto]);

  return (
    <>
      {aberto ? <button type="button" className="navegacao__fundo" aria-label="Fechar menu" onClick={fechar} tabIndex={-1} /> : null}
      <aside id="menu-lateral" className={aberto ? "navegacao navegacao--aberta" : "navegacao"}>
        <button ref={botaoFechar} type="button" className="botao-icone navegacao__fechar" aria-label="Fechar menu" onClick={fechar}>
          <X size={24} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <nav aria-label="Navegação principal">
          <ul className="navegacao__lista">
            {itens.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="navegacao__link"
                  aria-current={ativo(caminho, item.href) ? "page" : undefined}
                  onClick={fechar}
                >
                  <IconeSecao href={item.href} />
                  {item.rotulo}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {children}
      </aside>
    </>
  );
}
