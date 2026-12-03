import Link from "next/link";
import { Campo, CampoSelecao, type Opcao } from "@/components/ui/Campo";

export type FiltroDeLista = { nome: string; rotulo: string; opcoes: readonly Opcao[]; valor: string; todos: string };

/** Busca por texto + filtros de seleção por GET (query string): funciona sem JavaScript e o link é compartilhável. */
export function FiltrosLista({
  busca,
  rotuloBusca,
  selecoes,
  limparHref,
}: {
  busca: string;
  rotuloBusca: string;
  selecoes: readonly FiltroDeLista[];
  limparHref: string;
}) {
  return (
    <form method="get" className="filtros" role="search" aria-label="Filtros">
      <Campo nome="q" rotulo={rotuloBusca} type="search" defaultValue={busca} autoComplete="off" />
      {selecoes.map((s) => (
        <CampoSelecao key={s.nome} nome={s.nome} rotulo={s.rotulo} opcoes={s.opcoes} opcaoVazia={s.todos} defaultValue={s.valor} />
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
