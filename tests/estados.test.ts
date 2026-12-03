import { describe, expect, it } from "vitest";
import {
  ESTADOS_ABERTOS_A_ORCAMENTO,
  estadoParaPermissao,
  transicoesPermitidas,
  validarSolicitacao,
  validarTransicao,
  type AcaoManutencao,
  type ContextoManutencao,
} from "@/lib/manutencao/estados";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import type { EstadoManutencao } from "@/generated/prisma/enums";

const admin: UsuarioComPerfil = { id: "u-admin", perfil: "ADMIN", unidadeId: null, oficinaId: null };
const gestor: UsuarioComPerfil = { id: "u-gestor", perfil: "GESTOR", unidadeId: "uni-a", oficinaId: null };
const gestorOutra: UsuarioComPerfil = { id: "u-gestor-b", perfil: "GESTOR", unidadeId: "uni-b", oficinaId: null };
const motorista: UsuarioComPerfil = { id: "u-mot", perfil: "MOTORISTA", unidadeId: "uni-a", oficinaId: null };
const motoristaOutro: UsuarioComPerfil = { id: "u-mot-2", perfil: "MOTORISTA", unidadeId: "uni-a", oficinaId: null };
const oficinaX: UsuarioComPerfil = { id: "u-ofi-x", perfil: "OFICINA", unidadeId: null, oficinaId: "ofi-x" };
const oficinaY: UsuarioComPerfil = { id: "u-ofi-y", perfil: "OFICINA", unidadeId: null, oficinaId: "ofi-y" };

const base: ContextoManutencao = {
  unidadeId: "uni-a",
  solicitanteId: "u-mot",
  oficinaId: null,
  oficinasQueOrcaram: [],
};
/** Contexto de uma manutenção já aprovada para a oficina X. */
const aprovadaParaX: ContextoManutencao = { ...base, oficinaId: "ofi-x", oficinasQueOrcaram: ["ofi-x", "ofi-y"] };

const TODOS_OS_ESTADOS: EstadoManutencao[] = [
  "SOLICITADA",
  "EM_ORCAMENTO",
  "AGUARDANDO_APROVACAO",
  "APROVADA",
  "EM_EXECUCAO",
  "CONCLUIDA",
  "REPROVADA",
  "CANCELADA",
];

function acoes(estado: EstadoManutencao, usuario: UsuarioComPerfil, contexto: ContextoManutencao): AcaoManutencao[] {
  return transicoesPermitidas(estado, usuario, contexto).map((t) => t.acao);
}

describe("validarTransicao — toda transição válida do domínio", () => {
  it("SOLICITADA → EM_ORCAMENTO pelo gestor da unidade", () => {
    const r = validarTransicao("abrirOrcamento", "SOLICITADA", gestor, base);
    expect(r).toMatchObject({ ok: true, transicao: { de: "SOLICITADA", para: "EM_ORCAMENTO", mudaEstado: true } });
  });

  it("EM_ORCAMENTO → AGUARDANDO_APROVACAO quando a oficina envia o primeiro orçamento", () => {
    const r = validarTransicao("orcar", "EM_ORCAMENTO", oficinaX, base);
    expect(r).toMatchObject({ ok: true, transicao: { de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", mudaEstado: true } });
  });

  it("orçamento adicional em AGUARDANDO_APROVACAO é aceito sem mudar o estado", () => {
    const r = validarTransicao("orcar", "AGUARDANDO_APROVACAO", oficinaY, { ...base, oficinasQueOrcaram: ["ofi-x"] });
    expect(r).toMatchObject({ ok: true, transicao: { para: "AGUARDANDO_APROVACAO", mudaEstado: false } });
  });

  it("AGUARDANDO_APROVACAO → APROVADA pelo gestor", () => {
    const r = validarTransicao("aprovar", "AGUARDANDO_APROVACAO", gestor, base);
    expect(r).toMatchObject({ ok: true, transicao: { para: "APROVADA" } });
  });

  it("AGUARDANDO_APROVACAO → REPROVADA exige comentário", () => {
    const r = validarTransicao("reprovar", "AGUARDANDO_APROVACAO", gestor, base);
    expect(r).toMatchObject({ ok: true, transicao: { para: "REPROVADA", exigeComentario: true } });
  });

  it("APROVADA → EM_EXECUCAO e EM_EXECUCAO → CONCLUIDA pela oficina aprovada", () => {
    expect(validarTransicao("executar", "APROVADA", oficinaX, aprovadaParaX)).toMatchObject({
      ok: true,
      transicao: { para: "EM_EXECUCAO" },
    });
    expect(validarTransicao("concluir", "EM_EXECUCAO", oficinaX, aprovadaParaX)).toMatchObject({
      ok: true,
      transicao: { para: "CONCLUIDA" },
    });
  });

  it.each<EstadoManutencao>(["SOLICITADA", "EM_ORCAMENTO", "AGUARDANDO_APROVACAO"])(
    "%s → CANCELADA pelo gestor e pelo administrador",
    (estado) => {
      expect(validarTransicao("cancelar", estado, gestor, base)).toMatchObject({ ok: true, transicao: { para: "CANCELADA" } });
      expect(validarTransicao("cancelar", estado, admin, base)).toMatchObject({ ok: true });
    },
  );

  it("o solicitante cancela enquanto SOLICITADA", () => {
    expect(validarTransicao("cancelar", "SOLICITADA", motorista, base)).toMatchObject({ ok: true });
  });
});

describe("validarTransicao — transição inválida em cada estado", () => {
  const casos: [EstadoManutencao, AcaoManutencao, UsuarioComPerfil, ContextoManutencao][] = [
    ["SOLICITADA", "aprovar", admin, base],
    ["EM_ORCAMENTO", "abrirOrcamento", admin, base],
    ["AGUARDANDO_APROVACAO", "executar", admin, aprovadaParaX],
    ["APROVADA", "concluir", admin, aprovadaParaX],
    ["EM_EXECUCAO", "cancelar", admin, aprovadaParaX],
    ["CONCLUIDA", "executar", admin, aprovadaParaX],
    ["REPROVADA", "aprovar", admin, base],
    ["CANCELADA", "abrirOrcamento", admin, base],
  ];

  it.each(casos)("%s recusa %s (mesmo para o administrador)", (estado, acao, usuario, contexto) => {
    const r = validarTransicao(acao, estado, usuario, contexto);
    expect(r).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });

  it("estados finais não aceitam ação nenhuma, de ninguém", () => {
    for (const estado of ["CONCLUIDA", "REPROVADA", "CANCELADA"] as const) {
      for (const usuario of [admin, gestor, motorista, oficinaX]) {
        expect(acoes(estado, usuario, aprovadaParaX)).toEqual([]);
      }
    }
  });
});

describe("validarTransicao — perfil errado é recusado", () => {
  it("motorista não abre orçamento, não aprova e não reprova", () => {
    expect(validarTransicao("abrirOrcamento", "SOLICITADA", motorista, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("aprovar", "AGUARDANDO_APROVACAO", motorista, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("reprovar", "AGUARDANDO_APROVACAO", motorista, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("oficina não abre orçamento, não aprova e não cancela", () => {
    expect(validarTransicao("abrirOrcamento", "SOLICITADA", oficinaX, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("aprovar", "AGUARDANDO_APROVACAO", oficinaX, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("cancelar", "EM_ORCAMENTO", oficinaX, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("gestor de outra unidade não decide sobre a manutenção", () => {
    expect(validarTransicao("abrirOrcamento", "SOLICITADA", gestorOutra, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("aprovar", "AGUARDANDO_APROVACAO", gestorOutra, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("gestor não executa nem conclui; só a oficina aprovada (e o admin)", () => {
    expect(validarTransicao("executar", "APROVADA", gestor, aprovadaParaX)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("executar", "APROVADA", oficinaY, aprovadaParaX)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("concluir", "EM_EXECUCAO", oficinaY, aprovadaParaX)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("só o solicitante cancela a própria solicitação, e só enquanto SOLICITADA", () => {
    expect(validarTransicao("cancelar", "SOLICITADA", motoristaOutro, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarTransicao("cancelar", "EM_ORCAMENTO", motorista, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });
});

describe("regras do orçamento", () => {
  it("uma oficina envia no máximo um orçamento por manutenção", () => {
    const r = validarTransicao("orcar", "AGUARDANDO_APROVACAO", oficinaX, { ...base, oficinasQueOrcaram: ["ofi-x"] });
    expect(r).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });

  it("administrador não envia orçamento (não tem oficina)", () => {
    expect(validarTransicao("orcar", "EM_ORCAMENTO", admin, base)).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
  });

  it("não se orça manutenção só solicitada", () => {
    expect(validarTransicao("orcar", "SOLICITADA", oficinaX, base)).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });

  it("executar sem oficina aprovada é recusado", () => {
    expect(validarTransicao("executar", "APROVADA", admin, base)).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });
});

describe("transicoesPermitidas — o que a tela mostra em cada estado", () => {
  it("gestor: abre orçamento, aprova/reprova e cancela; nunca executa", () => {
    expect(acoes("SOLICITADA", gestor, base)).toEqual(["abrirOrcamento", "cancelar"]);
    expect(acoes("EM_ORCAMENTO", gestor, base)).toEqual(["cancelar"]);
    expect(acoes("AGUARDANDO_APROVACAO", gestor, base)).toEqual(["aprovar", "reprovar", "cancelar"]);
    expect(acoes("APROVADA", gestor, aprovadaParaX)).toEqual([]);
  });

  it("oficina: orça enquanto está aberta; executa e conclui só se for a aprovada", () => {
    expect(acoes("EM_ORCAMENTO", oficinaX, base)).toEqual(["orcar"]);
    expect(acoes("AGUARDANDO_APROVACAO", oficinaY, { ...base, oficinasQueOrcaram: ["ofi-x"] })).toEqual(["orcar"]);
    expect(acoes("APROVADA", oficinaX, aprovadaParaX)).toEqual(["executar"]);
    expect(acoes("EM_EXECUCAO", oficinaX, aprovadaParaX)).toEqual(["concluir"]);
    expect(acoes("APROVADA", oficinaY, aprovadaParaX)).toEqual([]);
    expect(acoes("EM_EXECUCAO", oficinaY, aprovadaParaX)).toEqual([]);
  });

  it("motorista: só cancela a própria solicitação ainda SOLICITADA", () => {
    expect(acoes("SOLICITADA", motorista, base)).toEqual(["cancelar"]);
    expect(acoes("SOLICITADA", motoristaOutro, base)).toEqual([]);
    expect(acoes("EM_ORCAMENTO", motorista, base)).toEqual([]);
  });

  it("administrador faz tudo o que o estado permite (menos orçar)", () => {
    expect(acoes("SOLICITADA", admin, base)).toEqual(["abrirOrcamento", "cancelar"]);
    expect(acoes("AGUARDANDO_APROVACAO", admin, base)).toEqual(["aprovar", "reprovar", "cancelar"]);
    expect(acoes("APROVADA", admin, aprovadaParaX)).toEqual(["executar"]);
  });

  it("a lista e a validação concordam em todos os estados e perfis (regra em um lugar só)", () => {
    const todas: AcaoManutencao[] = ["abrirOrcamento", "orcar", "aprovar", "reprovar", "executar", "concluir", "cancelar"];
    for (const estado of TODOS_OS_ESTADOS) {
      for (const usuario of [admin, gestor, gestorOutra, motorista, motoristaOutro, oficinaX, oficinaY]) {
        const permitidas = acoes(estado, usuario, aprovadaParaX);
        for (const acao of todas) {
          expect(validarTransicao(acao, estado, usuario, aprovadaParaX).ok).toBe(permitidas.includes(acao));
        }
      }
    }
  });
});

describe("estadoParaPermissao", () => {
  it("manutenção aguardando aprovação continua aberta a orçamentos", () => {
    expect(ESTADOS_ABERTOS_A_ORCAMENTO).toEqual(["EM_ORCAMENTO", "AGUARDANDO_APROVACAO"]);
    expect(estadoParaPermissao("AGUARDANDO_APROVACAO")).toBe("EM_ORCAMENTO");
    expect(estadoParaPermissao("APROVADA")).toBe("APROVADA");
    expect(estadoParaPermissao("SOLICITADA")).toBe("SOLICITADA");
  });
});

describe("validarSolicitacao", () => {
  it("motorista e gestor solicitam na própria unidade; o administrador em qualquer uma", () => {
    expect(validarSolicitacao(motorista, { unidadeId: "uni-a", estado: "ATIVO" })).toEqual({ ok: true });
    expect(validarSolicitacao(gestor, { unidadeId: "uni-a", estado: "EM_MANUTENCAO" })).toEqual({ ok: true });
    expect(validarSolicitacao(admin, { unidadeId: "uni-z", estado: "ATIVO" })).toEqual({ ok: true });
  });

  it("recusa unidade alheia, oficina e veículo inativo", () => {
    expect(validarSolicitacao(motorista, { unidadeId: "uni-b", estado: "ATIVO" })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarSolicitacao(gestorOutra, { unidadeId: "uni-a", estado: "ATIVO" })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarSolicitacao(oficinaX, { unidadeId: "uni-a", estado: "ATIVO" })).toMatchObject({ ok: false, codigo: "SEM_PERMISSAO" });
    expect(validarSolicitacao(admin, { unidadeId: "uni-a", estado: "INATIVO" })).toMatchObject({ ok: false, codigo: "TRANSICAO_INVALIDA" });
  });
});
