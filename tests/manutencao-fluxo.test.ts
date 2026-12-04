/**
 * Integração do fluxo de manutenção no SQLite de teste (seed real como base):
 * solicitar → orçar ×2 → aprovar → iniciar → concluir, com eventos, auditoria e estado do veículo.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  aprovarOrcamento,
  abrirParaOrcamento,
  cancelarManutencao,
  concluirManutencao,
  enviarOrcamento,
  iniciarExecucao,
  reprovarManutencao,
  solicitarManutencao,
} from "@/lib/manutencao/servico";
import type { Resultado } from "@/lib/manutencao/resultado";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { clienteDeTeste, limparBancoDeTeste, semearBancoDeTeste, usuarioDoSeed } from "./auxiliares/banco-seed";

const db = clienteDeTeste();
let motorista: UsuarioComPerfil;
let gestor: UsuarioComPerfil;
let gestorNorte: UsuarioComPerfil;
let engrenagem: UsuarioComPerfil;
let pistao: UsuarioComPerfil;
let rota: UsuarioComPerfil;

beforeAll(async () => {
  semearBancoDeTeste();
  motorista = await usuarioDoSeed(db, "usr-motorista-centro");
  gestor = await usuarioDoSeed(db, "usr-gestor-centro");
  gestorNorte = await usuarioDoSeed(db, "usr-gestor-norte");
  engrenagem = await usuarioDoSeed(db, "usr-oficina-engrenagem");
  pistao = await usuarioDoSeed(db, "usr-oficina-pistao");
  rota = await usuarioDoSeed(db, "usr-oficina-rota");
});

afterAll(async () => {
  await limparBancoDeTeste(db);
  await db.$disconnect();
});

function dados<T>(r: Resultado<T>): T {
  if (!r.ok) throw new Error(`Esperava sucesso, veio ${r.codigo}: ${r.erro}`);
  return r.dados;
}

async function solicitar(veiculoId = "vei-03", descricao = "Ruído na suspensão dianteira.") {
  return dados(await solicitarManutencao(db, motorista, { veiculoId, descricao, prioridade: "ALTA" })).manutencaoId;
}

async function contagens(manutencaoId?: string) {
  return {
    eventos: await db.eventoManutencao.count(manutencaoId ? { where: { manutencaoId } } : undefined),
    auditorias: await db.auditoria.count(),
    orcamentos: await db.orcamento.count(),
    manutencoes: await db.manutencao.count(),
  };
}

describe("fluxo completo (feliz)", () => {
  it("solicitar → orçar ×2 → aprovar → iniciar → concluir, com eventos, auditoria e veículo", async () => {
    const veiculoAntes = await db.veiculo.findUniqueOrThrow({ where: { id: "vei-03" } });
    expect(veiculoAntes.estado).toBe("ATIVO");

    const id = await solicitar("vei-03");
    let m = await db.manutencao.findUniqueOrThrow({ where: { id } });
    expect(m).toMatchObject({ estado: "SOLICITADA", solicitanteId: motorista.id, quilometragem: veiculoAntes.quilometragem });

    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("EM_ORCAMENTO");

    // Primeiro orçamento: leva a AGUARDANDO_APROVACAO. Total calculado no servidor, valor unitário editado.
    const primeiro = dados(
      await enviarOrcamento(db, engrenagem, {
        manutencaoId: id,
        prazoDias: 3,
        observacao: "Inclui mão de obra.",
        itens: [
          { tipo: "PECA", itemId: "pec-08", quantidade: 2, valorUnitarioCentavos: 40_000 },
          { tipo: "SERVICO", itemId: "ser-06", quantidade: 1, valorUnitarioCentavos: 40_000 },
        ],
      }),
    );
    expect(primeiro.totalCentavos).toBe(120_000);
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("AGUARDANDO_APROVACAO");

    // Segundo orçamento (outra oficina) entra sem mudar o estado.
    const segundo = dados(
      await enviarOrcamento(db, pistao, {
        manutencaoId: id,
        prazoDias: 2,
        itens: [
          { tipo: "PECA", itemId: "pec-08", quantidade: 2, valorUnitarioCentavos: 42_000 },
          { tipo: "SERVICO", itemId: "ser-06", quantidade: 1, valorUnitarioCentavos: 35_000 },
        ],
      }),
    );
    expect(segundo.totalCentavos).toBe(119_000);
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("AGUARDANDO_APROVACAO");
    const itensSalvos = await db.itemOrcamento.findMany({ where: { orcamentoId: segundo.orcamentoId } });
    expect(itensSalvos.map((i) => [i.tipo, i.quantidade, i.valorUnitarioCentavos])).toEqual(
      expect.arrayContaining([
        ["PECA", 2, 42_000],
        ["SERVICO", 1, 35_000],
      ]),
    );

    // Gestor aprova o do pistão: o outro vira RECUSADO e a oficina fica gravada na manutenção.
    dados(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: segundo.orcamentoId, comentario: "Menor total." }));
    m = await db.manutencao.findUniqueOrThrow({ where: { id } });
    expect(m).toMatchObject({ estado: "APROVADA", oficinaId: "ofi-pistao", orcamentoAprovadoId: segundo.orcamentoId });
    const estados = Object.fromEntries(
      (await db.orcamento.findMany({ where: { manutencaoId: id } })).map((o) => [o.id, o.estado]),
    );
    expect(estados).toEqual({ [primeiro.orcamentoId]: "RECUSADO", [segundo.orcamentoId]: "APROVADO" });

    // A oficina derrotada não executa; a aprovada inicia → veículo EM_MANUTENCAO.
    expect(await iniciarExecucao(db, engrenagem, { manutencaoId: id })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    dados(await iniciarExecucao(db, pistao, { manutencaoId: id, comentario: "Veículo recebido." }));
    expect((await db.veiculo.findUniqueOrThrow({ where: { id: "vei-03" } })).estado).toBe("EM_MANUTENCAO");
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("EM_EXECUCAO");

    // Conclusão: quilometragem informada vai para o veículo, que volta a ATIVO.
    const kmNovo = veiculoAntes.quilometragem + 120;
    dados(await concluirManutencao(db, pistao, { manutencaoId: id, quilometragem: kmNovo, comentario: "Amortecedores trocados." }));
    const veiculoDepois = await db.veiculo.findUniqueOrThrow({ where: { id: "vei-03" } });
    expect(veiculoDepois).toMatchObject({ estado: "ATIVO", quilometragem: kmNovo });
    m = await db.manutencao.findUniqueOrThrow({ where: { id } });
    expect(m.estado).toBe("CONCLUIDA");
    expect(m.concluidaEm).toBeInstanceOf(Date);
    expect(m.quilometragem).toBe(kmNovo);

    // Linha do tempo completa, na ordem, com quem fez cada passo.
    const eventos = await db.eventoManutencao.findMany({ where: { manutencaoId: id }, orderBy: [{ criadoEm: "asc" }, { id: "asc" }] });
    expect(eventos.map((e) => [e.usuarioId, e.de, e.para])).toEqual([
      [motorista.id, null, "SOLICITADA"],
      [gestor.id, "SOLICITADA", "EM_ORCAMENTO"],
      [engrenagem.id, "EM_ORCAMENTO", "AGUARDANDO_APROVACAO"],
      [pistao.id, "AGUARDANDO_APROVACAO", "AGUARDANDO_APROVACAO"],
      [gestor.id, "AGUARDANDO_APROVACAO", "APROVADA"],
      [pistao.id, "APROVADA", "EM_EXECUCAO"],
      [pistao.id, "EM_EXECUCAO", "CONCLUIDA"],
    ]);

    // Auditoria: toda escrita de domínio deixou rastro, inclusive o veículo.
    const auditoriaManutencao = await db.auditoria.findMany({
      where: { entidade: "Manutencao", entidadeId: id },
      orderBy: [{ criadoEm: "asc" }, { id: "asc" }],
    });
    expect(auditoriaManutencao.map((a) => [a.acao, JSON.parse(a.depois ?? "{}").estado])).toEqual([
      ["CRIAR", "SOLICITADA"],
      ["TRANSICAO", "EM_ORCAMENTO"],
      ["TRANSICAO", "AGUARDANDO_APROVACAO"],
      ["TRANSICAO", "APROVADA"],
      ["TRANSICAO", "EM_EXECUCAO"],
      ["TRANSICAO", "CONCLUIDA"],
    ]);
    const auditoriaOrcamentos = await db.auditoria.findMany({
      where: { entidade: "Orcamento", entidadeId: { in: [primeiro.orcamentoId, segundo.orcamentoId] } },
    });
    expect(auditoriaOrcamentos.map((a) => a.acao).sort()).toEqual(["CRIAR", "CRIAR", "TRANSICAO", "TRANSICAO"]);
    const auditoriaVeiculo = await db.auditoria.findMany({ where: { entidade: "Veiculo", entidadeId: "vei-03" }, orderBy: { id: "asc" } });
    expect(auditoriaVeiculo.map((a) => JSON.parse(a.depois ?? "{}").estado)).toEqual(["EM_MANUTENCAO", "ATIVO"]);
  });
});

describe("recusas deixam o banco como estava", () => {
  it("perfil errado: motorista não aprova nem abre orçamento; nada é gravado", async () => {
    const id = await solicitar("vei-02");
    const antes = await contagens(id);
    expect(await abrirParaOrcamento(db, motorista, { manutencaoId: id })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(await contagens(id)).toEqual(antes);
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("SOLICITADA");
  });

  it("gestor de outra unidade nem enxerga a manutenção (não encontrada)", async () => {
    const id = await solicitar("vei-02");
    expect(await abrirParaOrcamento(db, gestorNorte, { manutencaoId: id })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
    expect(await cancelarManutencao(db, gestorNorte, { manutencaoId: id })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
  });

  it("transição fora de ordem é recusada (aprovar uma solicitada; abrir duas vezes)", async () => {
    const id = await solicitar("vei-02");
    expect(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: "x" })).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    expect(await abrirParaOrcamento(db, gestor, { manutencaoId: id })).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });

  it("manutenção inexistente → não encontrada", async () => {
    expect(await abrirParaOrcamento(db, gestor, { manutencaoId: "nao-existe" })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
  });

  it("motorista não solicita para veículo de outra unidade nem para inativo", async () => {
    const antes = await contagens();
    expect(await solicitarManutencao(db, motorista, { veiculoId: "vei-09", descricao: "Teste de outra unidade", prioridade: "BAIXA" })).toMatchObject({
      ok: false,
      codigo: "SEM_PERMISSAO",
    });
    expect(await solicitarManutencao(db, motorista, { veiculoId: "vei-04", descricao: "Moto inativa da unidade", prioridade: "BAIXA" })).toMatchObject({
      ok: false,
      codigo: "TRANSICAO_INVALIDA",
    });
    expect(await solicitarManutencao(db, motorista, { veiculoId: "nao-existe", descricao: "Veículo fantasma aqui", prioridade: "BAIXA" })).toMatchObject({
      ok: false,
      codigo: "NAO_ENCONTRADO",
    });
    expect(await contagens()).toEqual(antes);
  });

  it("valida a solicitação (descrição curta, prioridade inválida) com erro por campo", async () => {
    const r = await solicitarManutencao(db, motorista, { veiculoId: "vei-02", descricao: "ok", prioridade: "URGENTE" });
    expect(r).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    if (!r.ok) expect(Object.keys(r.campos ?? {}).sort()).toEqual(["descricao", "prioridade"]);
  });
});

describe("orçamento", () => {
  async function emOrcamento() {
    const id = await solicitar("vei-01", "Barulho no câmbio ao trocar de marcha.");
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    return id;
  }
  const itemValido = { tipo: "SERVICO", itemId: "ser-01", quantidade: 1, valorUnitarioCentavos: 8_000 } as const;

  it("uma oficina envia no máximo um orçamento por manutenção", async () => {
    const id = await emOrcamento();
    dados(await enviarOrcamento(db, engrenagem, { manutencaoId: id, prazoDias: 1, itens: [itemValido] }));
    const antes = await contagens(id);
    expect(await enviarOrcamento(db, engrenagem, { manutencaoId: id, prazoDias: 2, itens: [itemValido] })).toMatchObject({
      ok: false,
      codigo: "TRANSICAO_INVALIDA",
    });
    expect(await contagens(id)).toEqual(antes);
  });

  it("só se orça manutenção aberta a orçamento; gestor e motorista não orçam", async () => {
    const id = await solicitar("vei-01");
    expect(await enviarOrcamento(db, engrenagem, { manutencaoId: id, prazoDias: 1, itens: [itemValido] })).toMatchObject({
      ok: false,
      codigo: "NAO_ENCONTRADO", // SOLICITADA ainda não é visível para oficinas
    });
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    expect(await enviarOrcamento(db, gestor, { manutencaoId: id, prazoDias: 1, itens: [itemValido] })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(await enviarOrcamento(db, motorista, { manutencaoId: id, prazoDias: 1, itens: [itemValido] })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("valida prazo, itens e quantidades; recusa item inexistente ou inativo", async () => {
    const id = await emOrcamento();
    const base = { manutencaoId: id, prazoDias: 2, itens: [itemValido] };
    expect(await enviarOrcamento(db, pistao, { ...base, prazoDias: 0 })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect(await enviarOrcamento(db, pistao, { ...base, itens: [] })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect(await enviarOrcamento(db, pistao, { ...base, itens: [{ ...itemValido, quantidade: 0 }] })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect(await enviarOrcamento(db, pistao, { ...base, itens: [{ ...itemValido, valorUnitarioCentavos: 10.5 }] })).toMatchObject({
      ok: false,
      codigo: "VALIDACAO",
    });
    expect(await enviarOrcamento(db, pistao, { ...base, itens: [{ ...itemValido, itemId: "nao-existe" }] })).toMatchObject({ ok: false, codigo: "VALIDACAO" });

    await db.servico.update({ where: { id: "ser-08" }, data: { ativo: false } });
    try {
      expect(await enviarOrcamento(db, pistao, { ...base, itens: [{ ...itemValido, itemId: "ser-08" }] })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    } finally {
      await db.servico.update({ where: { id: "ser-08" }, data: { ativo: true } });
    }
    expect(await db.orcamento.count({ where: { manutencaoId: id } })).toBe(0);
  });

  it("aprovar exige um orçamento desta manutenção, ainda enviado", async () => {
    const id = await emOrcamento();
    const o = dados(await enviarOrcamento(db, pistao, { manutencaoId: id, prazoDias: 2, itens: [itemValido] }));
    // Motorista e oficina (mesmo a que orçou) não aprovam, nem com o id certo.
    expect(await aprovarOrcamento(db, motorista, { manutencaoId: id, orcamentoId: o.orcamentoId })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(await aprovarOrcamento(db, pistao, { manutencaoId: id, orcamentoId: o.orcamentoId })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect((await db.orcamento.findUniqueOrThrow({ where: { id: o.orcamentoId } })).estado).toBe("ENVIADO");
    expect(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: "orc-06a" })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: "" })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    dados(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: o.orcamentoId }));
    expect(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: o.orcamentoId })).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });
});

describe("reprovar, cancelar e concluir", () => {
  const item = { tipo: "SERVICO", itemId: "ser-01", quantidade: 1, valorUnitarioCentavos: 8_000 } as const;

  it("reprovar exige comentário e recusa os orçamentos pendentes", async () => {
    const id = await solicitar("vei-01", "Troca de óleo e filtros vencida.");
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    const o = dados(await enviarOrcamento(db, engrenagem, { manutencaoId: id, prazoDias: 1, itens: [item] }));

    expect(await reprovarManutencao(db, gestor, { manutencaoId: id, comentario: "  " })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("AGUARDANDO_APROVACAO");

    dados(await reprovarManutencao(db, gestor, { manutencaoId: id, comentario: "Fora do orçamento do mês." }));
    expect((await db.manutencao.findUniqueOrThrow({ where: { id } })).estado).toBe("REPROVADA");
    expect((await db.orcamento.findUniqueOrThrow({ where: { id: o.orcamentoId } })).estado).toBe("RECUSADO");
    const ultimo = await db.eventoManutencao.findFirstOrThrow({ where: { manutencaoId: id }, orderBy: [{ criadoEm: "desc" }, { id: "desc" }] });
    expect(ultimo).toMatchObject({ para: "REPROVADA", comentario: "Fora do orçamento do mês." });
  });

  it("o solicitante cancela a própria solicitação; depois de aberta, só o gestor", async () => {
    const a = await solicitar("vei-01", "Pneu careca no eixo traseiro.");
    dados(await cancelarManutencao(db, motorista, { manutencaoId: a, comentario: "Resolvido." }));
    expect((await db.manutencao.findUniqueOrThrow({ where: { id: a } })).estado).toBe("CANCELADA");
    expect(await cancelarManutencao(db, motorista, { manutencaoId: a })).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });

    const b = await solicitar("vei-01", "Pneu careca no eixo dianteiro.");
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: b }));
    expect(await cancelarManutencao(db, motorista, { manutencaoId: b })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    dados(await cancelarManutencao(db, gestor, { manutencaoId: b }));
    expect((await db.manutencao.findUniqueOrThrow({ where: { id: b } })).estado).toBe("CANCELADA");
  });

  it("concluir: quilometragem menor que a atual é recusada e nada muda", async () => {
    const id = await solicitar("vei-02", "Revisão dos 75 mil quilômetros.");
    dados(await abrirParaOrcamento(db, gestor, { manutencaoId: id }));
    const o = dados(await enviarOrcamento(db, rota, { manutencaoId: id, prazoDias: 1, itens: [item] }));
    dados(await aprovarOrcamento(db, gestor, { manutencaoId: id, orcamentoId: o.orcamentoId }));
    dados(await iniciarExecucao(db, rota, { manutencaoId: id }));

    const veiculo = await db.veiculo.findUniqueOrThrow({ where: { id: "vei-02" } });
    const antes = await contagens(id);
    expect(await concluirManutencao(db, rota, { manutencaoId: id, quilometragem: veiculo.quilometragem - 1 })).toMatchObject({
      ok: false,
      codigo: "VALIDACAO",
    });
    expect(await concluirManutencao(db, rota, { manutencaoId: id, quilometragem: 1.5 })).toMatchObject({ ok: false, codigo: "VALIDACAO" });
    expect(await contagens(id)).toEqual(antes);
    expect((await db.veiculo.findUniqueOrThrow({ where: { id: "vei-02" } })).estado).toBe("EM_MANUTENCAO");

    // Quilometragem igual à atual vale (≥).
    dados(await concluirManutencao(db, rota, { manutencaoId: id, quilometragem: veiculo.quilometragem }));
    expect((await db.veiculo.findUniqueOrThrow({ where: { id: "vei-02" } })).estado).toBe("ATIVO");
  });

  it("não devolve o veículo a ATIVO enquanto outra manutenção dele está em execução", async () => {
    const motoristaSul = await usuarioDoSeed(db, "usr-motorista-sul");
    const gestorSul = await usuarioDoSeed(db, "usr-gestor-sul");
    const ids: string[] = [];
    for (const descricao of ["Primeira revisão na mesma van.", "Segunda revisão na mesma van."]) {
      const id = dados(await solicitarManutencao(db, motoristaSul, { veiculoId: "vei-11", descricao, prioridade: "BAIXA" })).manutencaoId;
      dados(await abrirParaOrcamento(db, gestorSul, { manutencaoId: id }));
      const o = dados(await enviarOrcamento(db, rota, { manutencaoId: id, prazoDias: 1, itens: [item] }));
      dados(await aprovarOrcamento(db, gestorSul, { manutencaoId: id, orcamentoId: o.orcamentoId }));
      dados(await iniciarExecucao(db, rota, { manutencaoId: id }));
      ids.push(id);
    }
    const [primeira, segunda] = ids as [string, string];
    const km = (await db.veiculo.findUniqueOrThrow({ where: { id: "vei-11" } })).quilometragem;
    dados(await concluirManutencao(db, rota, { manutencaoId: primeira, quilometragem: km }));
    expect((await db.veiculo.findUniqueOrThrow({ where: { id: "vei-11" } })).estado).toBe("EM_MANUTENCAO");
    dados(await concluirManutencao(db, rota, { manutencaoId: segunda, quilometragem: km }));
    expect((await db.veiculo.findUniqueOrThrow({ where: { id: "vei-11" } })).estado).toBe("ATIVO");
  });
});
