/**
 * Operações de escrita do fluxo de manutenção. Cada uma:
 *  1. roda numa única `$transaction`;
 *  2. confere o perfil no servidor (`validarTransicao` / `validarSolicitacao`, que usam `pode`);
 *  3. confere o resultado de cada escrita (contagem de linhas afetadas);
 *  4. grava `EventoManutencao` e auditoria (`registrarAuditoria`) na mesma transação.
 *
 * Recebem o cliente do banco por parâmetro: as ações de servidor passam o `prisma` do app e os
 * testes de integração passam o cliente do banco SQLite de teste.
 */
import type { PrismaClient, Prisma } from "@/generated/prisma/client";
import type { Prioridade, TipoItemOrcamento } from "@/generated/prisma/enums";
import { registrarAuditoria } from "@/lib/auditoria";
import { exigirEscrita } from "@/lib/demo";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { pode } from "@/lib/permissoes";
import {
  validarSolicitacao,
  validarTransicao,
  type AcaoManutencao,
  type ContextoManutencao,
  type Transicao,
} from "@/lib/manutencao/estados";
import { Recusa, type Resultado } from "@/lib/manutencao/resultado";
import { totalDoOrcamento } from "@/lib/manutencao/totais";
import { alvoDeLeitura } from "@/lib/manutencao/visibilidade";

type Tx = Prisma.TransactionClient;

export const LIMITES = {
  descricaoMin: 5,
  descricaoMax: 500,
  comentarioMin: 3,
  comentarioMax: 500,
  observacaoMax: 500,
  prazoMaxDias: 365,
  itensMax: 30,
  quantidadeMax: 9_999,
  valorUnitarioMaxCentavos: 100_000_000,
} as const;

export const PRIORIDADES: readonly Prioridade[] = ["BAIXA", "MEDIA", "ALTA"];

async function emTransacao<T>(db: PrismaClient, corpo: (tx: Tx) => Promise<T>): Promise<Resultado<T>> {
  // Ponto único de escrita do fluxo: no modo demonstração nada chega ao banco.
  const demo = exigirEscrita();
  if (demo) return demo;
  try {
    const dados = await db.$transaction(corpo, { timeout: 20_000 });
    return { ok: true, dados };
  } catch (erro) {
    if (erro instanceof Recusa) return erro.erro;
    throw erro;
  }
}

function textoLimpo(valor: string | undefined | null): string {
  return (valor ?? "").trim();
}

function exigirComentario(valor: string | undefined, obrigatorio: boolean): string {
  const comentario = textoLimpo(valor);
  if (obrigatorio && comentario.length < LIMITES.comentarioMin) {
    throw new Recusa("VALIDACAO", `Escreva o motivo (mínimo ${LIMITES.comentarioMin} caracteres).`, {
      comentario: `Informe o motivo (mínimo ${LIMITES.comentarioMin} caracteres).`,
    });
  }
  if (comentario.length > LIMITES.comentarioMax) {
    throw new Recusa("VALIDACAO", `O comentário passa de ${LIMITES.comentarioMax} caracteres.`, {
      comentario: `No máximo ${LIMITES.comentarioMax} caracteres.`,
    });
  }
  return comentario;
}

/** Manutenção com o que a máquina de estados e a permissão precisam. */
async function carregar(tx: Tx, id: string) {
  return tx.manutencao.findUnique({
    where: { id },
    include: {
      veiculo: { select: { id: true, unidadeId: true, quilometragem: true, estado: true } },
      orcamentos: { select: { id: true, oficinaId: true, estado: true } },
    },
  });
}
type Carregada = NonNullable<Awaited<ReturnType<typeof carregar>>>;

function contextoDe(m: Carregada): ContextoManutencao {
  return {
    unidadeId: m.veiculo.unidadeId,
    solicitanteId: m.solicitanteId,
    oficinaId: m.oficinaId,
    oficinasQueOrcaram: m.orcamentos.map((o) => o.oficinaId),
  };
}

/**
 * Carrega a manutenção e valida a ação. Quem nem pode ler a manutenção recebe "não encontrada"
 * (não revela que ela existe); quem lê mas não pode agir recebe o motivo da recusa.
 */
async function prepararAcao(
  tx: Tx,
  usuario: UsuarioComPerfil,
  manutencaoId: string,
  acao: AcaoManutencao,
): Promise<{ m: Carregada; transicao: Transicao }> {
  const m = await carregar(tx, manutencaoId);
  if (!m || !pode(usuario, "ler", "manutencao", alvoDeLeitura(m))) {
    throw new Recusa("NAO_ENCONTRADO", "Manutenção não encontrada.");
  }
  const validacao = validarTransicao(acao, m.estado, usuario, contextoDe(m));
  if (!validacao.ok) throw new Recusa(validacao.codigo, validacao.mensagem);
  return { m, transicao: validacao.transicao };
}

/** Atualiza o estado só se ele ainda é o lido (duas pessoas agindo juntas não se atropelam). */
async function mudarEstado(
  tx: Tx,
  usuario: UsuarioComPerfil,
  m: Carregada,
  transicao: Transicao,
  comentario: string,
  extra: Prisma.ManutencaoUncheckedUpdateManyInput = {},
) {
  const afetadas = await tx.manutencao.updateMany({
    where: { id: m.id, estado: transicao.de },
    data: { ...extra, estado: transicao.para },
  });
  if (afetadas.count !== 1) {
    throw new Recusa("CONFLITO", "A manutenção mudou de estado enquanto você agia. Recarregue a página.");
  }
  await tx.eventoManutencao.create({
    data: { manutencaoId: m.id, usuarioId: usuario.id, de: transicao.de, para: transicao.para, comentario },
  });
  await registrarAuditoria(tx, {
    usuarioId: usuario.id,
    acao: "TRANSICAO",
    entidade: "Manutencao",
    entidadeId: m.id,
    antes: { estado: transicao.de },
    depois: { estado: transicao.para, ...extra },
  });
}

/** Marca como RECUSADO os orçamentos ainda ENVIADO (exceto `exceto`), com auditoria de cada um. */
async function recusarOrcamentosPendentes(tx: Tx, usuario: UsuarioComPerfil, manutencaoId: string, exceto?: string) {
  const pendentes = await tx.orcamento.findMany({
    where: { manutencaoId, estado: "ENVIADO", ...(exceto ? { id: { not: exceto } } : {}) },
    select: { id: true },
  });
  if (pendentes.length === 0) return;
  const afetados = await tx.orcamento.updateMany({
    where: { id: { in: pendentes.map((o) => o.id) }, estado: "ENVIADO" },
    data: { estado: "RECUSADO" },
  });
  if (afetados.count !== pendentes.length) {
    throw new Recusa("CONFLITO", "Os orçamentos mudaram enquanto você agia. Recarregue a página.");
  }
  for (const orcamento of pendentes) {
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: "TRANSICAO",
      entidade: "Orcamento",
      entidadeId: orcamento.id,
      antes: { estado: "ENVIADO" },
      depois: { estado: "RECUSADO" },
    });
  }
}

export type Identificador = { manutencaoId: string };

// ───────────────────────────── solicitar ─────────────────────────────

export type EntradaSolicitacao = { veiculoId: string; descricao: string; prioridade: string };

export async function solicitarManutencao(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: EntradaSolicitacao,
): Promise<Resultado<Identificador>> {
  const descricao = textoLimpo(entrada.descricao);
  const campos: Record<string, string> = {};
  if (!entrada.veiculoId) campos.veiculoId = "Escolha o veículo.";
  if (descricao.length < LIMITES.descricaoMin || descricao.length > LIMITES.descricaoMax) {
    campos.descricao = `Descreva o problema (${LIMITES.descricaoMin} a ${LIMITES.descricaoMax} caracteres).`;
  }
  const prioridade = PRIORIDADES.find((p) => p === entrada.prioridade);
  if (!prioridade) campos.prioridade = "Escolha a prioridade.";
  if (Object.keys(campos).length > 0 || !prioridade) {
    return { ok: false, codigo: "VALIDACAO", erro: "Confira os campos destacados.", campos };
  }

  return emTransacao(db, async (tx) => {
    const veiculo = await tx.veiculo.findUnique({
      where: { id: entrada.veiculoId },
      select: { id: true, unidadeId: true, estado: true, quilometragem: true },
    });
    if (!veiculo) throw new Recusa("NAO_ENCONTRADO", "Veículo não encontrado.");
    const validacao = validarSolicitacao(usuario, veiculo);
    if (!validacao.ok) throw new Recusa(validacao.codigo, validacao.mensagem);

    const criada = await tx.manutencao.create({
      data: {
        veiculoId: veiculo.id,
        solicitanteId: usuario.id,
        descricao,
        prioridade,
        estado: "SOLICITADA",
        quilometragem: veiculo.quilometragem,
      },
    });
    await tx.eventoManutencao.create({
      data: { manutencaoId: criada.id, usuarioId: usuario.id, de: null, para: "SOLICITADA", comentario: "" },
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: "CRIAR",
      entidade: "Manutencao",
      entidadeId: criada.id,
      depois: { estado: "SOLICITADA", veiculoId: veiculo.id, prioridade, descricao },
    });
    return { manutencaoId: criada.id };
  });
}

// ─────────────────────────── abrir orçamento ───────────────────────────

export async function abrirParaOrcamento(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; comentario?: string },
): Promise<Resultado<Identificador>> {
  return emTransacao(db, async (tx) => {
    const comentario = exigirComentario(entrada.comentario, false);
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "abrirOrcamento");
    await mudarEstado(tx, usuario, m, transicao, comentario);
    return { manutencaoId: m.id };
  });
}

// ───────────────────────────── orçar ─────────────────────────────

export type ItemEntrada = {
  tipo: TipoItemOrcamento;
  itemId: string;
  quantidade: number;
  valorUnitarioCentavos: number;
};

export type EntradaOrcamento = {
  manutencaoId: string;
  prazoDias: number;
  observacao?: string;
  itens: readonly ItemEntrada[];
};

function validarItens(itens: readonly ItemEntrada[]): string | null {
  if (itens.length === 0) return "Inclua ao menos um item (peça ou serviço).";
  if (itens.length > LIMITES.itensMax) return `No máximo ${LIMITES.itensMax} itens por orçamento.`;
  for (const item of itens) {
    if (item.tipo !== "PECA" && item.tipo !== "SERVICO") return "Tipo de item inválido.";
    if (!item.itemId) return "Escolha o item de todas as linhas.";
    if (!Number.isSafeInteger(item.quantidade) || item.quantidade < 1 || item.quantidade > LIMITES.quantidadeMax) {
      return `A quantidade deve ser um inteiro de 1 a ${LIMITES.quantidadeMax}.`;
    }
    if (
      !Number.isSafeInteger(item.valorUnitarioCentavos) ||
      item.valorUnitarioCentavos < 0 ||
      item.valorUnitarioCentavos > LIMITES.valorUnitarioMaxCentavos
    ) {
      return "Valor unitário inválido.";
    }
  }
  return null;
}

export async function enviarOrcamento(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: EntradaOrcamento,
): Promise<Resultado<Identificador & { orcamentoId: string; totalCentavos: number }>> {
  const campos: Record<string, string> = {};
  if (!Number.isSafeInteger(entrada.prazoDias) || entrada.prazoDias < 1 || entrada.prazoDias > LIMITES.prazoMaxDias) {
    campos.prazoDias = `Informe o prazo em dias (1 a ${LIMITES.prazoMaxDias}).`;
  }
  const observacao = textoLimpo(entrada.observacao);
  if (observacao.length > LIMITES.observacaoMax) campos.observacao = `No máximo ${LIMITES.observacaoMax} caracteres.`;
  const erroItens = validarItens(entrada.itens);
  if (erroItens) campos.itens = erroItens;
  if (Object.keys(campos).length > 0) {
    return { ok: false, codigo: "VALIDACAO", erro: "Confira os campos destacados.", campos };
  }

  return emTransacao(db, async (tx) => {
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "orcar");
    const oficinaId = usuario.oficinaId;
    if (!oficinaId) throw new Recusa("SEM_PERMISSAO", "Só um usuário de oficina envia orçamento.");

    // Itens do catálogo: precisam existir e estar ativos. O total é calculado aqui, nunca vem da tela.
    const idsPecas = entrada.itens.filter((i) => i.tipo === "PECA").map((i) => i.itemId);
    const idsServicos = entrada.itens.filter((i) => i.tipo === "SERVICO").map((i) => i.itemId);
    const [pecas, servicos] = await Promise.all([
      tx.peca.findMany({ where: { id: { in: idsPecas }, ativo: true }, select: { id: true } }),
      tx.servico.findMany({ where: { id: { in: idsServicos }, ativo: true }, select: { id: true } }),
    ]);
    const validosPecas = new Set(pecas.map((p) => p.id));
    const validosServicos = new Set(servicos.map((s) => s.id));
    const invalido = entrada.itens.some((i) =>
      i.tipo === "PECA" ? !validosPecas.has(i.itemId) : !validosServicos.has(i.itemId),
    );
    if (invalido) {
      throw new Recusa("VALIDACAO", "Há item que não existe no catálogo ou está inativo.", {
        itens: "Há item que não existe no catálogo ou está inativo.",
      });
    }

    const totalCentavos = totalDoOrcamento(entrada.itens);
    const orcamento = await tx.orcamento.create({
      data: {
        manutencaoId: m.id,
        oficinaId,
        totalCentavos,
        prazoDias: entrada.prazoDias,
        observacao,
        estado: "ENVIADO",
        itens: {
          create: entrada.itens.map((i) => ({
            tipo: i.tipo,
            pecaId: i.tipo === "PECA" ? i.itemId : null,
            servicoId: i.tipo === "SERVICO" ? i.itemId : null,
            quantidade: i.quantidade,
            valorUnitarioCentavos: i.valorUnitarioCentavos,
          })),
        },
      },
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: "CRIAR",
      entidade: "Orcamento",
      entidadeId: orcamento.id,
      depois: { manutencaoId: m.id, oficinaId, totalCentavos, prazoDias: entrada.prazoDias, itens: entrada.itens.length },
    });

    if (transicao.mudaEstado) {
      await mudarEstado(tx, usuario, m, transicao, "Orçamento enviado.");
    } else {
      // Orçamento adicional: o estado não muda, mas a linha do tempo registra o envio.
      await tx.eventoManutencao.create({
        data: { manutencaoId: m.id, usuarioId: usuario.id, de: m.estado, para: m.estado, comentario: "Orçamento enviado." },
      });
    }
    return { manutencaoId: m.id, orcamentoId: orcamento.id, totalCentavos };
  });
}

// ───────────────────────── aprovar / reprovar ─────────────────────────

export async function aprovarOrcamento(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; orcamentoId: string; comentario?: string },
): Promise<Resultado<Identificador>> {
  return emTransacao(db, async (tx) => {
    const comentario = exigirComentario(entrada.comentario, false);
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "aprovar");

    const escolhido = await tx.orcamento.findFirst({
      where: { id: entrada.orcamentoId, manutencaoId: m.id },
      select: { id: true, oficinaId: true, estado: true },
    });
    if (!escolhido) {
      throw new Recusa("VALIDACAO", "Escolha um dos orçamentos desta manutenção.", {
        orcamentoId: "Escolha um dos orçamentos desta manutenção.",
      });
    }
    if (escolhido.estado !== "ENVIADO") {
      throw new Recusa("TRANSICAO_INVALIDA", "Só se aprova um orçamento ainda enviado (não decidido).");
    }

    const aprovados = await tx.orcamento.updateMany({
      where: { id: escolhido.id, estado: "ENVIADO" },
      data: { estado: "APROVADO" },
    });
    if (aprovados.count !== 1) {
      throw new Recusa("CONFLITO", "O orçamento mudou enquanto você agia. Recarregue a página.");
    }
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      acao: "TRANSICAO",
      entidade: "Orcamento",
      entidadeId: escolhido.id,
      antes: { estado: "ENVIADO" },
      depois: { estado: "APROVADO" },
    });
    await recusarOrcamentosPendentes(tx, usuario, m.id, escolhido.id);
    await mudarEstado(tx, usuario, m, transicao, comentario, {
      oficinaId: escolhido.oficinaId,
      orcamentoAprovadoId: escolhido.id,
    });
    return { manutencaoId: m.id };
  });
}

export async function reprovarManutencao(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; comentario: string },
): Promise<Resultado<Identificador>> {
  return emTransacao(db, async (tx) => {
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "reprovar");
    const comentario = exigirComentario(entrada.comentario, transicao.exigeComentario);
    await recusarOrcamentosPendentes(tx, usuario, m.id);
    await mudarEstado(tx, usuario, m, transicao, comentario);
    return { manutencaoId: m.id };
  });
}

export async function cancelarManutencao(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; comentario?: string },
): Promise<Resultado<Identificador>> {
  return emTransacao(db, async (tx) => {
    const comentario = exigirComentario(entrada.comentario, false);
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "cancelar");
    await recusarOrcamentosPendentes(tx, usuario, m.id);
    await mudarEstado(tx, usuario, m, transicao, comentario);
    return { manutencaoId: m.id };
  });
}

// ───────────────────────── executar / concluir ─────────────────────────

async function atualizarVeiculo(
  tx: Tx,
  usuario: UsuarioComPerfil,
  veiculoId: string,
  antes: { estado: string; quilometragem: number },
  dados: { estado: "ATIVO" | "EM_MANUTENCAO"; quilometragem?: number },
) {
  const afetados = await tx.veiculo.updateMany({ where: { id: veiculoId }, data: dados });
  if (afetados.count !== 1) throw new Recusa("NAO_ENCONTRADO", "Veículo não encontrado.");
  await registrarAuditoria(tx, {
    usuarioId: usuario.id,
    acao: "ATUALIZAR",
    entidade: "Veiculo",
    entidadeId: veiculoId,
    antes,
    depois: { estado: dados.estado, quilometragem: dados.quilometragem ?? antes.quilometragem },
  });
}

export async function iniciarExecucao(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; comentario?: string },
): Promise<Resultado<Identificador>> {
  return emTransacao(db, async (tx) => {
    const comentario = exigirComentario(entrada.comentario, false);
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "executar");
    await mudarEstado(tx, usuario, m, transicao, comentario);
    await atualizarVeiculo(tx, usuario, m.veiculo.id, { estado: m.veiculo.estado, quilometragem: m.veiculo.quilometragem }, {
      estado: "EM_MANUTENCAO",
    });
    return { manutencaoId: m.id };
  });
}

export async function concluirManutencao(
  db: PrismaClient,
  usuario: UsuarioComPerfil,
  entrada: { manutencaoId: string; quilometragem: number; comentario?: string },
): Promise<Resultado<Identificador>> {
  if (!Number.isSafeInteger(entrada.quilometragem) || entrada.quilometragem < 0) {
    return {
      ok: false,
      codigo: "VALIDACAO",
      erro: "Informe a quilometragem do veículo (número inteiro).",
      campos: { quilometragem: "Informe a quilometragem do veículo (número inteiro)." },
    };
  }
  return emTransacao(db, async (tx) => {
    const comentario = exigirComentario(entrada.comentario, false);
    const { m, transicao } = await prepararAcao(tx, usuario, entrada.manutencaoId, "concluir");
    if (entrada.quilometragem < m.veiculo.quilometragem) {
      const msg = `A quilometragem não pode ser menor que a atual do veículo (${m.veiculo.quilometragem} km).`;
      throw new Recusa("VALIDACAO", msg, { quilometragem: msg });
    }
    await mudarEstado(tx, usuario, m, transicao, comentario, {
      concluidaEm: new Date(),
      quilometragem: entrada.quilometragem,
    });
    // O veículo só volta a ATIVO se não houver outra manutenção dele em execução.
    const outrasEmExecucao = await tx.manutencao.count({
      where: { veiculoId: m.veiculo.id, estado: "EM_EXECUCAO", id: { not: m.id } },
    });
    await atualizarVeiculo(tx, usuario, m.veiculo.id, { estado: m.veiculo.estado, quilometragem: m.veiculo.quilometragem }, {
      estado: outrasEmExecucao > 0 ? "EM_MANUTENCAO" : "ATIVO",
      quilometragem: entrada.quilometragem,
    });
    return { manutencaoId: m.id };
  });
}
