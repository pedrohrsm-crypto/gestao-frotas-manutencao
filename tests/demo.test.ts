/**
 * Modo demonstração (`DEMO_SOMENTE_LEITURA=1`): toda escrita de domínio é recusada no servidor,
 * com o erro tipado de sempre, sem gravar nada e sem auditoria. Sem a variável, tudo segue igual.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { registrarAuditoria } from "@/lib/auditoria";
import { alterarSituacaoOficina, criarOficina, editarOficina } from "@/lib/cadastros/oficinas";
import { alterarSituacaoPeca, criarPeca, editarPeca } from "@/lib/cadastros/pecas";
import { alterarSituacaoServico, criarServico, editarServico } from "@/lib/cadastros/servicos";
import { alterarSituacaoVeiculo, criarVeiculo, editarVeiculo } from "@/lib/cadastros/veiculos";
import { validarItemCatalogo, validarOficina, validarVeiculo } from "@/lib/cadastros/validacao";
import { exigirEscrita, MENSAGEM_DEMO, modoDemo } from "@/lib/demo";
import { prepararBancoDemo } from "@/lib/db";
import {
  abrirParaOrcamento,
  aprovarOrcamento,
  cancelarManutencao,
  concluirManutencao,
  enviarOrcamento,
  iniciarExecucao,
  reprovarManutencao,
  solicitarManutencao,
} from "@/lib/manutencao/servico";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { clienteDeTeste, limparBancoDeTeste, semearBancoDeTeste, usuarioDoSeed } from "./auxiliares/banco-seed";

const db = clienteDeTeste();
let admin: UsuarioComPerfil;
let gestor: UsuarioComPerfil;
let motorista: UsuarioComPerfil;
let oficina: UsuarioComPerfil;

beforeAll(async () => {
  semearBancoDeTeste();
  admin = await usuarioDoSeed(db, "usr-admin");
  gestor = await usuarioDoSeed(db, "usr-gestor-centro");
  motorista = await usuarioDoSeed(db, "usr-motorista-centro");
  oficina = await usuarioDoSeed(db, "usr-oficina-engrenagem");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await limparBancoDeTeste(db);
  await db.$disconnect();
});

async function fotografia() {
  return {
    unidades: await db.unidade.count(),
    veiculos: await db.veiculo.findMany({ orderBy: { id: "asc" } }),
    oficinas: await db.oficina.findMany({ orderBy: { id: "asc" } }),
    pecas: await db.peca.findMany({ orderBy: { id: "asc" } }),
    servicos: await db.servico.findMany({ orderBy: { id: "asc" } }),
    manutencoes: await db.manutencao.findMany({ orderBy: { id: "asc" } }),
    orcamentos: await db.orcamento.count(),
    eventos: await db.eventoManutencao.count(),
    auditorias: await db.auditoria.count(),
  };
}

function somenteLeitura(r: { ok: boolean }) {
  expect(r).toMatchObject({ ok: false, codigo: "SOMENTE_LEITURA", erro: MENSAGEM_DEMO });
}

describe("guarda central", () => {
  it("desligada por padrão: exigirEscrita devolve null", () => {
    expect(modoDemo()).toBe(false);
    expect(exigirEscrita()).toBeNull();
  });

  it("só o valor 1 liga o modo", () => {
    vi.stubEnv("DEMO_SOMENTE_LEITURA", "0");
    expect(modoDemo()).toBe(false);
    vi.stubEnv("DEMO_SOMENTE_LEITURA", "1");
    expect(modoDemo()).toBe(true);
    expect(exigirEscrita()).toEqual({ ok: false, codigo: "SOMENTE_LEITURA", erro: "Esta é uma demonstração somente leitura." });
  });

  it("a auditoria também recusa no modo demo (rede de segurança)", async () => {
    vi.stubEnv("DEMO_SOMENTE_LEITURA", "1");
    await expect(
      db.$transaction((tx) => registrarAuditoria(tx, { usuarioId: admin.id, acao: "CRIAR", entidade: "X", entidadeId: "1" })),
    ).rejects.toThrow(/demonstração/);
    expect(await db.auditoria.count({ where: { entidade: "X" } })).toBe(0);
  });
});

describe("modo demo ligado: nenhuma escrita de domínio passa", () => {
  it("cadastros e fluxo de manutenção recusam, sem gravar nada nem auditoria", async () => {
    const veiculo = await db.veiculo.findFirstOrThrow({ where: { unidadeId: gestor.unidadeId ?? "" } });
    const oficinaSeed = await db.oficina.findFirstOrThrow();
    const peca = await db.peca.findFirstOrThrow();
    const servico = await db.servico.findFirstOrThrow();
    const manutencao = await db.manutencao.findFirstOrThrow();
    const orcamento = await db.orcamento.findFirstOrThrow();
    const antes = await fotografia();

    vi.stubEnv("DEMO_SOMENTE_LEITURA", "1");

    // As entradas são válidas de propósito: a recusa tem de vir da guarda, não da validação.
    const veiculoNovo = { placa: "DEM0A00", modelo: "Teste", marca: "Teste", ano: "2024", tipo: "CARRO", quilometragem: "10", unidadeId: veiculo.unidadeId };
    expect(validarVeiculo(veiculoNovo).ok).toBe(true);
    somenteLeitura(await criarVeiculo(db, admin, veiculoNovo));
    somenteLeitura(await editarVeiculo(db, admin, veiculo.id, veiculoNovo));
    somenteLeitura(await alterarSituacaoVeiculo(db, admin, veiculo.id, "desativar"));

    const oficinaNova = { nome: "Oficina Demo", cnpj: "00.000.000/0001-00", cidade: "Cidade", telefone: "(00) 0000-0000" };
    expect(validarOficina(oficinaNova).ok).toBe(true);
    somenteLeitura(await criarOficina(db, admin, oficinaNova));
    somenteLeitura(await editarOficina(db, admin, oficinaSeed.id, oficinaNova));
    somenteLeitura(await alterarSituacaoOficina(db, admin, oficinaSeed.id, "desativar"));

    const item = { codigo: "DEM-1", nome: "Item demo", preco: "10,00" };
    expect(validarItemCatalogo(item).ok).toBe(true);
    somenteLeitura(await criarPeca(db, admin, item));
    somenteLeitura(await editarPeca(db, admin, peca.id, item));
    somenteLeitura(await alterarSituacaoPeca(db, admin, peca.id, "desativar"));
    somenteLeitura(await criarServico(db, admin, item));
    somenteLeitura(await editarServico(db, admin, servico.id, item));
    somenteLeitura(await alterarSituacaoServico(db, admin, servico.id, "desativar"));

    somenteLeitura(await solicitarManutencao(db, motorista, { veiculoId: veiculo.id, descricao: "Barulho no freio dianteiro.", prioridade: "ALTA" }));
    const id = { manutencaoId: manutencao.id };
    somenteLeitura(await abrirParaOrcamento(db, gestor, id));
    somenteLeitura(await enviarOrcamento(db, oficina, { ...id, prazoDias: 3, observacao: "", itens: [{ tipo: "PECA", itemId: peca.id, quantidade: 1, valorUnitarioCentavos: 1000 }] }));
    somenteLeitura(await aprovarOrcamento(db, gestor, { ...id, orcamentoId: orcamento.id }));
    somenteLeitura(await reprovarManutencao(db, gestor, { ...id, comentario: "Motivo qualquer" }));
    somenteLeitura(await cancelarManutencao(db, gestor, { ...id, comentario: "Motivo qualquer" }));
    somenteLeitura(await iniciarExecucao(db, oficina, id));
    somenteLeitura(await concluirManutencao(db, oficina, { ...id, quilometragem: 99_999 }));

    vi.unstubAllEnvs();
    expect(await fotografia()).toEqual(antes);
  });

  it("sem a variável, a mesma escrita segue funcionando (com auditoria)", async () => {
    const antes = await db.auditoria.count();
    const veiculo = await db.veiculo.findFirstOrThrow({ where: { unidadeId: gestor.unidadeId ?? "" } });
    const r = await criarVeiculo(db, admin, {
      placa: "DEM1B11",
      modelo: "Teste",
      marca: "Teste",
      ano: "2024",
      tipo: "CARRO",
      quilometragem: "10",
      unidadeId: veiculo.unidadeId,
    } as never);
    expect(r.ok).toBe(true);
    expect(await db.auditoria.count()).toBe(antes + 1);
  });
});

describe("banco da demonstração", () => {
  it("copia o seed para o diretório temporário e abre de lá", () => {
    const pasta = mkdtempSync(path.join(os.tmpdir(), "frota-teste-demo-"));
    const origem = path.join(pasta, "origem.db");
    writeFileSync(origem, "seed");
    const destino = path.join(pasta, "copia.db");
    const url = prepararBancoDemo(origem, destino);
    expect(url).toBe(`file:${destino}`);
    expect(existsSync(destino)).toBe(true);
    rmSync(pasta, { recursive: true, force: true });
  });

  it("falha com mensagem clara quando o seed não está no bundle", () => {
    expect(() => prepararBancoDemo("nao/existe.db")).toThrow(/build:demo/);
  });
});
