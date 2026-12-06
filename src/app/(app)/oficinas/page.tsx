import type { Metadata } from "next";
import Link from "next/link";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { listarOficinas } from "@/lib/cadastros/oficinas";
import { OPCOES_SITUACAO, parametro, situacaoDoFiltro } from "@/lib/cadastros/opcoes";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela } from "@/components/ui/Tabela";
import { BotaoAcao } from "@/components/cadastros/BotaoAcao";
import { FiltrosLista } from "@/components/cadastros/FiltrosLista";
import { mudarSituacaoOficina } from "./acoes";

const SECAO = secao("/oficinas");

export const metadata: Metadata = { title: SECAO.rotulo };

export default async function Pagina({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { usuario, permitido } = await acessoALeitura("oficina");
  if (!permitido) return <SemPermissao />;

  const consulta = await searchParams;
  const situacao = parametro(consulta.situacao);
  const busca = parametro(consulta.q);
  const registros = await listarOficinas(prisma, usuario, { ativo: situacaoDoFiltro(situacao), busca });
  const edita = podeAlgum(usuario, "editar", "oficina");
  const desativa = podeAlgum(usuario, "desativar", "oficina");

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>
      {podeAlgum(usuario, "criar", "oficina") ? (
        <div className="filtros__acoes">
          <Link href="/oficinas/novo" className="botao botao--primario">
            Nova oficina
          </Link>
        </div>
      ) : null}
      <FiltrosLista
        busca={busca}
        rotuloBusca="Buscar por nome, CNPJ ou cidade"
        limparHref="/oficinas"
        selecoes={[{ nome: "situacao", rotulo: "Situação", todos: "Todas", valor: situacao, opcoes: OPCOES_SITUACAO }]}
      />
      <Tabela
        legenda={`Oficinas (${registros.length})`}
        linhas={registros}
        chaveDaLinha={(r) => r.id}
        vazio="Nenhum registro encontrado com esses filtros."
        colunas={[
          { chave: "nome", titulo: "Nome", celula: (r) => r.nome },
          { chave: "cnpj", titulo: "CNPJ", celula: (r) => <span className="mono">{r.cnpj}</span> },
          { chave: "cidade", titulo: "Cidade", celula: (r) => r.cidade },
          { chave: "telefone", titulo: "Telefone", celula: (r) => r.telefone },
          { chave: "situacao", titulo: "Situação", celula: (r) => <SeloEstado tipo="ativo" ativo={r.ativo} /> },
          {
            chave: "acoes",
            titulo: "Ações",
            celula: (r) => (
              <span className="filtros__acoes">
                {edita ? <Link href={`/oficinas/${r.id}/editar`}>Editar</Link> : null}
                {desativa && r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoOficina.bind(null, r.id, "desativar")} rotulo="Desativar" variante="perigo" pequeno />
                ) : null}
                {edita && !r.ativo ? (
                  <BotaoAcao acao={mudarSituacaoOficina.bind(null, r.id, "reativar")} rotulo="Reativar" pequeno />
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </section>
  );
}
