import type { ReactNode } from "react";

/** Cartão de ficha: cabeçalho com o ID em mono (ex.: "OS-0031") e, à direita, o chip de estado. */
export function CartaoFicha({
  id,
  estado,
  titulo,
  children,
}: {
  id: string;
  estado?: ReactNode;
  titulo?: string;
  children: ReactNode;
}) {
  return (
    <article className="cartao">
      <header className="cartao__cabecalho">
        <span className="cartao__id">{id}</span>
        {estado}
      </header>
      {titulo ? <h3>{titulo}</h3> : null}
      {children}
    </article>
  );
}
