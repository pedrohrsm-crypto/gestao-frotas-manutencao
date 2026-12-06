import type { Metadata } from "next";
import Link from "next/link";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { pode, podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { listarVeiculos, unidadesDoPerfil } from "@/lib/cadastros/veiculos";
import { ESTADOS_VEICULO, ROTULO_ESTADO_VEICULO, ROTULO_TIPO_VEICULO, parametro } from "@/lib/cadastros/opcoes";
import { quilometragem } from "@/lib/formato";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela } from "@/components/ui/Tabela";
import { FiltrosLista } from "@/components/cadastros/FiltrosLista";
import { Placa } from "@/components/cadastros/Placa";

const SECAO = secao("/veiculos");

export const metadata: Metadata = { title: SECAO.rotulo };

type Parametros = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Pagina({ searchParams }: Parametros) {
  const { usuario, permitido } = await acessoALeitura("veiculo");
  if (!permitido) return <SemPermissao />;

  const consulta = await searchParams;
  const unidadeId = parametro(consulta.unidade);
  const estado = parametro(consulta.estado);
  const busca = parametro(consulta.q);

  const [veiculos, unidades] = await Promise.all([
    listarVeiculos(prisma, usuario, { unidadeId, estado, busca }),
    unidadesDoPerfil(prisma, usuario, "ler"),
  ]);

  return (
    <section className="pilha">
      <h1>{SECAO.rotulo}</h1>
      {podeAlgum(usuario, "criar", "veiculo") ? (
        <div className="filtros__acoes">
          <Link href="/veiculos/novo" className="botao botao--primario">
            Novo veículo
          </Link>
        </div>
      ) : null}
      <FiltrosLista
        busca={busca}
        rotuloBusca="Buscar por placa, modelo ou marca"
        limparHref="/veiculos"
        selecoes={[
          { nome: "unidade", rotulo: "Unidade", todos: "Todas", valor: unidadeId, opcoes: unidades.map((u) => ({ valor: u.id, rotulo: u.nome })) },
          { nome: "estado", rotulo: "Estado", todos: "Todos", valor: estado, opcoes: ESTADOS_VEICULO.map((e) => ({ valor: e, rotulo: ROTULO_ESTADO_VEICULO[e] })) },
        ]}
      />
      <Tabela
        legenda={`Veículos (${veiculos.length})`}
        linhas={veiculos}
        chaveDaLinha={(v) => v.id}
        vazio="Nenhum veículo encontrado com esses filtros."
        colunas={[
          { chave: "placa", titulo: "Placa", celula: (v) => <Link href={`/veiculos/${v.id}`}><Placa valor={v.placa} /></Link> },
          { chave: "modelo", titulo: "Modelo", celula: (v) => `${v.marca} ${v.modelo} (${v.ano})` },
          { chave: "tipo", titulo: "Tipo", celula: (v) => ROTULO_TIPO_VEICULO[v.tipo] },
          { chave: "unidade", titulo: "Unidade", celula: (v) => v.unidade.nome },
          { chave: "km", titulo: "Quilometragem", alinhamento: "direita", celula: (v) => quilometragem(v.quilometragem) },
          { chave: "estado", titulo: "Estado", celula: (v) => <SeloEstado tipo="veiculo" estado={v.estado} /> },
          {
            chave: "acoes",
            titulo: "Ações",
            celula: (v) =>
              pode(usuario, "editar", "veiculo", { unidadeId: v.unidadeId }) ? <Link href={`/veiculos/${v.id}/editar`}>Editar</Link> : null,
          },
        ]}
      />
    </section>
  );
}
