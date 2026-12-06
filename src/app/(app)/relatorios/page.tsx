import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { Campo, CampoSelecao } from "@/components/ui/Campo";
import { Tabela, type Coluna } from "@/components/ui/Tabela";
import { lerFiltros } from "@/lib/relatorios/filtros";
import { manutencoesParaRelatorio, unidadesParaFiltro } from "@/lib/relatorios/consultas";
import { IDS_RELATORIO, montarRelatorio } from "@/lib/relatorios/montar";
import estilos from "./relatorios.module.css";

const SECAO = secao("/relatorios");

export const metadata: Metadata = { title: SECAO.rotulo };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

export default async function Pagina({ searchParams }: { searchParams: Parametros }) {
  const { usuario, permitido } = await acessoALeitura("relatorio");
  if (!permitido) return <SemPermissao />;

  const parametros = await searchParams;
  const lidos = lerFiltros(usuario, parametros);
  const unidades = usuario.perfil === "ADMIN" ? await unidadesParaFiltro(prisma) : [];

  const filtros = lidos.ok ? lidos.filtros : null;
  const manutencoes = filtros ? await manutencoesParaRelatorio(prisma, usuario, filtros) : [];

  // Os mesmos filtros vão para o link do CSV (a rota os lê de novo e confere o perfil).
  const consulta = new URLSearchParams();
  if (filtros?.deTexto) consulta.set("de", filtros.deTexto);
  if (filtros?.ateTexto) consulta.set("ate", filtros.ateTexto);
  if (usuario.perfil === "ADMIN" && filtros?.unidadeId) consulta.set("unidade", filtros.unidadeId);
  const sufixo = consulta.size > 0 ? `?${consulta.toString()}` : "";

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>

      <form method="get" className={estilos.periodo} role="search" aria-label="Filtros do relatório">
        <Campo nome="de" rotulo="De" type="date" defaultValue={filtros?.deTexto ?? ""} />
        <Campo nome="ate" rotulo="Até" type="date" defaultValue={filtros?.ateTexto ?? ""} />
        {usuario.perfil === "ADMIN" ? (
          <CampoSelecao
            nome="unidade"
            rotulo="Unidade"
            opcaoVazia="Todas as unidades"
            defaultValue={filtros?.unidadeId ?? ""}
            opcoes={unidades.map((u) => ({ valor: u.id, rotulo: u.nome }))}
          />
        ) : null}
        <div className="filtros__acoes">
          <button type="submit" className="botao botao--primario">
            Filtrar
          </button>
          <Link href="/relatorios" className="botao botao--secundario">
            Limpar
          </Link>
        </div>
      </form>

      {!lidos.ok ? (
        <p className="aviso aviso--erro" role="alert">
          {lidos.erro}
        </p>
      ) : (
        <>
          <div className={`cartao ${estilos.heroi}`}>
            <p className={estilos.heroiNumero} aria-hidden="true">
              {manutencoes.length}
            </p>
            <p className={estilos.heroiTexto}>
              {usuario.perfil === "GESTOR" ? "Dados da sua unidade. " : ""}
              {manutencoes.length} {manutencoes.length === 1 ? "manutenção aberta" : "manutenções abertas"} no período.
            </p>
          </div>
          {IDS_RELATORIO.map((id) => {
            const relatorio = montarRelatorio(id, manutencoes, "tela");
            const colunas: Coluna<string[]>[] = relatorio.cabecalho.map((titulo, i) => ({
              chave: String(i),
              titulo,
              alinhamento: relatorio.numerica[i] ? "direita" : "esquerda",
              celula: (linha) => linha[i],
            }));
            return (
              <section key={id} className={`cartao ${estilos.relatorio}`} aria-labelledby={`rel-${id}`}>
                <div className={estilos.cabecalhoDoRelatorio}>
                  <h2 id={`rel-${id}`}>{relatorio.titulo}</h2>
                  <a
                    className="botao botao--secundario"
                    href={`/relatorios/${id}/csv${sufixo}`}
                    aria-label={`Exportar CSV: ${relatorio.titulo}`}
                  >
                    Exportar CSV
                  </a>
                </div>
                <p className={`texto-suave ${estilos.descricao}`}>{relatorio.descricao}</p>
                <Tabela
                  legenda={relatorio.titulo}
                  colunas={colunas}
                  linhas={relatorio.linhas}
                  chaveDaLinha={(linha) => linha.join("|")}
                  vazio="Nenhum dado para este período."
                />
              </section>
            );
          })}
        </>
      )}
    </section>
  );
}
