import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { podeAlgum } from "@/lib/permissoes";
import { data, placa } from "@/lib/formato";
import { listarManutencoes, type FiltrosLista } from "@/lib/manutencao/consultas";
import { PRIORIDADES } from "@/lib/manutencao/servico";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { Filtros } from "@/components/ui/Filtros";
import { ESTADOS_MANUTENCAO, SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela, type Coluna } from "@/components/ui/Tabela";
import { numeroDaOS } from "./numero-os";
import { ROTULO_PRIORIDADE, SeloPrioridade } from "./SeloPrioridade";
import estilos from "./manutencoes.module.css";
import type { EstadoManutencao, Prioridade } from "@/generated/prisma/enums";

const SECAO = secao("/manutencoes");

export const metadata: Metadata = { title: SECAO.rotulo };

type Parametros = Promise<Record<string, string | string[] | undefined>>;

function um(valor: string | string[] | undefined): string | undefined {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v === undefined || v === "" ? undefined : v;
}

export default async function Pagina({ searchParams }: { searchParams: Parametros }) {
  const { usuario, permitido } = await acessoALeitura("manutencao");
  if (!permitido) return <SemPermissao />;

  const parametros = await searchParams;
  const estadoBruto = um(parametros.estado);
  const prioridadeBruta = um(parametros.prioridade);
  const filtros: FiltrosLista = {};
  const estado = (Object.keys(ESTADOS_MANUTENCAO) as EstadoManutencao[]).find((e) => e === estadoBruto);
  if (estado) filtros.estado = estado;
  const prioridade = PRIORIDADES.find((p): p is Prioridade => p === prioridadeBruta);
  if (prioridade) filtros.prioridade = prioridade;
  const unidadeId = um(parametros.unidade);
  if (unidadeId) filtros.unidadeId = unidadeId;

  // Quem enxerga mais de uma unidade (administrador e oficina) ganha o filtro por unidade.
  const filtraPorUnidade = usuario.perfil === "ADMIN" || usuario.perfil === "OFICINA";
  const [manutencoes, unidades] = await Promise.all([
    listarManutencoes(prisma, usuario, filtros),
    filtraPorUnidade
      ? prisma.unidade.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } })
      : Promise.resolve([]),
  ]);

  type Linha = (typeof manutencoes)[number];
  const colunas: readonly Coluna<Linha>[] = [
    {
      chave: "os",
      titulo: "OS",
      celula: (m) => (
        <Link href={`/manutencoes/${m.id}`} className="mono">
          {numeroDaOS(m.id)}
        </Link>
      ),
    },
    {
      chave: "veiculo",
      titulo: "Veículo",
      celula: (m) => (
        <span>
          <span className="mono">{placa(m.veiculo.placa)}</span> · {m.veiculo.modelo}
        </span>
      ),
    },
    { chave: "descricao", titulo: "Descrição", celula: (m) => m.descricao },
    { chave: "prioridade", titulo: "Prioridade", celula: (m) => <SeloPrioridade prioridade={m.prioridade} /> },
    { chave: "estado", titulo: "Estado", celula: (m) => <SeloEstado tipo="manutencao" estado={m.estado} /> },
    { chave: "unidade", titulo: "Unidade", celula: (m) => m.veiculo.unidade.nome },
    { chave: "solicitante", titulo: "Solicitante", celula: (m) => m.solicitante.nome },
    { chave: "oficina", titulo: "Oficina", celula: (m) => m.oficina?.nome ?? "—" },
    { chave: "aberta", titulo: "Aberta em", celula: (m) => data(m.criadaEm) },
  ];

  return (
    <section className="pilha">
      <div className={estilos.cabecalho}>
        <h1>{SECAO.rotulo}</h1>
        {podeAlgum(usuario, "solicitar", "manutencao") ? (
          <Link href="/manutencoes/nova" className="botao botao--primario">
            Nova solicitação
          </Link>
        ) : null}
      </div>

      <Filtros
        limparHref="/manutencoes"
        campos={[
          {
            nome: "estado",
            rotulo: "Estado",
            todos: "Todos os estados",
            valor: filtros.estado,
            opcoes: Object.entries(ESTADOS_MANUTENCAO).map(([valor, { rotulo }]) => ({ valor, rotulo })),
          },
          {
            nome: "prioridade",
            rotulo: "Prioridade",
            todos: "Todas as prioridades",
            valor: filtros.prioridade,
            opcoes: PRIORIDADES.map((valor) => ({ valor, rotulo: ROTULO_PRIORIDADE[valor] })),
          },
          ...(filtraPorUnidade
            ? [
                {
                  nome: "unidade",
                  rotulo: "Unidade",
                  todos: "Todas as unidades",
                  valor: filtros.unidadeId,
                  opcoes: unidades.map((u) => ({ valor: u.id, rotulo: u.nome })),
                },
              ]
            : []),
        ]}
      />

      <Tabela
        legenda={`${manutencoes.length} ${manutencoes.length === 1 ? "manutenção" : "manutenções"}`}
        colunas={colunas}
        linhas={manutencoes}
        chaveDaLinha={(m) => m.id}
        vazio="Nenhuma manutenção encontrada para este filtro."
      />
    </section>
  );
}
