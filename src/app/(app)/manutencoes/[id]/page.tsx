import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { acessoALeitura } from "@/lib/acesso";
import { ROTULO_PERFIL } from "@/lib/permissoes";
import { data, dataHora, moeda, placa, quilometragem } from "@/lib/formato";
import { catalogoParaOrcamento, detalharManutencao, type DetalheManutencao } from "@/lib/manutencao/consultas";
import { subtotalDoItem } from "@/lib/manutencao/totais";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { LinhaDeEstados } from "@/components/ui/LinhaDeEstados";
import { NOS_DA_LINHA, type EstadoDaLinha } from "@/components/ui/linha-de-estados";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { Tabela, type Coluna } from "@/components/ui/Tabela";
import { abrirOrcamento, aprovar, cancelar, concluir, iniciar, orcar, reprovar } from "../acoes";
import { FormAcao } from "../FormAcao";
import { FormOrcamento } from "../FormOrcamento";
import { numeroDaOS } from "../numero-os";
import { SeloPrioridade } from "../SeloPrioridade";
import estilos from "../manutencoes.module.css";

export const metadata: Metadata = { title: "Detalhe da manutenção" };

/** Ações com formulário próprio em "Próximos passos" (aprovar mora no cartão de cada orçamento; orçar tem formulário de itens). */
const ACAO_DO_FORMULARIO = { abrirOrcamento, reprovar, executar: iniciar, concluir, cancelar } as const;
type AcaoComFormulario = keyof typeof ACAO_DO_FORMULARIO;

type Orcamento = DetalheManutencao["orcamentos"][number];
type ItemDoOrcamento = Orcamento["itens"][number];

const colunasItens: readonly Coluna<ItemDoOrcamento>[] = [
  {
    chave: "item",
    titulo: "Item",
    celula: (i) => {
      const ref = i.peca ?? i.servico;
      return ref ? (
        <>
          <span className="mono">{ref.codigo}</span> · {ref.nome}
        </>
      ) : (
        "—"
      );
    },
  },
  { chave: "tipo", titulo: "Tipo", celula: (i) => (i.tipo === "PECA" ? "Peça" : "Serviço") },
  { chave: "quantidade", titulo: "Qtd.", alinhamento: "direita", celula: (i) => i.quantidade },
  { chave: "unitario", titulo: "Valor unitário", alinhamento: "direita", celula: (i) => moeda(i.valorUnitarioCentavos) },
  { chave: "subtotal", titulo: "Subtotal", alinhamento: "direita", celula: (i) => moeda(subtotalDoItem(i)) },
];

export default async function PaginaDetalhe({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("manutencao");
  if (!permitido) return <SemPermissao />;

  const { id } = await params;
  const m = await detalharManutencao(prisma, usuario, id);
  if (!m) notFound();

  const pode = (acao: string) => m.transicoes.some((t) => t.acao === acao);
  const catalogo = pode("orcar") ? await catalogoParaOrcamento(prisma) : null;
  const ehOficina = usuario.perfil === "OFICINA";
  const rotuloOrcamentos = ehOficina ? "Seu orçamento" : `Orçamentos recebidos (${m.orcamentos.length})`;
  const mostraOrcamentos = usuario.perfil !== "MOTORISTA";
  const acoesSimples = m.transicoes.flatMap((t) => (t.acao in ACAO_DO_FORMULARIO ? [{ ...t, acao: t.acao as AcaoComFormulario }] : []));

  // Cancelada: a linha acende até o último nó alcançado, lido dos eventos (só apresentação).
  const canceladaApos =
    m.estado === "CANCELADA"
      ? [...m.eventos].reverse().map((e) => e.de).find((e): e is EstadoDaLinha => e !== null && (NOS_DA_LINHA as readonly string[]).includes(e))
      : undefined;
  // O orçamento escolhido vem do próprio registro da manutenção (só se destaca aqui).
  const escolhidoId = m.orcamentoAprovadoId;

  return (
    <section className="pilha">
      <div className={estilos.cabecalho}>
        <div>
          <p className={`mono ${estilos.numeroOS}`}>{numeroDaOS(m.id)}</p>
          <h1>Manutenção · {placa(m.veiculo.placa)}</h1>
        </div>
        <SeloEstado tipo="manutencao" estado={m.estado} />
      </div>

      <div className="cartao">
        <LinhaDeEstados estado={m.estado} canceladaApos={canceladaApos} />
      </div>

      <div className="cartao">
        <p className={estilos.descricao}>{m.descricao}</p>
        <dl className={estilos.resumo}>
          <div>
            <dt>Veículo</dt>
            <dd>
              {m.veiculo.marca} {m.veiculo.modelo}
            </dd>
          </div>
          <div>
            <dt>Unidade</dt>
            <dd>{m.veiculo.unidade.nome}</dd>
          </div>
          <div>
            <dt>Quilometragem do veículo</dt>
            <dd>{quilometragem(m.veiculo.quilometragem)}</dd>
          </div>
          <div>
            <dt>Prioridade</dt>
            <dd>
              <SeloPrioridade prioridade={m.prioridade} />
            </dd>
          </div>
          <div>
            <dt>Solicitante</dt>
            <dd>{m.solicitante.nome}</dd>
          </div>
          <div>
            <dt>Aberta em</dt>
            <dd>{data(m.criadaEm)}</dd>
          </div>
          <div>
            <dt>Oficina responsável</dt>
            <dd>{m.oficina?.nome ?? "A definir"}</dd>
          </div>
          {m.concluidaEm ? (
            <div>
              <dt>Concluída em</dt>
              <dd>{data(m.concluidaEm)}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      {acoesSimples.length > 0 ? (
        <div className={estilos.secao}>
          <h2>Próximos passos</h2>
          <div className={estilos.acoes}>
            {acoesSimples.map((t) => (
              <div key={t.acao} className="cartao">
                <h3>{t.rotulo}</h3>
                <FormAcao
                  acao={ACAO_DO_FORMULARIO[t.acao]}
                  manutencaoId={m.id}
                  rotulo={t.rotulo}
                  variante={t.acao === "reprovar" || t.acao === "cancelar" ? "perigo" : "primario"}
                  comentario={{
                    modo: t.exigeComentario ? "obrigatorio" : "opcional",
                    rotulo: t.acao === "reprovar" ? "Motivo" : "Comentário",
                  }}
                  numero={
                    t.acao === "concluir"
                      ? {
                          nome: "quilometragem",
                          rotulo: "Quilometragem atual do veículo (km)",
                          ajuda: `Não pode ser menor que ${quilometragem(m.veiculo.quilometragem)}.`,
                        }
                      : undefined
                  }
                />
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {catalogo ? (
        <div className={estilos.secao}>
          <h2>Enviar orçamento</h2>
          <div className="cartao">
            <FormOrcamento acao={orcar} manutencaoId={m.id} pecas={catalogo.pecas} servicos={catalogo.servicos} />
          </div>
        </div>
      ) : null}

      {mostraOrcamentos ? (
        <div className={estilos.secao}>
          <h2>{rotuloOrcamentos}</h2>
          {m.orcamentos.length > 1 && escolhidoId ? (
            <p className="texto-suave">Compare os resumos; os itens de cada orçamento vêm abaixo.</p>
          ) : null}
          {m.orcamentos.length === 0 ? (
            <p className={estilos.vazio}>
              {ehOficina ? "Sua oficina ainda não enviou orçamento." : "Nenhum orçamento recebido ainda."}
            </p>
          ) : (
            <>
              <div className={estilos.comparacao}>
                {m.orcamentos.map((o) => (
                  <article
                    key={o.id}
                    className={`cartao ${estilos.orcamento} ${o.id === escolhidoId ? estilos.escolhido : ""}`}
                    aria-label={`Orçamento de ${o.oficina.nome}`}
                  >
                    <div className={estilos.orcamentoTopo}>
                      <h3>{o.oficina.nome}</h3>
                      {o.id === escolhidoId ? <span className="selo selo--exec">Escolhido</span> : null}
                      <SeloEstado tipo="orcamento" estado={o.estado} />
                    </div>
                    <p className={estilos.orcamentoTotal}>{moeda(o.totalCentavos)}</p>
                    <p className="texto-suave">
                      Prazo: {o.prazoDias} {o.prazoDias === 1 ? "dia" : "dias"} · Enviado em {dataHora(o.criadoEm)}
                      {o.observacao ? ` · ${o.observacao}` : ""}
                    </p>
                    {pode("aprovar") && o.estado === "ENVIADO" ? (
                      <FormAcao
                        acao={aprovar}
                        manutencaoId={m.id}
                        rotulo={`Aprovar orçamento de ${o.oficina.nome}`}
                        ocultos={{ orcamentoId: o.id }}
                        comentario={{ modo: "opcional", rotulo: "Justificativa" }}
                      />
                    ) : null}
                  </article>
                ))}
              </div>
              {m.orcamentos.map((o) => (
                <div key={o.id} className={estilos.itensOrcamento}>
                  <h3 id={`itens-${o.id}`}>{`Itens do orçamento · ${o.oficina.nome}`}</h3>
                  <Tabela
                    rotuloPor={`itens-${o.id}`}
                    colunas={colunasItens}
                    linhas={o.itens}
                    chaveDaLinha={(i) => i.id}
                  />
                </div>
              ))}
            </>
          )}
        </div>
      ) : null}

      <div className={estilos.secao}>
        <h2>Linha do tempo</h2>
        <ol className={estilos.linhaDoTempo}>
          {m.eventos.map((e) => (
            <li key={e.id} className={estilos.evento}>
              <div className={estilos.eventoTopo}>
                <SeloEstado tipo="manutencao" estado={e.para} />
                <span>
                  {e.de === null ? "Solicitação aberta" : e.de === e.para ? "Atualização" : "Mudou de estado"}
                </span>
              </div>
              <p className={estilos.eventoMeta}>
                {e.usuario.nome} · {ROTULO_PERFIL[e.usuario.perfil]} · {dataHora(e.criadoEm)}
              </p>
              {e.comentario ? <p className={estilos.eventoComentario}>{e.comentario}</p> : null}
            </li>
          ))}
        </ol>
      </div>

      <div>
        <Link href="/manutencoes" className="botao botao--secundario">
          Voltar às manutenções
        </Link>
      </div>
    </section>
  );
}
