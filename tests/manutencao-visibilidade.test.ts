/**
 * Visibilidade no servidor (integração, seed real): MOTORISTA só as próprias; OFICINA só as abertas a
 * orçamento e as próprias, e nunca o orçamento de outra oficina; GESTOR só a própria unidade.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  catalogoParaOrcamento,
  detalharManutencao,
  listarManutencoes,
  veiculosParaSolicitar,
} from "@/lib/manutencao/consultas";
import { abrirParaOrcamento, aprovarOrcamento, cancelarManutencao } from "@/lib/manutencao/servico";
import { podeVer } from "@/lib/manutencao/visibilidade";
import { clienteDeTeste, limparBancoDeTeste, semearBancoDeTeste, usuarioDoSeed } from "./auxiliares/banco-seed";

const db = clienteDeTeste();

beforeAll(() => {
  semearBancoDeTeste();
});

afterAll(async () => {
  await limparBancoDeTeste(db);
  await db.$disconnect();
});

async function idsVisiveis(usuarioId: string, filtros = {}) {
  const usuario = await usuarioDoSeed(db, usuarioId);
  return (await listarManutencoes(db, usuario, filtros)).map((m) => m.id).sort();
}

describe("lista por perfil", () => {
  it("administrador vê todas as 11", async () => {
    expect(await idsVisiveis("usr-admin")).toHaveLength(11);
  });

  it("motorista vê só as próprias solicitações", async () => {
    expect(await idsVisiveis("usr-motorista-centro")).toEqual(["man-01", "man-05"]);
    expect(await idsVisiveis("usr-motorista-sul")).toEqual(["man-04", "man-10", "man-11"]);
    expect(await idsVisiveis("usr-motorista-norte")).toEqual(["man-06", "man-09"]);
  });

  it("gestor vê só a própria unidade", async () => {
    expect(await idsVisiveis("usr-gestor-centro")).toEqual(["man-01", "man-03", "man-05", "man-08"]);
    expect(await idsVisiveis("usr-gestor-norte")).toEqual(["man-02", "man-06", "man-09"]);
    expect(await idsVisiveis("usr-gestor-sul")).toEqual(["man-04", "man-07", "man-10", "man-11"]);
  });

  it("oficina vê as abertas a orçamento e as próprias — nem solicitadas, nem a execução de outra oficina", async () => {
    expect(await idsVisiveis("usr-oficina-engrenagem")).toEqual(["man-03", "man-04", "man-05", "man-06", "man-08"]);
    expect(await idsVisiveis("usr-oficina-pistao")).toEqual(["man-03", "man-04", "man-05", "man-06", "man-09"]);
    expect(await idsVisiveis("usr-oficina-rota")).toEqual(["man-03", "man-04", "man-05", "man-07", "man-10"]);
  });

  it("os filtros por estado, prioridade e unidade somam ao escopo do perfil, nunca o ampliam", async () => {
    expect(await idsVisiveis("usr-admin", { estado: "CONCLUIDA" })).toEqual(["man-08", "man-09"]);
    expect(await idsVisiveis("usr-admin", { prioridade: "ALTA" })).toEqual(["man-03", "man-05", "man-07", "man-09"]);
    expect(await idsVisiveis("usr-admin", { unidadeId: "uni-sul" })).toEqual(["man-04", "man-07", "man-10", "man-11"]);
    expect(await idsVisiveis("usr-gestor-centro", { unidadeId: "uni-sul" })).toEqual([]);
    expect(await idsVisiveis("usr-motorista-centro", { estado: "CONCLUIDA" })).toEqual([]);
    expect(await idsVisiveis("usr-oficina-rota", { estado: "EM_EXECUCAO" })).toEqual(["man-07"]);
    expect(await idsVisiveis("usr-oficina-rota", { estado: "CONCLUIDA" })).toEqual([]);
  });

  it("a lista (filtro do banco) e o registro (pode) concordam para todo usuário × toda manutenção do seed", async () => {
    const usuarios = await db.usuario.findMany({ select: { id: true } });
    const todas = await db.manutencao.findMany({
      select: {
        id: true,
        estado: true,
        solicitanteId: true,
        oficinaId: true,
        veiculo: { select: { unidadeId: true } },
        orcamentos: { select: { oficinaId: true } },
      },
    });
    expect(usuarios).toHaveLength(10);
    expect(todas).toHaveLength(11);
    for (const { id } of usuarios) {
      const usuario = await usuarioDoSeed(db, id);
      const pelaLista = await idsVisiveis(id);
      const pelaRegra = todas.filter((m) => podeVer(usuario, m)).map((m) => m.id).sort();
      expect(pelaLista, `usuário ${id}`).toEqual(pelaRegra);
    }
  });
});

describe("detalhe", () => {
  it("oficina vê só o próprio orçamento — nunca o da concorrente — e nada da concorrente na linha do tempo", async () => {
    const pistao = await usuarioDoSeed(db, "usr-oficina-pistao");
    const detalhe = await detalharManutencao(db, pistao, "man-05");
    expect(detalhe?.orcamentos.map((o) => o.id)).toEqual(["orc-05b"]);
    expect(detalhe?.orcamentos[0]?.oficina.nome).toBe("Centro Automotivo Pistão");
    // A concorrente (Engrenagem) enviou o primeiro orçamento; o evento dela não aparece para o Pistão.
    expect(detalhe?.eventos.map((e) => e.usuario.nome)).not.toContain("Helena Costa");

    const engrenagem = await usuarioDoSeed(db, "usr-oficina-engrenagem");
    const doOutro = await detalharManutencao(db, engrenagem, "man-05");
    expect(doOutro?.orcamentos.map((o) => o.id)).toEqual(["orc-05a"]);
    expect(doOutro?.eventos.map((e) => e.usuario.nome)).toContain("Helena Costa");
  });

  it("oficina que ainda não orçou vê a manutenção aberta, mas nenhum orçamento", async () => {
    const rota = await usuarioDoSeed(db, "usr-oficina-rota");
    const detalhe = await detalharManutencao(db, rota, "man-05");
    expect(detalhe).not.toBeNull();
    expect(detalhe?.orcamentos).toEqual([]);
    expect(detalhe?.transicoes.map((t) => t.acao)).toEqual(["orcar"]);
  });

  it("oficina não abre manutenção que não é aberta nem sua (solicitada, ou execução de outra)", async () => {
    const pistao = await usuarioDoSeed(db, "usr-oficina-pistao");
    expect(await detalharManutencao(db, pistao, "man-01")).toBeNull();
    expect(await detalharManutencao(db, pistao, "man-07")).toBeNull();
    expect(await detalharManutencao(db, pistao, "man-10")).toBeNull();
  });

  it("depois da aprovação, a oficina derrotada ainda vê a própria (recusada) e a vencedora executa", async () => {
    const engrenagem = await usuarioDoSeed(db, "usr-oficina-engrenagem");
    const detalhe = await detalharManutencao(db, engrenagem, "man-06");
    expect(detalhe?.estado).toBe("APROVADA");
    expect(detalhe?.orcamentos.map((o) => [o.id, o.estado])).toEqual([["orc-06b", "RECUSADO"]]);
    expect(detalhe?.transicoes).toEqual([]);

    const pistao = await usuarioDoSeed(db, "usr-oficina-pistao");
    expect((await detalharManutencao(db, pistao, "man-06"))?.transicoes.map((t) => t.acao)).toEqual(["executar"]);
  });

  it("motorista vê a própria solicitação e a linha do tempo, mas nenhum orçamento; não vê a de outro", async () => {
    const motorista = await usuarioDoSeed(db, "usr-motorista-centro");
    const detalhe = await detalharManutencao(db, motorista, "man-05");
    expect(detalhe).not.toBeNull();
    expect(detalhe?.orcamentos).toEqual([]);
    expect(detalhe?.eventos.length).toBeGreaterThan(0);
    expect(await detalharManutencao(db, motorista, "man-04")).toBeNull();
    expect(await detalharManutencao(db, motorista, "man-02")).toBeNull();
  });

  it("gestor vê todos os orçamentos da própria unidade e nada de outra unidade", async () => {
    const gestor = await usuarioDoSeed(db, "usr-gestor-centro");
    const detalhe = await detalharManutencao(db, gestor, "man-05");
    expect(detalhe?.orcamentos.map((o) => o.id).sort()).toEqual(["orc-05a", "orc-05b"]);
    expect(detalhe?.transicoes.map((t) => t.acao)).toEqual(["aprovar", "reprovar", "cancelar"]);
    expect(await detalharManutencao(db, gestor, "man-07")).toBeNull();
  });

  it("detalhe traz os itens com nome e valor para o gestor", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    const detalhe = await detalharManutencao(db, admin, "man-05");
    const o = detalhe?.orcamentos.find((x) => x.id === "orc-05a");
    expect(o?.totalCentavos).toBe(21_000 + 35_000);
    expect(o?.itens.map((i) => i.peca?.nome ?? i.servico?.nome)).toEqual(
      expect.arrayContaining(["Correia dentada", "Troca de correia dentada"]),
    );
  });

  it("id inexistente → null", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    expect(await detalharManutencao(db, admin, "nao-existe")).toBeNull();
  });
});

describe("ações sobre o que o perfil não vê", () => {
  it("gestor de outra unidade e motorista alheio não agem (não encontrada) e nada é gravado", async () => {
    const gestorNorte = await usuarioDoSeed(db, "usr-gestor-norte");
    const motoristaNorte = await usuarioDoSeed(db, "usr-motorista-norte");
    const antes = await db.auditoria.count();
    expect(await abrirParaOrcamento(db, gestorNorte, { manutencaoId: "man-01" })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
    expect(await cancelarManutencao(db, motoristaNorte, { manutencaoId: "man-01" })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
    expect(await aprovarOrcamento(db, gestorNorte, { manutencaoId: "man-05", orcamentoId: "orc-05a" })).toMatchObject({ ok: false, codigo: "NAO_ENCONTRADO" });
    expect(await db.auditoria.count()).toBe(antes);
    expect((await db.manutencao.findUniqueOrThrow({ where: { id: "man-01" } })).estado).toBe("SOLICITADA");
  });

  it("oficina não aprova nem com o id do orçamento da concorrente", async () => {
    const rota = await usuarioDoSeed(db, "usr-oficina-rota");
    expect(await aprovarOrcamento(db, rota, { manutencaoId: "man-05", orcamentoId: "orc-05a" })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect((await db.orcamento.findUniqueOrThrow({ where: { id: "orc-05a" } })).estado).toBe("ENVIADO");
  });
});

describe("apoio às telas", () => {
  it("veículos para solicitar: unidade própria sem inativos; administrador, todos os ativos", async () => {
    const motorista = await usuarioDoSeed(db, "usr-motorista-centro");
    expect((await veiculosParaSolicitar(db, motorista)).map((v) => v.placa)).toEqual(["FRT1A01", "FRT1A02", "FRT2B03"]);
    const admin = await usuarioDoSeed(db, "usr-admin");
    expect(await veiculosParaSolicitar(db, admin)).toHaveLength(11);
    const oficina = await usuarioDoSeed(db, "usr-oficina-rota");
    expect(await veiculosParaSolicitar(db, oficina)).toEqual([]);
  });

  it("catálogo só com itens ativos", async () => {
    await db.peca.update({ where: { id: "pec-10" }, data: { ativo: false } });
    try {
      const { pecas, servicos } = await catalogoParaOrcamento(db);
      expect(pecas.map((p) => p.id)).not.toContain("pec-10");
      expect(pecas).toHaveLength(9);
      expect(servicos).toHaveLength(8);
    } finally {
      await db.peca.update({ where: { id: "pec-10" }, data: { ativo: true } });
    }
  });
});
