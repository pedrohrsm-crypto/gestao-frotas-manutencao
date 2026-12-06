import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { dataHora } from "@/lib/formato";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { Campo, CampoSelecao } from "@/components/ui/Campo";
import { Tabela, type Coluna } from "@/components/ui/Tabela";
import {
  ACOES_AUDITORIA,
  lerFiltrosAuditoria,
  listarAuditoria,
  opcoesDeFiltroDaAuditoria,
  type FiltrosAuditoria,
} from "@/lib/relatorios/auditoria";
import { ROTULO_ACAO } from "./rotulos";
import estilos from "./auditoria.module.css";

const SECAO = secao("/auditoria");

export const metadata: Metadata = { title: SECAO.rotulo };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

function consulta(filtros: FiltrosAuditoria, pagina: number): string {
  const q = new URLSearchParams();
  if (filtros.entidade) q.set("entidade", filtros.entidade);
  if (filtros.acao) q.set("acao", filtros.acao);
  if (filtros.usuarioId) q.set("usuario", filtros.usuarioId);
  if (filtros.de) q.set("de", filtros.de);
  if (filtros.ate) q.set("ate", filtros.ate);
  if (pagina > 1) q.set("pagina", String(pagina));
  return q.size > 0 ? `?${q.toString()}` : "";
}

export default async function Pagina({ searchParams }: { searchParams: Parametros }) {
  const { usuario, permitido } = await acessoALeitura("auditoria");
  if (!permitido) return <SemPermissao />;

  const { filtros, erro } = lerFiltrosAuditoria(await searchParams);
  const [resultado, opcoes] = await Promise.all([
    listarAuditoria(prisma, usuario, filtros),
    opcoesDeFiltroDaAuditoria(prisma),
  ]);
  if (!resultado) return <SemPermissao />;

  type Linha = (typeof resultado.registros)[number];
  const colunas: readonly Coluna<Linha>[] = [
    { chave: "quando", titulo: "Quando", celula: (r) => dataHora(r.criadoEm) },
    { chave: "usuario", titulo: "Usuário", celula: (r) => r.usuario.nome },
    { chave: "acao", titulo: "Ação", celula: (r) => ROTULO_ACAO[r.acao] },
    { chave: "entidade", titulo: "Entidade", celula: (r) => <span><span className="mono">{r.entidade}</span> · <span className="mono mono-literal">{r.entidadeId}</span></span> },
    {
      chave: "detalhe",
      titulo: "Detalhe",
      celula: (r) => <Link href={`/auditoria/${r.id}`}>Ver antes e depois</Link>,
    },
  ];

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>

      <form method="get" className={estilos.filtros} role="search" aria-label="Filtros da auditoria">
        <CampoSelecao
          nome="entidade"
          rotulo="Entidade"
          opcaoVazia="Todas as entidades"
          defaultValue={filtros.entidade ?? ""}
          opcoes={opcoes.entidades.map((e) => ({ valor: e, rotulo: e }))}
        />
        <CampoSelecao
          nome="acao"
          rotulo="Ação"
          opcaoVazia="Todas as ações"
          defaultValue={filtros.acao ?? ""}
          opcoes={ACOES_AUDITORIA.map((a) => ({ valor: a, rotulo: ROTULO_ACAO[a] }))}
        />
        <CampoSelecao
          nome="usuario"
          rotulo="Usuário"
          opcaoVazia="Todos os usuários"
          defaultValue={filtros.usuarioId ?? ""}
          opcoes={opcoes.usuarios.map((u) => ({ valor: u.id, rotulo: u.nome }))}
        />
        <Campo nome="de" rotulo="De" type="date" defaultValue={filtros.de ?? ""} />
        <Campo nome="ate" rotulo="Até" type="date" defaultValue={filtros.ate ?? ""} />
        <div className="filtros__acoes">
          <button type="submit" className="botao botao--primario">
            Filtrar
          </button>
          <Link href="/auditoria" className="botao botao--secundario">
            Limpar
          </Link>
        </div>
      </form>

      {erro ? (
        <p className="aviso aviso--erro" role="alert">
          {erro}
        </p>
      ) : null}

      <Tabela
        legenda={`${resultado.total} ${resultado.total === 1 ? "registro" : "registros"} · página ${resultado.pagina} de ${resultado.totalPaginas}`}
        colunas={colunas}
        linhas={resultado.registros}
        chaveDaLinha={(r) => r.id}
        vazio="Nenhum registro de auditoria para este filtro."
      />

      <nav className={estilos.paginacao} aria-label="Paginação">
        {resultado.pagina > 1 ? (
          <Link className="botao botao--secundario" href={`/auditoria${consulta(filtros, resultado.pagina - 1)}`}>
            Página anterior
          </Link>
        ) : (
          <span />
        )}
        {resultado.pagina < resultado.totalPaginas ? (
          <Link className="botao botao--secundario" href={`/auditoria${consulta(filtros, resultado.pagina + 1)}`}>
            Próxima página
          </Link>
        ) : null}
      </nav>
    </section>
  );
}
