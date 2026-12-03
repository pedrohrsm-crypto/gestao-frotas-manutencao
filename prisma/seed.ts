/**
 * Seed de demonstração — determinístico e idempotente (apaga tudo e recria).
 * Todos os dados são fictícios: nomes, e-mails @frota.demo, placas, CNPJs e telefones (DDD 00).
 * Nenhuma marca real: fabricantes e oficinas têm nomes genéricos inventados.
 */
import "dotenv/config";
import { criarCliente, URL_BANCO_PADRAO } from "../src/lib/db";
import { registrarAuditoria } from "../src/lib/auditoria";
import { totalDoOrcamento } from "../src/lib/manutencao/totais";
import type {
  EstadoManutencao,
  EstadoOrcamento,
  Prioridade,
  Prisma,
  PrismaClient,
  TipoVeiculo,
} from "../src/generated/prisma/client";

const prisma: PrismaClient = criarCliente(process.env.DATABASE_URL ?? URL_BANCO_PADRAO);

/** Base fixa das datas, para o seed sair igual em toda execução. */
const BASE = new Date("2026-11-02T12:00:00.000Z");
function dia(n: number, hora = 0): Date {
  return new Date(BASE.getTime() + n * 86_400_000 + hora * 3_600_000);
}

const unidades = [
  { id: "uni-centro", nome: "Unidade Centro", cidade: "Vila Aurora" },
  { id: "uni-norte", nome: "Unidade Norte", cidade: "Campo Sereno" },
  { id: "uni-sul", nome: "Unidade Sul", cidade: "Porto Alvorada" },
];

const oficinas = [
  { id: "ofi-engrenagem", nome: "Oficina Engrenagem", cnpj: "00.000.001/0001-01", cidade: "Vila Aurora", telefone: "(00) 4000-0001" },
  { id: "ofi-pistao", nome: "Centro Automotivo Pistão", cnpj: "00.000.002/0001-02", cidade: "Campo Sereno", telefone: "(00) 4000-0002" },
  { id: "ofi-rota", nome: "Oficina Diesel Rota", cnpj: "00.000.003/0001-03", cidade: "Porto Alvorada", telefone: "(00) 4000-0003" },
];

const usuarios = [
  { id: "usr-admin", nome: "Ana Ribeiro", email: "ana.ribeiro@frota.demo", perfil: "ADMIN" as const, unidadeId: null, oficinaId: null },
  { id: "usr-gestor-centro", nome: "Beatriz Lima", email: "beatriz.lima@frota.demo", perfil: "GESTOR" as const, unidadeId: "uni-centro", oficinaId: null },
  { id: "usr-gestor-norte", nome: "Carlos Nunes", email: "carlos.nunes@frota.demo", perfil: "GESTOR" as const, unidadeId: "uni-norte", oficinaId: null },
  { id: "usr-gestor-sul", nome: "Daniela Prado", email: "daniela.prado@frota.demo", perfil: "GESTOR" as const, unidadeId: "uni-sul", oficinaId: null },
  { id: "usr-motorista-centro", nome: "Eduardo Reis", email: "eduardo.reis@frota.demo", perfil: "MOTORISTA" as const, unidadeId: "uni-centro", oficinaId: null },
  { id: "usr-motorista-norte", nome: "Fernanda Alves", email: "fernanda.alves@frota.demo", perfil: "MOTORISTA" as const, unidadeId: "uni-norte", oficinaId: null },
  { id: "usr-motorista-sul", nome: "Gilberto Melo", email: "gilberto.melo@frota.demo", perfil: "MOTORISTA" as const, unidadeId: "uni-sul", oficinaId: null },
  { id: "usr-oficina-engrenagem", nome: "Helena Costa", email: "helena.costa@frota.demo", perfil: "OFICINA" as const, unidadeId: null, oficinaId: "ofi-engrenagem" },
  { id: "usr-oficina-pistao", nome: "Igor Pires", email: "igor.pires@frota.demo", perfil: "OFICINA" as const, unidadeId: null, oficinaId: "ofi-pistao" },
  { id: "usr-oficina-rota", nome: "Joana Teles", email: "joana.teles@frota.demo", perfil: "OFICINA" as const, unidadeId: null, oficinaId: "ofi-rota" },
];

type VeiculoSeed = {
  id: string;
  placa: string;
  modelo: string;
  marca: string;
  ano: number;
  tipo: TipoVeiculo;
  quilometragem: number;
  unidadeId: string;
  estado: "ATIVO" | "EM_MANUTENCAO" | "INATIVO";
};

const veiculos: VeiculoSeed[] = [
  { id: "vei-01", placa: "FRT1A01", modelo: "Compacto 1.0", marca: "Montadora Alfa", ano: 2021, tipo: "CARRO", quilometragem: 48_210, unidadeId: "uni-centro", estado: "ATIVO" },
  { id: "vei-02", placa: "FRT1A02", modelo: "Sedã 1.6", marca: "Montadora Beta", ano: 2020, tipo: "CARRO", quilometragem: 73_455, unidadeId: "uni-centro", estado: "ATIVO" },
  { id: "vei-03", placa: "FRT2B03", modelo: "Furgão 2.0", marca: "Montadora Gama", ano: 2022, tipo: "UTILITARIO", quilometragem: 39_870, unidadeId: "uni-centro", estado: "ATIVO" },
  { id: "vei-04", placa: "FRT3C04", modelo: "Moto 160", marca: "Montadora Delta", ano: 2023, tipo: "MOTO", quilometragem: 12_340, unidadeId: "uni-centro", estado: "INATIVO" },
  { id: "vei-05", placa: "FRT1A05", modelo: "Compacto 1.0", marca: "Montadora Alfa", ano: 2022, tipo: "CARRO", quilometragem: 31_002, unidadeId: "uni-norte", estado: "ATIVO" },
  { id: "vei-06", placa: "FRT2B06", modelo: "Picape 2.2", marca: "Montadora Beta", ano: 2019, tipo: "UTILITARIO", quilometragem: 120_560, unidadeId: "uni-norte", estado: "ATIVO" },
  { id: "vei-07", placa: "FRT4D07", modelo: "Caminhão Leve 3/4", marca: "Montadora Gama", ano: 2018, tipo: "CAMINHAO", quilometragem: 210_300, unidadeId: "uni-norte", estado: "ATIVO" },
  { id: "vei-08", placa: "FRT3C08", modelo: "Moto 160", marca: "Montadora Delta", ano: 2024, tipo: "MOTO", quilometragem: 5_120, unidadeId: "uni-norte", estado: "ATIVO" },
  { id: "vei-09", placa: "FRT1A09", modelo: "Sedã 1.6", marca: "Montadora Beta", ano: 2021, tipo: "CARRO", quilometragem: 56_780, unidadeId: "uni-sul", estado: "ATIVO" },
  { id: "vei-10", placa: "FRT4D10", modelo: "Caminhão Toco 6t", marca: "Montadora Gama", ano: 2017, tipo: "CAMINHAO", quilometragem: 302_115, unidadeId: "uni-sul", estado: "EM_MANUTENCAO" },
  { id: "vei-11", placa: "FRT2B11", modelo: "Furgão 2.0", marca: "Montadora Gama", ano: 2020, tipo: "UTILITARIO", quilometragem: 88_430, unidadeId: "uni-sul", estado: "ATIVO" },
  { id: "vei-12", placa: "FRT1A12", modelo: "Compacto 1.0", marca: "Montadora Alfa", ano: 2023, tipo: "CARRO", quilometragem: 18_900, unidadeId: "uni-sul", estado: "ATIVO" },
];

const pecas = [
  { id: "pec-01", codigo: "PC-001", nome: "Filtro de óleo", precoCentavos: 3_890 },
  { id: "pec-02", codigo: "PC-002", nome: "Filtro de ar", precoCentavos: 5_450 },
  { id: "pec-03", codigo: "PC-003", nome: "Pastilha de freio (jogo)", precoCentavos: 18_900 },
  { id: "pec-04", codigo: "PC-004", nome: "Disco de freio", precoCentavos: 32_500 },
  { id: "pec-05", codigo: "PC-005", nome: "Óleo de motor 1 L", precoCentavos: 4_790 },
  { id: "pec-06", codigo: "PC-006", nome: "Correia dentada", precoCentavos: 21_000 },
  { id: "pec-07", codigo: "PC-007", nome: "Bateria 60 Ah", precoCentavos: 54_990 },
  { id: "pec-08", codigo: "PC-008", nome: "Amortecedor dianteiro", precoCentavos: 42_000 },
  { id: "pec-09", codigo: "PC-009", nome: "Lâmpada de farol", precoCentavos: 2_590 },
  { id: "pec-10", codigo: "PC-010", nome: "Pneu aro 15", precoCentavos: 48_900 },
];

const servicos = [
  { id: "ser-01", codigo: "SV-001", nome: "Troca de óleo e filtro", precoCentavos: 8_000 },
  { id: "ser-02", codigo: "SV-002", nome: "Revisão de freios", precoCentavos: 15_000 },
  { id: "ser-03", codigo: "SV-003", nome: "Alinhamento e balanceamento", precoCentavos: 12_000 },
  { id: "ser-04", codigo: "SV-004", nome: "Troca de correia dentada", precoCentavos: 35_000 },
  { id: "ser-05", codigo: "SV-005", nome: "Diagnóstico elétrico", precoCentavos: 18_000 },
  { id: "ser-06", codigo: "SV-006", nome: "Troca de suspensão", precoCentavos: 40_000 },
  { id: "ser-07", codigo: "SV-007", nome: "Revisão geral", precoCentavos: 60_000 },
  { id: "ser-08", codigo: "SV-008", nome: "Troca de pneus", precoCentavos: 6_000 },
];

const precoPeca = new Map(pecas.map((p) => [p.id, p.precoCentavos]));
const precoServico = new Map(servicos.map((s) => [s.id, s.precoCentavos]));

type ItemSeed = { pecaId?: string; servicoId?: string; quantidade: number };
type OrcamentoSeed = {
  id: string;
  oficinaId: string;
  prazoDias: number;
  observacao?: string;
  estado: EstadoOrcamento;
  dia: number;
  itens: ItemSeed[];
};
type EventoSeed = { usuarioId: string; de: EstadoManutencao | null; para: EstadoManutencao; dia: number; comentario?: string };
type ManutencaoSeed = {
  id: string;
  veiculoId: string;
  solicitanteId: string;
  descricao: string;
  prioridade: Prioridade;
  estado: EstadoManutencao;
  quilometragem: number;
  orcamentos: OrcamentoSeed[];
  eventos: EventoSeed[];
};

const manutencoes: ManutencaoSeed[] = [
  {
    id: "man-01", veiculoId: "vei-01", solicitanteId: "usr-motorista-centro", prioridade: "MEDIA", estado: "SOLICITADA",
    descricao: "Barulho ao frear em baixa velocidade.", quilometragem: 48_210, orcamentos: [],
    eventos: [{ usuarioId: "usr-motorista-centro", de: null, para: "SOLICITADA", dia: 28 }],
  },
  {
    id: "man-02", veiculoId: "vei-06", solicitanteId: "usr-gestor-norte", prioridade: "BAIXA", estado: "SOLICITADA",
    descricao: "Revisão preventiva dos 120 mil km.", quilometragem: 120_560, orcamentos: [],
    eventos: [{ usuarioId: "usr-gestor-norte", de: null, para: "SOLICITADA", dia: 29 }],
  },
  {
    id: "man-03", veiculoId: "vei-02", solicitanteId: "usr-gestor-centro", prioridade: "ALTA", estado: "EM_ORCAMENTO",
    descricao: "Luz da bateria acesa no painel; carro falhou na partida duas vezes.", quilometragem: 73_455, orcamentos: [],
    eventos: [
      { usuarioId: "usr-gestor-centro", de: null, para: "SOLICITADA", dia: 25 },
      { usuarioId: "usr-gestor-centro", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 26, comentario: "Urgente: veículo de plantão." },
    ],
  },
  {
    id: "man-04", veiculoId: "vei-11", solicitanteId: "usr-motorista-sul", prioridade: "MEDIA", estado: "EM_ORCAMENTO",
    descricao: "Pneus dianteiros gastos de forma irregular.", quilometragem: 88_430, orcamentos: [],
    eventos: [
      { usuarioId: "usr-motorista-sul", de: null, para: "SOLICITADA", dia: 24 },
      { usuarioId: "usr-gestor-sul", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 25 },
    ],
  },
  {
    id: "man-05", veiculoId: "vei-03", solicitanteId: "usr-motorista-centro", prioridade: "ALTA", estado: "AGUARDANDO_APROVACAO",
    descricao: "Correia fazendo ruído; passou da quilometragem de troca.", quilometragem: 39_870,
    orcamentos: [
      { id: "orc-05a", oficinaId: "ofi-engrenagem", prazoDias: 2, estado: "ENVIADO", dia: 22, observacao: "Inclui tensor.",
        itens: [{ pecaId: "pec-06", quantidade: 1 }, { servicoId: "ser-04", quantidade: 1 }] },
      { id: "orc-05b", oficinaId: "ofi-pistao", prazoDias: 4, estado: "ENVIADO", dia: 23,
        itens: [{ pecaId: "pec-06", quantidade: 1 }, { servicoId: "ser-04", quantidade: 1 }, { servicoId: "ser-05", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-motorista-centro", de: null, para: "SOLICITADA", dia: 20 },
      { usuarioId: "usr-gestor-centro", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 21 },
      { usuarioId: "usr-oficina-engrenagem", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 22, comentario: "Orçamento enviado." },
    ],
  },
  {
    id: "man-06", veiculoId: "vei-05", solicitanteId: "usr-motorista-norte", prioridade: "MEDIA", estado: "APROVADA",
    descricao: "Troca de óleo vencida.", quilometragem: 31_002,
    orcamentos: [
      { id: "orc-06a", oficinaId: "ofi-pistao", prazoDias: 1, estado: "APROVADO", dia: 18,
        itens: [{ pecaId: "pec-01", quantidade: 1 }, { pecaId: "pec-05", quantidade: 4 }, { servicoId: "ser-01", quantidade: 1 }] },
      { id: "orc-06b", oficinaId: "ofi-engrenagem", prazoDias: 2, estado: "RECUSADO", dia: 18,
        itens: [{ pecaId: "pec-01", quantidade: 1 }, { pecaId: "pec-05", quantidade: 4 }, { servicoId: "ser-07", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-motorista-norte", de: null, para: "SOLICITADA", dia: 15 },
      { usuarioId: "usr-gestor-norte", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 16 },
      { usuarioId: "usr-oficina-pistao", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 18, comentario: "Orçamento enviado." },
      { usuarioId: "usr-gestor-norte", de: "AGUARDANDO_APROVACAO", para: "APROVADA", dia: 19, comentario: "Menor preço e prazo." },
    ],
  },
  {
    id: "man-07", veiculoId: "vei-10", solicitanteId: "usr-gestor-sul", prioridade: "ALTA", estado: "EM_EXECUCAO",
    descricao: "Freio traseiro com folga; disco riscado.", quilometragem: 302_115,
    orcamentos: [
      { id: "orc-07a", oficinaId: "ofi-rota", prazoDias: 3, estado: "APROVADO", dia: 12,
        itens: [{ pecaId: "pec-03", quantidade: 2 }, { pecaId: "pec-04", quantidade: 2 }, { servicoId: "ser-02", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-gestor-sul", de: null, para: "SOLICITADA", dia: 10 },
      { usuarioId: "usr-gestor-sul", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 10 },
      { usuarioId: "usr-oficina-rota", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 12, comentario: "Orçamento enviado." },
      { usuarioId: "usr-gestor-sul", de: "AGUARDANDO_APROVACAO", para: "APROVADA", dia: 13 },
      { usuarioId: "usr-oficina-rota", de: "APROVADA", para: "EM_EXECUCAO", dia: 14, comentario: "Veículo recebido na oficina." },
    ],
  },
  {
    id: "man-08", veiculoId: "vei-01", solicitanteId: "usr-gestor-centro", prioridade: "BAIXA", estado: "CONCLUIDA",
    descricao: "Alinhamento e balanceamento após troca de pneus.", quilometragem: 45_100,
    orcamentos: [
      { id: "orc-08a", oficinaId: "ofi-engrenagem", prazoDias: 1, estado: "APROVADO", dia: 3,
        itens: [{ servicoId: "ser-03", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-gestor-centro", de: null, para: "SOLICITADA", dia: 1 },
      { usuarioId: "usr-gestor-centro", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 1 },
      { usuarioId: "usr-oficina-engrenagem", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 3, comentario: "Orçamento enviado." },
      { usuarioId: "usr-gestor-centro", de: "AGUARDANDO_APROVACAO", para: "APROVADA", dia: 3 },
      { usuarioId: "usr-oficina-engrenagem", de: "APROVADA", para: "EM_EXECUCAO", dia: 4 },
      { usuarioId: "usr-oficina-engrenagem", de: "EM_EXECUCAO", para: "CONCLUIDA", dia: 4, comentario: "Serviço concluído." },
    ],
  },
  {
    id: "man-09", veiculoId: "vei-07", solicitanteId: "usr-motorista-norte", prioridade: "ALTA", estado: "CONCLUIDA",
    descricao: "Amortecedores dianteiros vazando.", quilometragem: 209_800,
    orcamentos: [
      { id: "orc-09a", oficinaId: "ofi-pistao", prazoDias: 2, estado: "APROVADO", dia: 7,
        itens: [{ pecaId: "pec-08", quantidade: 2 }, { servicoId: "ser-06", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-motorista-norte", de: null, para: "SOLICITADA", dia: 5 },
      { usuarioId: "usr-gestor-norte", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 6 },
      { usuarioId: "usr-oficina-pistao", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 7, comentario: "Orçamento enviado." },
      { usuarioId: "usr-gestor-norte", de: "AGUARDANDO_APROVACAO", para: "APROVADA", dia: 7 },
      { usuarioId: "usr-oficina-pistao", de: "APROVADA", para: "EM_EXECUCAO", dia: 8 },
      { usuarioId: "usr-oficina-pistao", de: "EM_EXECUCAO", para: "CONCLUIDA", dia: 9, comentario: "Peças trocadas e testadas." },
    ],
  },
  {
    id: "man-10", veiculoId: "vei-09", solicitanteId: "usr-motorista-sul", prioridade: "BAIXA", estado: "REPROVADA",
    descricao: "Troca preventiva da bateria.", quilometragem: 56_780,
    orcamentos: [
      { id: "orc-10a", oficinaId: "ofi-rota", prazoDias: 1, estado: "RECUSADO", dia: 17,
        itens: [{ pecaId: "pec-07", quantidade: 1 }, { servicoId: "ser-05", quantidade: 1 }] },
    ],
    eventos: [
      { usuarioId: "usr-motorista-sul", de: null, para: "SOLICITADA", dia: 15 },
      { usuarioId: "usr-gestor-sul", de: "SOLICITADA", para: "EM_ORCAMENTO", dia: 16 },
      { usuarioId: "usr-oficina-rota", de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", dia: 17, comentario: "Orçamento enviado." },
      { usuarioId: "usr-gestor-sul", de: "AGUARDANDO_APROVACAO", para: "REPROVADA", dia: 18, comentario: "Bateria testada e em bom estado; troca adiada." },
    ],
  },
  {
    id: "man-11", veiculoId: "vei-12", solicitanteId: "usr-motorista-sul", prioridade: "MEDIA", estado: "CANCELADA",
    descricao: "Lâmpada do farol queimada.", quilometragem: 18_900, orcamentos: [],
    eventos: [
      { usuarioId: "usr-motorista-sul", de: null, para: "SOLICITADA", dia: 20 },
      { usuarioId: "usr-motorista-sul", de: "SOLICITADA", para: "CANCELADA", dia: 20, comentario: "Trocada pelo próprio motorista." },
    ],
  },
];

function itensComPreco(itens: ItemSeed[]) {
  return itens.map((item) => {
    if (item.pecaId) {
      const preco = precoPeca.get(item.pecaId);
      if (preco === undefined) throw new Error(`Peça inexistente no seed: ${item.pecaId}`);
      return { tipo: "PECA" as const, pecaId: item.pecaId, quantidade: item.quantidade, valorUnitarioCentavos: preco };
    }
    if (item.servicoId) {
      const preco = precoServico.get(item.servicoId);
      if (preco === undefined) throw new Error(`Serviço inexistente no seed: ${item.servicoId}`);
      return { tipo: "SERVICO" as const, servicoId: item.servicoId, quantidade: item.quantidade, valorUnitarioCentavos: preco };
    }
    throw new Error("Item de orçamento sem peça nem serviço");
  });
}

async function limpar(tx: Prisma.TransactionClient) {
  await tx.auditoria.deleteMany();
  await tx.eventoManutencao.deleteMany();
  await tx.manutencao.updateMany({ data: { orcamentoAprovadoId: null } });
  await tx.itemOrcamento.deleteMany();
  await tx.orcamento.deleteMany();
  await tx.manutencao.deleteMany();
  await tx.veiculo.deleteMany();
  await tx.usuario.deleteMany();
  await tx.oficina.deleteMany();
  await tx.peca.deleteMany();
  await tx.servico.deleteMany();
  await tx.unidade.deleteMany();
}

async function semear(tx: Prisma.TransactionClient) {
  await tx.unidade.createMany({ data: unidades });
  await tx.oficina.createMany({ data: oficinas });
  await tx.usuario.createMany({ data: usuarios });
  await tx.veiculo.createMany({ data: veiculos });
  await tx.peca.createMany({ data: pecas });
  await tx.servico.createMany({ data: servicos });

  for (const m of manutencoes) {
    const primeiro = m.eventos[0];
    const ultimo = m.eventos.at(-1);
    if (!primeiro || !ultimo || ultimo.para !== m.estado) {
      throw new Error(`Seed incoerente: eventos de ${m.id} não terminam em ${m.estado}`);
    }
    await tx.manutencao.create({
      data: {
        id: m.id,
        veiculoId: m.veiculoId,
        solicitanteId: m.solicitanteId,
        descricao: m.descricao,
        prioridade: m.prioridade,
        estado: m.estado,
        quilometragem: m.quilometragem,
        criadaEm: dia(primeiro.dia, 9),
        concluidaEm: m.estado === "CONCLUIDA" ? dia(ultimo.dia, 17) : null,
      },
    });

    for (const o of m.orcamentos) {
      const itens = itensComPreco(o.itens);
      await tx.orcamento.create({
        data: {
          id: o.id,
          manutencaoId: m.id,
          oficinaId: o.oficinaId,
          prazoDias: o.prazoDias,
          observacao: o.observacao ?? "",
          estado: o.estado,
          totalCentavos: totalDoOrcamento(itens),
          criadoEm: dia(o.dia, 10),
          itens: { create: itens },
        },
      });
    }

    const aprovado = m.orcamentos.filter((o) => o.estado === "APROVADO");
    if (aprovado.length > 1) throw new Error(`Seed incoerente: ${m.id} com mais de um orçamento aprovado`);
    const orcamentoAprovado = aprovado[0];
    if (orcamentoAprovado) {
      await tx.manutencao.update({
        where: { id: m.id },
        data: { orcamentoAprovadoId: orcamentoAprovado.id, oficinaId: orcamentoAprovado.oficinaId },
      });
    }

    for (const [i, e] of m.eventos.entries()) {
      await tx.eventoManutencao.create({
        data: {
          manutencaoId: m.id,
          usuarioId: e.usuarioId,
          de: e.de,
          para: e.para,
          comentario: e.comentario ?? "",
          criadoEm: dia(e.dia, 9 + i),
        },
      });
      await registrarAuditoria(tx, {
        usuarioId: e.usuarioId,
        acao: e.de === null ? "CRIAR" : "TRANSICAO",
        entidade: "Manutencao",
        entidadeId: m.id,
        antes: e.de === null ? null : { estado: e.de },
        depois: { estado: e.para },
      });
    }
  }
}

async function main() {
  await prisma.$transaction(
    async (tx) => {
      await limpar(tx);
      await semear(tx);
    },
    { timeout: 30_000 },
  );
  const [nUnidades, nUsuarios, nVeiculos, nManutencoes, nOrcamentos] = await Promise.all([
    prisma.unidade.count(),
    prisma.usuario.count(),
    prisma.veiculo.count(),
    prisma.manutencao.count(),
    prisma.orcamento.count(),
  ]);
  console.log(
    `Seed ok: ${nUnidades} unidades, ${nUsuarios} usuários, ${nVeiculos} veículos, ${nManutencoes} manutenções, ${nOrcamentos} orçamentos.`,
  );
}

main()
  .catch((erro: unknown) => {
    console.error("Falha no seed:", erro);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
