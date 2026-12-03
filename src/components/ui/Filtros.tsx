import Link from "next/link";
import { CampoSelecao, type Opcao } from "./Campo";

export type FiltroSelecao = {
  nome: string;
  rotulo: string;
  opcoes: readonly Opcao[];
  /** Valor atual (vindo de `searchParams`). */
  valor?: string;
  /** Rótulo da opção "sem filtro". */
  todos?: string;
};

/**
 * Filtros de lista por GET (`?unidade=...&estado=...`): o servidor lê `searchParams`,
 * então o filtro funciona sem JavaScript e o link pode ser compartilhado.
 */
export function Filtros({ campos, limparHref }: { campos: readonly FiltroSelecao[]; limparHref: string }) {
  return (
    <form method="get" className="filtros" role="search" aria-label="Filtros">
      {campos.map((campo) => (
        <CampoSelecao
          key={campo.nome}
          nome={campo.nome}
          rotulo={campo.rotulo}
          opcoes={campo.opcoes}
          opcaoVazia={campo.todos ?? "Todos"}
          defaultValue={campo.valor ?? ""}
        />
      ))}
      <div className="filtros__acoes">
        <button type="submit" className="botao botao--primario">
          Filtrar
        </button>
        <Link href={limparHref} className="botao botao--secundario">
          Limpar
        </Link>
      </div>
    </form>
  );
}
