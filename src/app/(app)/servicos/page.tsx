import type { Metadata } from "next";
import Link from "next/link";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { listarServicos } from "@/lib/cadastros/servicos";
import { OPCOES_SITUACAO, parametro, situacaoDoFiltro } from "@/lib/cadastros/opcoes";
import { moeda } from "@/lib/formato";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela } from "@/components/ui/Tabela";
import { BotaoAcao } from "@/components/cadastros/BotaoAcao";
import { FiltrosLista } from "@/components/cadastros/FiltrosLista";
import { mudarSituacaoServico } from "./acoes";

const SECAO = secao("/servicos");

export const metadata: Metadata = { title: SECAO.rotulo };

export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { usuario, permitido } = await acessoALeitura("servico");
  if (!permitido) return <SemPermissao />;

  const consulta = await searchParams;
  const situacao = parametro(consulta.situacao);
  const busca = parametro(consulta.q);
  const registros = await listarServicos(prisma, usuario, { ativo: situacaoDoFiltro(situacao), busca });
  const edita = podeAlgum(usuario, "editar", "servico");
  const desativa = podeAlgum(usuario, "desativar", "servico");

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>
      {podeAlgum(usuario, "criar", "servico") ? (
        <div className="filtros__acoes">
          <Link href="/servicos/novo" className="botao botao--primario">
            Novo serviço
          </Link>
        </div>
      ) : null}
      <FiltrosLista
        busca={busca}
        rotuloBusca="Buscar por código ou nome"
        limparHref="/servicos"
        selecoes={[{ nome: "situacao", rotulo: "Situação", todos: "Todas", valor: situacao, opcoes: OPCOES_SITUACAO }]}
      />
      <Tabela
        legenda={`Serviços (${registros.length})`}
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
                {edita ? <Link href={`/servicos/${r.id}/editar`}>Editar</Link> : null}
                {desativa && r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoServico.bind(null, r.id, "desativar")} rotulo="Desativar" variante="perigo" pequeno />
                ) : null}
                {edita && !r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoServico.bind(null, r.id, "reativar")} rotulo="Reativar" pequeno />
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </section>
  );
}
