import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  alterarSituacaoVeiculo,
  criarVeiculo,
  editarVeiculo,
  listarVeiculos,
  obterVeiculo,
  unidadesDoPerfil,
} from "@/lib/cadastros/veiculos";
import { SEM_PERMISSAO } from "@/lib/cadastros/resultado";
import { prepararBase, prisma, USUARIOS, VEICULO_VALIDO } from "./ajuda-cadastros";

const { admin, gestorA, gestorB, motoristaA, oficina } = USUARIOS;

beforeAll(prepararBase);
afterAll(() => prisma.$disconnect());

beforeEach(async () => {
  await prisma.auditoria.deleteMany();
  await prisma.manutencao.deleteMany({ where: { id: { startsWith: "cad-" } } });
  await prisma.veiculo.deleteMany();
});

function erroDe(r: { ok: boolean }) {
  return r as { ok: false; erro: string; campos?: Record<string, string> };
}

describe("criarVeiculo", () => {
  it("gestor cria na própria unidade: grava o veículo (ATIVO) e a auditoria na mesma operação", async () => {
    const r = await criarVeiculo(prisma, gestorA, VEICULO_VALIDO);
    expect(r.ok).toBe(true);
    const veiculo = await prisma.veiculo.findUniqueOrThrow({ where: { placa: "CAD1A23" } });
    expect(veiculo).toMatchObject({ estado: "ATIVO", quilometragem: 1500, unidadeId: "cad-uni-a" });
    const auditorias = await prisma.auditoria.findMany({ where: { entidade: "Veiculo", entidadeId: veiculo.id } });
    expect(auditorias).toHaveLength(1);
    expect(auditorias[0]).toMatchObject({ acao: "CRIAR", usuarioId: gestorA.id, antes: null });
    expect(JSON.parse(auditorias[0]?.depois ?? "{}")).toMatchObject({ placa: "CAD1A23" });
  });

  it("admin cria em qualquer unidade", async () => {
    const r = await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, unidadeId: "cad-uni-b" });
    expect(r.ok).toBe(true);
  });

  it("recusa motorista e oficina, sem gravar nada", async () => {
    for (const quem of [motoristaA, oficina]) {
      const r = erroDe(await criarVeiculo(prisma, quem, VEICULO_VALIDO));
      expect(r.ok).toBe(false);
      expect(r.erro).toBe(SEM_PERMISSAO);
    }
    expect(await prisma.veiculo.count()).toBe(0);
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("recusa gestor criando em outra unidade", async () => {
    const r = erroDe(await criarVeiculo(prisma, gestorA, { ...VEICULO_VALIDO, unidadeId: "cad-uni-b" }));
    expect(r.erro).toBe(SEM_PERMISSAO);
    expect(await prisma.veiculo.count()).toBe(0);
  });

  it("placa duplicada vira erro de campo, sem segunda auditoria", async () => {
    await criarVeiculo(prisma, gestorA, VEICULO_VALIDO);
    const r = erroDe(await criarVeiculo(prisma, gestorA, { ...VEICULO_VALIDO, placa: "cad-1a23" }));
    expect(r.ok).toBe(false);
    expect(r.campos?.placa).toMatch(/já existe/i);
    expect(await prisma.auditoria.count()).toBe(1);
  });

  it("entrada inválida devolve erros por campo e não grava", async () => {
    const r = erroDe(await criarVeiculo(prisma, gestorA, { ...VEICULO_VALIDO, placa: "x", ano: "abc" }));
    expect(Object.keys(r.campos ?? {}).sort()).toEqual(["ano", "placa"]);
    expect(await prisma.veiculo.count()).toBe(0);
  });

  it("unidade inexistente é erro de campo", async () => {
    const r = erroDe(await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, unidadeId: "nao-existe" }));
    expect(r.campos?.unidadeId).toBeDefined();
  });
});

describe("editarVeiculo", () => {
  async function criar(placa = "CAD1A23", unidadeId = "cad-uni-a") {
    const r = await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, placa, unidadeId });
    if (!r.ok) throw new Error("preparação falhou");
    await prisma.auditoria.deleteMany();
    return r.id;
  }

  it("gestor edita veículo da própria unidade, com auditoria antes/depois", async () => {
    const id = await criar();
    const r = await editarVeiculo(prisma, gestorA, id, { ...VEICULO_VALIDO, modelo: "Modelo Novo", quilometragem: "2000" });
    expect(r.ok).toBe(true);
    expect(await prisma.veiculo.findUniqueOrThrow({ where: { id } })).toMatchObject({ modelo: "Modelo Novo", quilometragem: 2000 });
    const [auditoria] = await prisma.auditoria.findMany({ where: { entidadeId: id } });
    expect(auditoria?.acao).toBe("ATUALIZAR");
    expect(JSON.parse(auditoria?.antes ?? "{}")).toMatchObject({ modelo: "Modelo Teste", quilometragem: 1500 });
    expect(JSON.parse(auditoria?.depois ?? "{}")).toMatchObject({ modelo: "Modelo Novo", quilometragem: 2000 });
  });

  it("recusa gestor editando veículo de outra unidade (nada muda, sem auditoria)", async () => {
    const id = await criar("CAD1A24", "cad-uni-b");
    const r = erroDe(await editarVeiculo(prisma, gestorA, id, { ...VEICULO_VALIDO, placa: "CAD1A24", unidadeId: "cad-uni-b", modelo: "Invasor" }));
    expect(r.erro).toBe(SEM_PERMISSAO);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).modelo).toBe("Modelo Teste");
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("recusa gestor que tenta puxar veículo de outra unidade mandando a própria unidade como destino", async () => {
    const id = await criar("CAD1A24", "cad-uni-b");
    const r = erroDe(await editarVeiculo(prisma, gestorA, id, { ...VEICULO_VALIDO, placa: "CAD1A24", unidadeId: "cad-uni-a" }));
    expect(r.erro).toBe(SEM_PERMISSAO);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).unidadeId).toBe("cad-uni-b");
  });

  it("recusa gestor movendo veículo da própria unidade para outra", async () => {
    const id = await criar();
    const r = erroDe(await editarVeiculo(prisma, gestorA, id, { ...VEICULO_VALIDO, unidadeId: "cad-uni-b" }));
    expect(r.erro).toBe(SEM_PERMISSAO);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).unidadeId).toBe("cad-uni-a");
  });

  it("admin move veículo entre unidades", async () => {
    const id = await criar();
    expect((await editarVeiculo(prisma, admin, id, { ...VEICULO_VALIDO, unidadeId: "cad-uni-b" })).ok).toBe(true);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).unidadeId).toBe("cad-uni-b");
  });

  it("recusa motorista e oficina", async () => {
    const id = await criar();
    for (const quem of [motoristaA, oficina]) {
      expect(erroDe(await editarVeiculo(prisma, quem, id, VEICULO_VALIDO)).erro).toBe(SEM_PERMISSAO);
    }
  });

  it("id inexistente vira erro (não silêncio) e não grava auditoria", async () => {
    const r = erroDe(await editarVeiculo(prisma, admin, "nao-existe", VEICULO_VALIDO));
    expect(r.erro).toMatch(/não encontrado/i);
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("não troca a placa por uma de outro veículo", async () => {
    await criar("CAD1A23");
    const id2 = await criar("CAD1A24");
    const r = erroDe(await editarVeiculo(prisma, admin, id2, { ...VEICULO_VALIDO, placa: "CAD1A23" }));
    expect(r.campos?.placa).toBeDefined();
  });

  it("salvar com a própria placa não conta como duplicada", async () => {
    const id = await criar();
    expect((await editarVeiculo(prisma, admin, id, VEICULO_VALIDO)).ok).toBe(true);
  });
});

describe("alterarSituacaoVeiculo", () => {
  async function criar(unidadeId = "cad-uni-a", placa = "CAD1A23") {
    const r = await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, unidadeId, placa });
    if (!r.ok) throw new Error("preparação falhou");
    await prisma.auditoria.deleteMany();
    return r.id;
  }

  it("desativa (INATIVO, nunca apaga) com auditoria DESATIVAR e reativa", async () => {
    const id = await criar();
    expect((await alterarSituacaoVeiculo(prisma, gestorA, id, "desativar")).ok).toBe(true);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).estado).toBe("INATIVO");
    const [desativacao] = await prisma.auditoria.findMany({ where: { entidadeId: id } });
    expect(desativacao).toMatchObject({ acao: "DESATIVAR", usuarioId: gestorA.id });

    expect((await alterarSituacaoVeiculo(prisma, gestorA, id, "reativar")).ok).toBe(true);
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).estado).toBe("ATIVO");
    expect(await prisma.auditoria.count()).toBe(2);
  });

  it("recusa gestor de outra unidade, motorista e oficina", async () => {
    const id = await criar();
    for (const quem of [gestorB, motoristaA, oficina]) {
      expect(erroDe(await alterarSituacaoVeiculo(prisma, quem, id, "desativar")).erro).toBe(SEM_PERMISSAO);
    }
    expect((await prisma.veiculo.findUniqueOrThrow({ where: { id } })).estado).toBe("ATIVO");
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("não desativa veículo em manutenção nem repete a mesma situação; id inexistente é erro", async () => {
    const id = await criar();
    await prisma.veiculo.update({ where: { id }, data: { estado: "EM_MANUTENCAO" } });
    expect(erroDe(await alterarSituacaoVeiculo(prisma, admin, id, "desativar")).erro).toMatch(/em manutenção/i);
    await prisma.veiculo.update({ where: { id }, data: { estado: "ATIVO" } });
    expect(erroDe(await alterarSituacaoVeiculo(prisma, admin, id, "reativar")).ok).toBe(false);
    expect(erroDe(await alterarSituacaoVeiculo(prisma, admin, "nao-existe", "desativar")).erro).toMatch(/não encontrado/i);
  });
});

describe("leitura no servidor: lista, detalhe e unidades filtram pelo escopo do perfil", () => {
  let idA: string;
  let idB: string;
  beforeEach(async () => {
    const a = await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, placa: "CAD1A23", unidadeId: "cad-uni-a" });
    const b = await criarVeiculo(prisma, admin, { ...VEICULO_VALIDO, placa: "CAD1B23", unidadeId: "cad-uni-b", modelo: "Outro Modelo" });
    if (!a.ok || !b.ok) throw new Error("preparação falhou");
    [idA, idB] = [a.id, b.id];
  });

  const placas = (lista: { placa: string }[]) => lista.map((v) => v.placa).sort();

  it("admin vê todas; gestor só a própria unidade, mesmo pedindo outra unidade pela query", async () => {
    expect(placas(await listarVeiculos(prisma, admin, {}))).toEqual(["CAD1A23", "CAD1B23"]);
    expect(placas(await listarVeiculos(prisma, gestorA, {}))).toEqual(["CAD1A23"]);
    expect(await listarVeiculos(prisma, gestorA, { unidadeId: "cad-uni-b" })).toEqual([]);
    expect(placas(await listarVeiculos(prisma, motoristaA, {}))).toEqual(["CAD1A23"]);
  });

  it("oficina só vê veículo com manutenção com ela", async () => {
    expect(await listarVeiculos(prisma, oficina, {})).toEqual([]);
    await prisma.manutencao.create({
      data: { id: "cad-man-1", veiculoId: idB, solicitanteId: gestorB.id, descricao: "Teste", prioridade: "BAIXA", quilometragem: 1, oficinaId: "cad-ofi-1" },
    });
    expect(placas(await listarVeiculos(prisma, oficina, {}))).toEqual(["CAD1B23"]);
  });

  it("filtra por estado e busca por placa ou modelo; estado inválido é ignorado", async () => {
    await alterarSituacaoVeiculo(prisma, admin, idB, "desativar");
    expect(placas(await listarVeiculos(prisma, admin, { estado: "INATIVO" }))).toEqual(["CAD1B23"]);
    expect(placas(await listarVeiculos(prisma, admin, { estado: "ATIVO" }))).toEqual(["CAD1A23"]);
    expect(placas(await listarVeiculos(prisma, admin, { busca: "cad-1b" }))).toEqual(["CAD1B23"]);
    expect(placas(await listarVeiculos(prisma, admin, { busca: "Outro" }))).toEqual(["CAD1B23"]);
    expect(placas(await listarVeiculos(prisma, admin, { estado: "XYZ" }))).toEqual(["CAD1A23", "CAD1B23"]);
  });

  it("detalhe: gestor lê o da própria unidade; o de outra unidade volta como sem permissão", async () => {
    expect((await obterVeiculo(prisma, gestorA, idA)).ok).toBe(true);
    expect(await obterVeiculo(prisma, gestorA, idB)).toEqual({ ok: false, motivo: "semPermissao" });
    expect(await obterVeiculo(prisma, admin, "nao-existe")).toEqual({ ok: false, motivo: "naoEncontrado" });
    expect((await obterVeiculo(prisma, motoristaA, idA)).ok).toBe(true);
    expect(await obterVeiculo(prisma, oficina, idA)).toEqual({ ok: false, motivo: "semPermissao" });
  });

  it("unidades oferecidas: gestor só a própria; admin todas", async () => {
    expect((await unidadesDoPerfil(prisma, gestorA, "criar")).map((u) => u.id)).toEqual(["cad-uni-a"]);
    const todas = (await unidadesDoPerfil(prisma, admin, "criar")).map((u) => u.id);
    expect(todas).toEqual(expect.arrayContaining(["cad-uni-a", "cad-uni-b"]));
  });
});
