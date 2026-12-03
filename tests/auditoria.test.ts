import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { criarCliente } from "@/lib/db";
import { registrarAuditoria } from "@/lib/auditoria";
import { URL_BANCO_TESTE } from "./setup-global";

const prisma = criarCliente(URL_BANCO_TESTE);

beforeAll(async () => {
  await prisma.auditoria.deleteMany();
  await prisma.unidade.deleteMany({ where: { id: "uni-teste" } });
  await prisma.usuario.deleteMany({ where: { id: "usr-teste" } });
  await prisma.usuario.create({
    data: { id: "usr-teste", nome: "Usuária de Teste", email: "teste@frota.demo", perfil: "ADMIN" },
  });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("registrarAuditoria (integração, SQLite de teste)", () => {
  it("grava a auditoria na mesma transação da escrita, com antes/depois em JSON", async () => {
    await prisma.$transaction(async (tx) => {
      const unidade = await tx.unidade.create({ data: { id: "uni-teste", nome: "Unidade Teste", cidade: "Cidade Teste" } });
      await registrarAuditoria(tx, {
        usuarioId: "usr-teste",
        acao: "CRIAR",
        entidade: "Unidade",
        entidadeId: unidade.id,
        depois: unidade,
      });
    });
    const registros = await prisma.auditoria.findMany({ where: { entidadeId: "uni-teste" } });
    expect(registros).toHaveLength(1);
    expect(registros[0]?.antes).toBeNull();
    expect(JSON.parse(registros[0]?.depois ?? "{}")).toMatchObject({ nome: "Unidade Teste" });
  });

  it("cai junto quando a transação falha (nada fica gravado)", async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.unidade.update({ where: { id: "uni-teste" }, data: { nome: "Nome Novo" } });
        await registrarAuditoria(tx, {
          usuarioId: "usr-teste",
          acao: "ATUALIZAR",
          entidade: "Unidade",
          entidadeId: "uni-teste",
          antes: { nome: "Unidade Teste" },
          depois: { nome: "Nome Novo" },
        });
        throw new Error("falha depois da auditoria");
      }),
    ).rejects.toThrow("falha depois da auditoria");

    expect(await prisma.auditoria.count({ where: { acao: "ATUALIZAR" } })).toBe(0);
    expect((await prisma.unidade.findUniqueOrThrow({ where: { id: "uni-teste" } })).nome).toBe("Unidade Teste");
  });

  it("recusa registro incompleto", async () => {
    await expect(
      prisma.$transaction((tx) =>
        registrarAuditoria(tx, { usuarioId: "usr-teste", acao: "CRIAR", entidade: "Unidade", entidadeId: "" }),
      ),
    ).rejects.toThrow(/incompleta/);
  });
});
