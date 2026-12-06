import type { Metadata } from "next";
import Link from "next/link";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { listarPecas } from "@/lib/cadastros/pecas";
import { OPCOES_SITUACAO, parametro, situacaoDoFiltro } from "@/lib/cadastros/opcoes";
import { moeda } from "@/lib/formato";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela } from "@/components/ui/Tabela";
import { BotaoAcao } from "@/components/cadastros/BotaoAcao";
import { FiltrosLista } from "@/components/cadastros/FiltrosLista";
import { mudarSituacaoPeca } from "./acoes";

const SECAO = secao("/pecas");

export const metadata: Metadata = { title: SECAO.rotulo };

export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { usuario, permitido } = await acessoALeitura("peca");
  if (!permitido) return <SemPermissao />;

  const consulta = await searchParams;
  const situacao = parametro(consulta.situacao);
  const busca = parametro(consulta.q);
  const registros = await listarPecas(prisma, usuario, { ativo: situacaoDoFiltro(situacao), busca });
  const edita = podeAlgum(usuario, "editar", "peca");
  const desativa = podeAlgum(usuario, "desativar", "peca");

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>
      {podeAlgum(usuario, "criar", "peca") ? (
        <div className="filtros__acoes">
          <Link href="/pecas/novo" className="botao botao--primario">
            Nova peça
          </Link>
        </div>
      ) : null}
      <FiltrosLista
        busca={busca}
        rotuloBusca="Buscar por código ou nome"
        limparHref="/pecas"
        selecoes={[{ nome: "situacao", rotulo: "Situação", todos: "Todas", valor: situacao, opcoes: OPCOES_SITUACAO }]}
      />
      <Tabela
        legenda={`Peças (${registros.length})`}
        linhas={registros}
        chaveDaLinha={(r) => r.id}
        vazio="Nenhum registro encontrado com esses filtros."
        colunas={[
          { chave: "codigo", titulo: "Código", celula: (r) => <span className="mono">{r.codigo}</span> },
          { chave: "nome", titulo: "Nome", celula: (r) => r.nome },
          { chave: "preco", titulo: "Preço", alinhamento: "direita", celula: (r) => moeda(r.precoCentavos) },
          { chave: "situacao", titulo: "Situação", celula: (r) => <SeloEstado tipo="ativo" ativo={r.ativo} /> },
          {
            chave: "acoes",
            titulo: "Ações",
            celula: (r) => (
              <span className="filtros__acoes">
                {edita ? <Link href={`/pecas/${r.id}/editar`}>Editar</Link> : null}
                {desativa && r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoPeca.bind(null, r.id, "desativar")} rotulo="Desativar" variante="perigo" pequeno />
                ) : null}
                {edita && !r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoPeca.bind(null, r.id, "reativar")} rotulo="Reativar" pequeno />
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </section>
  );
}
