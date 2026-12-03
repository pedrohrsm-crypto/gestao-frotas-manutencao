import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { alterarSituacaoOficina, criarOficina, editarOficina, listarOficinas } from "@/lib/cadastros/oficinas";
import { alterarSituacaoPeca, criarPeca, editarPeca, listarPecas } from "@/lib/cadastros/pecas";
import { alterarSituacaoServico, criarServico, editarServico, listarServicos } from "@/lib/cadastros/servicos";
import { SEM_PERMISSAO } from "@/lib/cadastros/resultado";
import { prepararBase, prisma, USUARIOS } from "./ajuda-cadastros";

const { admin, gestorA, motoristaA, oficina } = USUARIOS;

beforeAll(prepararBase);
afterAll(() => prisma.$disconnect());
beforeEach(async () => {
  await prisma.auditoria.deleteMany();
  await prisma.peca.deleteMany();
  await prisma.servico.deleteMany();
  await prisma.oficina.deleteMany({ where: { id: { not: "cad-ofi-1" } } });
});

/** O que os testes de catálogo usam das tabelas de peça e serviço (iguais nas duas). */
type Tabela = {
  findMany(): Promise<{ id: string; codigo: string; precoCentavos: number; ativo: boolean }[]>;
  count(): Promise<number>;
  findUniqueOrThrow(argumentos: { where: { id: string } }): Promise<{ ativo: boolean }>;
};

const erroDe = (r: { ok: boolean }) => r as { ok: false; erro: string; campos?: Record<string, string> };

describe.each([
  {
    nome: "peça",
    entidade: "Peca",
    criar: criarPeca,
    editar: editarPeca,
    alterar: alterarSituacaoPeca,
    listar: listarPecas,
    ler: (): Tabela => prisma.peca,
  },
  {
    nome: "serviço",
    entidade: "Servico",
    criar: criarServico,
    editar: editarServico,
    alterar: alterarSituacaoServico,
    listar: listarServicos,
    ler: (): Tabela => prisma.servico,
  },
])("catálogo de $nome", ({ entidade, criar, editar, alterar, listar, ler }) => {
  const entrada = { codigo: "xx-100", nome: "Item de Teste", preco: "1.234,56" };

  it("gestor cria com preço em centavos inteiros e código em maiúsculas, com auditoria", async () => {
    const r = await criar(prisma, gestorA, entrada);
    expect(r.ok).toBe(true);
    const [registro] = await ler().findMany();
    expect(registro).toMatchObject({ codigo: "XX-100", precoCentavos: 123456, ativo: true });
    const [auditoria] = await prisma.auditoria.findMany({ where: { entidade } });
    expect(auditoria).toMatchObject({ acao: "CRIAR", usuarioId: gestorA.id, entidadeId: registro?.id });
  });

  it("recusa motorista e oficina (oficina só lê)", async () => {
    for (const quem of [motoristaA, oficina]) {
      expect(erroDe(await criar(prisma, quem, entrada)).erro).toBe(SEM_PERMISSAO);
    }
    expect(await ler().count()).toBe(0);
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("preço negativo e código repetido são erros de campo", async () => {
    expect(erroDe(await criar(prisma, admin, { ...entrada, preco: "-1,00" })).campos?.preco).toBeDefined();
    await criar(prisma, admin, entrada);
    expect(erroDe(await criar(prisma, admin, entrada)).campos?.codigo).toMatch(/já existe/i);
    expect(await ler().count()).toBe(1);
  });

  it("edita com auditoria antes/depois; id inexistente e código de outro item são erros", async () => {
    const criado = await criar(prisma, admin, entrada);
    if (!criado.ok) throw new Error("preparação falhou");
    await criar(prisma, admin, { ...entrada, codigo: "XX-200" });
    await prisma.auditoria.deleteMany();

    expect((await editar(prisma, gestorA, criado.id, { ...entrada, preco: "50" })).ok).toBe(true);
    const [auditoria] = await prisma.auditoria.findMany();
    expect(JSON.parse(auditoria?.antes ?? "{}")).toMatchObject({ precoCentavos: 123456 });
    expect(JSON.parse(auditoria?.depois ?? "{}")).toMatchObject({ precoCentavos: 5000 });

    expect(erroDe(await editar(prisma, admin, "nao-existe", entrada)).erro).toMatch(/não encontrado/i);
    expect(erroDe(await editar(prisma, admin, criado.id, { ...entrada, codigo: "XX-200" })).campos?.codigo).toBeDefined();
    expect(erroDe(await editar(prisma, motoristaA, criado.id, entrada)).erro).toBe(SEM_PERMISSAO);
  });

  it("desativa e reativa com auditoria; recusa perfil sem permissão; não repete", async () => {
    const criado = await criar(prisma, admin, entrada);
    if (!criado.ok) throw new Error("preparação falhou");
    await prisma.auditoria.deleteMany();
    expect(erroDe(await alterar(prisma, oficina, criado.id, "desativar")).erro).toBe(SEM_PERMISSAO);
    expect((await alterar(prisma, gestorA, criado.id, "desativar")).ok).toBe(true);
    expect((await ler().findUniqueOrThrow({ where: { id: criado.id } })).ativo).toBe(false);
    expect(erroDe(await alterar(prisma, gestorA, criado.id, "desativar")).ok).toBe(false);
    expect((await alterar(prisma, gestorA, criado.id, "reativar")).ok).toBe(true);
    expect((await prisma.auditoria.findMany({ orderBy: { criadoEm: "asc" } })).map((a) => a.acao)).toEqual(["DESATIVAR", "ATUALIZAR"]);
    expect(erroDe(await alterar(prisma, admin, "nao-existe", "desativar")).erro).toMatch(/não encontrado/i);
  });

  it("lista filtra por situação e busca; motorista não lê", async () => {
    const a = await criar(prisma, admin, entrada);
    await criar(prisma, admin, { codigo: "YY-1", nome: "Outro Item", preco: "1" });
    if (!a.ok) throw new Error("preparação falhou");
    await alterar(prisma, admin, a.id, "desativar");
    expect((await listar(prisma, oficina, { ativo: false })).map((x) => x.codigo)).toEqual(["XX-100"]);
    expect((await listar(prisma, oficina, { busca: "outro" })).map((x) => x.codigo)).toEqual(["YY-1"]);
    expect((await listar(prisma, oficina, { busca: "yy" })).map((x) => x.codigo)).toEqual(["YY-1"]);
    expect(await listar(prisma, motoristaA, {})).toEqual([]);
  });
});

describe("oficinas", () => {
  const entrada = { nome: "Cad Oficina Dois", cnpj: "00.000.902/0001-02", cidade: "Cidade B", telefone: "(00) 4000-0902" };

  it("gestor cria, edita e desativa com auditoria; recusa motorista e oficina", async () => {
    const r = await criarOficina(prisma, gestorA, entrada);
    if (!r.ok) throw new Error("falhou");
    expect((await editarOficina(prisma, gestorA, r.id, { ...entrada, cidade: "Cidade C" })).ok).toBe(true);
    expect((await alterarSituacaoOficina(prisma, gestorA, r.id, "desativar")).ok).toBe(true);
    expect((await prisma.oficina.findUniqueOrThrow({ where: { id: r.id } })).ativo).toBe(false);
    expect((await prisma.auditoria.findMany({ orderBy: { criadoEm: "asc" } })).map((a) => a.acao)).toEqual(["CRIAR", "ATUALIZAR", "DESATIVAR"]);

    await prisma.auditoria.deleteMany();
    for (const quem of [motoristaA, oficina]) {
      expect(erroDe(await criarOficina(prisma, quem, { ...entrada, nome: "Outra", cnpj: "00.000.903/0001-03" })).erro).toBe(SEM_PERMISSAO);
      expect(erroDe(await editarOficina(prisma, quem, r.id, entrada)).erro).toBe(SEM_PERMISSAO);
      expect(erroDe(await alterarSituacaoOficina(prisma, quem, r.id, "reativar")).erro).toBe(SEM_PERMISSAO);
    }
    expect(await prisma.auditoria.count()).toBe(0);
  });

  it("nome e CNPJ únicos; id inexistente é erro", async () => {
    await criarOficina(prisma, admin, entrada);
    const duplicada = erroDe(await criarOficina(prisma, admin, entrada));
    expect(Object.keys(duplicada.campos ?? {}).sort()).toEqual(["cnpj", "nome"]);
    expect(erroDe(await editarOficina(prisma, admin, "nao-existe", entrada)).erro).toMatch(/não encontrad/i);
    expect(erroDe(await alterarSituacaoOficina(prisma, admin, "nao-existe", "desativar")).erro).toMatch(/não encontrad/i);
  });

  it("lista filtra por situação e busca; motorista não lê", async () => {
    await criarOficina(prisma, admin, entrada);
    expect((await listarOficinas(prisma, oficina, { busca: "dois" })).map((o) => o.nome)).toEqual(["Cad Oficina Dois"]);
    expect((await listarOficinas(prisma, oficina, { ativo: false })).map((o) => o.nome)).toEqual([]);
    expect(await listarOficinas(prisma, motoristaA, {})).toEqual([]);
  });
});
