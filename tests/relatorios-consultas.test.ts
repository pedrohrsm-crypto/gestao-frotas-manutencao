/**
 * Relatórios, histórico e auditoria contra o seed real (banco de teste próprio do arquivo):
 * escopo por perfil, período, agregações e recusa de perfis sem acesso (inclusive na rota CSV).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { UsuarioSessao } from "@/lib/sessao";
import { lerFiltros } from "@/lib/relatorios/filtros";
import { manutencoesParaRelatorio } from "@/lib/relatorios/consultas";
import { montarRelatorio, type IdRelatorio } from "@/lib/relatorios/montar";
import { historicoDoVeiculo } from "@/lib/relatorios/historico";
import { detalharAuditoria, jsonLegivel, lerFiltrosAuditoria, listarAuditoria, TAMANHO_PAGINA } from "@/lib/relatorios/auditoria";
import { clienteDeTeste, limparBancoDeTeste, semearBancoDeTeste, usuarioDoSeed } from "./auxiliares/banco-seed";

const sessao = vi.hoisted(() => ({ atual: null as UsuarioSessao | null }));
vi.mock("@/lib/sessao", () => ({ usuarioAtual: async () => sessao.atual }));

const db = clienteDeTeste();

beforeAll(() => {
  semearBancoDeTeste();
});

afterAll(async () => {
  await limparBancoDeTeste(db);
  await db.$disconnect();
});

async function relatorio(usuarioId: string, id: IdRelatorio, parametros: Record<string, string> = {}, destino: "tela" | "csv" = "csv") {
  const usuario = await usuarioDoSeed(db, usuarioId);
  const lidos = lerFiltros(usuario, parametros);
  if (!lidos.ok) throw new Error(lidos.erro);
  return montarRelatorio(id, await manutencoesParaRelatorio(db, usuario, lidos.filtros), destino);
}

describe("relatório: manutenções por estado", () => {
  it("administrador: as 11 do seed, distribuídas pelos 8 estados", async () => {
    const r = await relatorio("usr-admin", "manutencoes-por-estado");
    expect(r.cabecalho).toEqual(["Estado", "Quantidade"]);
    expect(r.linhas).toEqual([
      ["Solicitada", "2"],
      ["Em orçamento", "2"],
      ["Aguardando aprovação", "1"],
      ["Aprovada", "1"],
      ["Em execução", "1"],
      ["Concluída", "2"],
      ["Reprovada", "1"],
      ["Cancelada", "1"],
    ]);
  });

  it("gestor vê só a própria unidade, mesmo pedindo outra pela URL", async () => {
    const r = await relatorio("usr-gestor-centro", "manutencoes-por-estado", { unidade: "uni-sul" });
    const total = r.linhas.reduce((soma, l) => soma + Number(l[1]), 0);
    expect(total).toBe(4); // man-01, 03, 05, 08 (Centro)
  });
});

describe("relatório: custo por veículo e por oficina", () => {
  it("custo por veículo (administrador, CSV): reais com vírgula, maior primeiro", async () => {
    const r = await relatorio("usr-admin", "custo-por-veiculo");
    expect(r.cabecalho).toEqual(["Placa", "Modelo", "Unidade", "Manutenções", "Total aprovado (R$)"]);
    expect(r.linhas).toEqual([
      ["FRT4D07", "Caminhão Leve 3/4", "Unidade Norte", "1", "1240,00"],
      ["FRT4D10", "Caminhão Toco 6t", "Unidade Sul", "1", "1178,00"],
      ["FRT1A05", "Compacto 1.0", "Unidade Norte", "1", "310,50"],
      ["FRT1A01", "Compacto 1.0", "Unidade Centro", "1", "120,00"],
    ]);
  });

  it("na tela o dinheiro sai formatado em reais", async () => {
    const r = await relatorio("usr-admin", "custo-por-veiculo", {}, "tela");
    expect(r.linhas[0]?.[4]?.replace(/\s/g, " ")).toBe("R$ 1.240,00");
  });

  it("filtro de unidade do administrador", async () => {
    const r = await relatorio("usr-admin", "custo-por-veiculo", { unidade: "uni-norte" });
    expect(r.linhas.map((l) => l[0])).toEqual(["FRT4D07", "FRT1A05"]);
  });

  it("gestor: só a própria unidade", async () => {
    const r = await relatorio("usr-gestor-norte", "custo-por-veiculo");
    expect(r.linhas.map((l) => l[0])).toEqual(["FRT4D07", "FRT1A05"]);
  });

  it("custo por oficina soma os orçamentos aprovados", async () => {
    const r = await relatorio("usr-admin", "custo-por-oficina");
    expect(r.cabecalho).toEqual(["Oficina", "Manutenções", "Total aprovado (R$)"]);
    expect(r.linhas).toEqual([
      ["Centro Automotivo Pistão", "2", "1550,50"],
      ["Oficina Diesel Rota", "1", "1178,00"],
      ["Oficina Engrenagem", "1", "120,00"],
    ]);
  });
});

describe("relatório: tempo médio até a conclusão", () => {
  it("dias entre solicitação e conclusão, por unidade, só das concluídas", async () => {
    const r = await relatorio("usr-admin", "tempo-medio");
    expect(r.cabecalho).toEqual(["Unidade", "Concluídas", "Tempo médio (dias)"]);
    expect(r.linhas).toEqual([
      ["Unidade Centro", "1", "3,3"],
      ["Unidade Norte", "1", "4,3"],
    ]);
  });
});

describe("filtro de período", () => {
  it("'de' e 'até' são inclusivos, no fuso de Brasília", async () => {
    // man-01 abriu 30/11 18:00 (Brasília) e man-02 abriu 01/12 18:00.
    const so30 = await relatorio("usr-admin", "manutencoes-por-estado", { de: "2026-11-30", ate: "2026-11-30" });
    expect(so30.linhas.reduce((s, l) => s + Number(l[1]), 0)).toBe(1);
    const ate01 = await relatorio("usr-admin", "manutencoes-por-estado", { de: "2026-11-30", ate: "2026-12-01" });
    expect(ate01.linhas.reduce((s, l) => s + Number(l[1]), 0)).toBe(2);
    const vazio = await relatorio("usr-admin", "manutencoes-por-estado", { de: "2027-01-01" });
    expect(vazio.linhas.reduce((s, l) => s + Number(l[1]), 0)).toBe(0);
  });

  it("recusa data inexistente e período invertido", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    expect(lerFiltros(admin, { de: "2026-02-30" })).toMatchObject({ ok: false });
    expect(lerFiltros(admin, { de: "31/11/2026" })).toMatchObject({ ok: false });
    expect(lerFiltros(admin, { de: "2026-12-02", ate: "2026-12-01" })).toMatchObject({ ok: false });
  });
});

describe("quem não pode ver relatórios", () => {
  it.each(["usr-motorista-centro", "usr-oficina-engrenagem"])("%s: filtros recusam e a consulta devolve vazio", async (id) => {
    const usuario = await usuarioDoSeed(db, id);
    expect(lerFiltros(usuario, {})).toMatchObject({ ok: false });
    expect(await manutencoesParaRelatorio(db, usuario, {})).toEqual([]);
  });

  it("gestor sem unidade não vê nada", () => {
    expect(lerFiltros({ id: "x", perfil: "GESTOR", unidadeId: null, oficinaId: null }, {})).toMatchObject({ ok: false });
  });
});

describe("rota CSV: sessão e permissão no servidor", () => {
  async function pedir(usuarioId: string | null, relatorioId: string, consulta = "") {
    sessao.atual = usuarioId ? ((await usuarioDoSeed(db, usuarioId)) as UsuarioSessao) : null;
    const { GET } = await import("../src/app/(app)/relatorios/[relatorio]/csv/route");
    const { NextRequest } = await import("next/server");
    return GET(new NextRequest(`http://localhost/relatorios/${relatorioId}/csv${consulta}`), {
      params: Promise.resolve({ relatorio: relatorioId }),
    });
  }

  it("sem sessão: 401", async () => {
    expect((await pedir(null, "custo-por-veiculo")).status).toBe(401);
  });

  it.each(["usr-motorista-centro", "usr-oficina-engrenagem"])("%s: 403", async (id) => {
    const resposta = await pedir(id, "custo-por-veiculo");
    expect(resposta.status).toBe(403);
    expect(await resposta.text()).not.toContain("FRT");
  });

  it("relatório desconhecido: 404; data inválida: 400", async () => {
    expect((await pedir("usr-admin", "nao-existe")).status).toBe(404);
    expect((await pedir("usr-admin", "custo-por-veiculo", "?de=ontem")).status).toBe(400);
  });

  it("gestor baixa CSV da própria unidade com cabeçalho, tipo e BOM", async () => {
    const resposta = await pedir("usr-gestor-norte", "custo-por-veiculo", "?unidade=uni-sul");
    expect(resposta.status).toBe(200);
    expect(resposta.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(resposta.headers.get("content-disposition")).toContain("custo-por-veiculo.csv");
    const bytes = new Uint8Array(await resposta.clone().arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]); // BOM UTF-8 (text() o descartaria)
    const corpo = await resposta.text();
    expect(corpo.startsWith("Placa;Modelo;Unidade;Manutenções;Total aprovado (R$)\r\n")).toBe(true);
    expect(corpo).toContain("FRT4D07;Caminhão Leve 3/4;Unidade Norte;1;1240,00");
    expect(corpo).not.toContain("FRT4D10"); // Sul: fora do escopo do gestor Norte
  });
});

describe("histórico do veículo", () => {
  it("administrador: linha do tempo do mais novo ao mais antigo, com total gasto", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    const h = await historicoDoVeiculo(db, admin, "vei-01");
    expect(h.linhas.map((l) => l.id)).toEqual(["man-01", "man-08"]);
    expect(h.linhas[1]).toMatchObject({ estado: "CONCLUIDA", oficina: "Oficina Engrenagem", totalAprovadoCentavos: 12000 });
    expect(h.totalGastoCentavos).toBe(12000);
  });

  it("motorista vê só as próprias solicitações e nenhum valor", async () => {
    const motorista = await usuarioDoSeed(db, "usr-motorista-centro");
    const h = await historicoDoVeiculo(db, motorista, "vei-01");
    expect(h.linhas.map((l) => l.id)).toEqual(["man-01"]);
    const comValor = await historicoDoVeiculo(db, await usuarioDoSeed(db, "usr-motorista-norte"), "vei-07");
    expect(comValor.linhas.map((l) => l.id)).toEqual(["man-09"]);
    expect(comValor.linhas[0]?.totalAprovadoCentavos).toBeNull();
    expect(comValor.totalGastoCentavos).toBeNull();
  });

  it("oficina vê o valor só do orçamento aprovado que é dela", async () => {
    const engrenagem = await usuarioDoSeed(db, "usr-oficina-engrenagem");
    const proprio = await historicoDoVeiculo(db, engrenagem, "vei-01");
    expect(proprio.linhas.find((l) => l.id === "man-08")?.totalAprovadoCentavos).toBe(12000);
    const alheio = await historicoDoVeiculo(db, engrenagem, "vei-07");
    expect(alheio.linhas).toEqual([]); // manutenção da outra oficina nem aparece
  });

  it("gestor de outra unidade não vê o histórico", async () => {
    const h = await historicoDoVeiculo(db, await usuarioDoSeed(db, "usr-gestor-sul"), "vei-01");
    expect(h.linhas).toEqual([]);
  });
});

describe("auditoria", () => {
  it("só o administrador lê; os demais perfis recebem null", async () => {
    for (const id of ["usr-gestor-centro", "usr-oficina-pistao", "usr-motorista-sul"]) {
      const usuario = await usuarioDoSeed(db, id);
      expect(await listarAuditoria(db, usuario, { pagina: 1 })).toBeNull();
      expect(await detalharAuditoria(db, usuario, "qualquer")).toBeNull();
    }
  });

  it("lista paginada com filtros de entidade, ação, usuário e período", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    const todos = await listarAuditoria(db, admin, { pagina: 1 });
    expect(todos?.total).toBe(36);
    expect(todos?.registros).toHaveLength(TAMANHO_PAGINA);
    expect(todos?.totalPaginas).toBe(2);
    const segunda = await listarAuditoria(db, admin, { pagina: 2 });
    expect(segunda?.registros).toHaveLength(36 - TAMANHO_PAGINA);
    const alem = await listarAuditoria(db, admin, { pagina: 99 });
    expect(alem?.pagina).toBe(2); // página fora do limite cai na última

    const transicoes = await listarAuditoria(db, admin, { pagina: 1, acao: "TRANSICAO", entidade: "Manutencao" });
    expect(transicoes?.total).toBe(25);
    const doGestor = await listarAuditoria(db, admin, { pagina: 1, usuarioId: "usr-gestor-sul" });
    expect(doGestor?.registros.every((r) => r.usuario.nome === "Daniela Prado")).toBe(true);
    // O registro nasce com a data real da escrita (não a data fictícia do seed): período antigo não pega nada.
    expect((await listarAuditoria(db, admin, { pagina: 1, de: "2000-01-01", ate: "2000-01-02" }))?.total).toBe(0);
    expect((await listarAuditoria(db, admin, { pagina: 1, de: "2000-01-01" }))?.total).toBe(36);
  });

  it("detalhe mostra antes e depois legíveis", async () => {
    const admin = await usuarioDoSeed(db, "usr-admin");
    const lista = await listarAuditoria(db, admin, { pagina: 1, acao: "TRANSICAO", entidade: "Manutencao", usuarioId: "usr-gestor-norte" });
    const id = lista?.registros[0]?.id;
    expect(id).toBeDefined();
    const detalhe = await detalharAuditoria(db, admin, id ?? "");
    expect(jsonLegivel(detalhe?.antes ?? null)).toMatch(/"estado": "/);
    expect(jsonLegivel(detalhe?.depois ?? null)).toMatch(/"estado": "/);
    expect(jsonLegivel(null)).toBeNull();
    expect(jsonLegivel("não é json")).toBe("não é json");
  });

  it("lerFiltrosAuditoria ignora valores desconhecidos e acusa data inválida", () => {
    expect(lerFiltrosAuditoria({ acao: "APAGAR", pagina: "-3" }).filtros).toEqual({ pagina: 1 });
    expect(lerFiltrosAuditoria({ de: "2026-13-01" }).erro).toMatch(/inicial/);
  });
});
