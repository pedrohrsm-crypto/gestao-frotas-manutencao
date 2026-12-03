import { describe, expect, it } from "vitest";
import { escopos, pode, podeAlgum, type UsuarioComPerfil } from "@/lib/permissoes";
import { secoesVisiveis } from "@/lib/navegacao";

const admin: UsuarioComPerfil = { id: "usr-admin", perfil: "ADMIN", unidadeId: null, oficinaId: null };
const gestor: UsuarioComPerfil = { id: "usr-gestor", perfil: "GESTOR", unidadeId: "uni-a", oficinaId: null };
const oficina: UsuarioComPerfil = { id: "usr-oficina", perfil: "OFICINA", unidadeId: null, oficinaId: "ofi-a" };
const motorista: UsuarioComPerfil = { id: "usr-motorista", perfil: "MOTORISTA", unidadeId: "uni-a", oficinaId: null };

describe("ADMIN", () => {
  it("faz tudo em qualquer recurso, sem precisar de alvo", () => {
    expect(pode(admin, "criar", "unidade")).toBe(true);
    expect(pode(admin, "desativar", "usuario")).toBe(true);
    expect(pode(admin, "editar", "veiculo", { unidadeId: "uni-b" })).toBe(true);
    expect(pode(admin, "ler", "auditoria")).toBe(true);
    expect(pode(admin, "exportar", "relatorio")).toBe(true);
  });
});

describe("GESTOR", () => {
  it("só lê unidades e usuários", () => {
    expect(pode(gestor, "ler", "unidade")).toBe(true);
    expect(pode(gestor, "ler", "usuario")).toBe(true);
    expect(pode(gestor, "criar", "unidade")).toBe(false);
    expect(pode(gestor, "editar", "usuario")).toBe(false);
  });

  it("faz CRUD de veículos só na própria unidade", () => {
    expect(pode(gestor, "criar", "veiculo", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(gestor, "desativar", "veiculo", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(gestor, "editar", "veiculo", { unidadeId: "uni-b" })).toBe(false);
    // Escopo restrito sem alvo é recusado.
    expect(pode(gestor, "editar", "veiculo")).toBe(false);
  });

  it("faz CRUD de oficinas, peças e serviços", () => {
    for (const recurso of ["oficina", "peca", "servico"] as const) {
      expect(pode(gestor, "criar", recurso)).toBe(true);
      expect(pode(gestor, "desativar", recurso)).toBe(true);
    }
  });

  it("gere manutenções e relatórios da própria unidade e não vê auditoria", () => {
    expect(pode(gestor, "aprovar", "manutencao", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(gestor, "aprovar", "manutencao", { unidadeId: "uni-b" })).toBe(false);
    expect(pode(gestor, "exportar", "relatorio", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(gestor, "ler", "auditoria")).toBe(false);
  });
});

describe("OFICINA", () => {
  it("lê oficinas, peças e serviços, sem alterar", () => {
    expect(pode(oficina, "ler", "peca")).toBe(true);
    expect(pode(oficina, "editar", "peca")).toBe(false);
    expect(pode(oficina, "criar", "oficina")).toBe(false);
  });

  it("lê só veículos com manutenção ligada a ela", () => {
    expect(pode(oficina, "ler", "veiculo", { oficinaIds: ["ofi-a"] })).toBe(true);
    expect(pode(oficina, "ler", "veiculo", { oficinaIds: ["ofi-b"] })).toBe(false);
    expect(pode(oficina, "ler", "veiculo")).toBe(false);
  });

  it("orça manutenções EM_ORCAMENTO e executa só as aprovadas para ela", () => {
    expect(pode(oficina, "orcar", "manutencao", { estado: "EM_ORCAMENTO" })).toBe(true);
    expect(pode(oficina, "orcar", "manutencao", { estado: "SOLICITADA" })).toBe(false);
    expect(pode(oficina, "executar", "manutencao", { oficinaIds: ["ofi-a"] })).toBe(true);
    expect(pode(oficina, "executar", "manutencao", { oficinaIds: ["ofi-b"] })).toBe(false);
    expect(pode(oficina, "aprovar", "manutencao", { oficinaIds: ["ofi-a"] })).toBe(false);
  });

  it("não vê relatórios nem auditoria", () => {
    expect(podeAlgum(oficina, "ler", "relatorio")).toBe(false);
    expect(podeAlgum(oficina, "ler", "auditoria")).toBe(false);
  });
});

describe("MOTORISTA", () => {
  it("lê veículos só da própria unidade", () => {
    expect(pode(motorista, "ler", "veiculo", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(motorista, "ler", "veiculo", { unidadeId: "uni-b" })).toBe(false);
    expect(pode(motorista, "editar", "veiculo", { unidadeId: "uni-a" })).toBe(false);
  });

  it("solicita manutenção para veículo da própria unidade e vê só as próprias", () => {
    expect(pode(motorista, "solicitar", "manutencao", { unidadeId: "uni-a" })).toBe(true);
    expect(pode(motorista, "solicitar", "manutencao", { unidadeId: "uni-b" })).toBe(false);
    expect(pode(motorista, "ler", "manutencao", { solicitanteId: "usr-motorista" })).toBe(true);
    expect(pode(motorista, "ler", "manutencao", { solicitanteId: "outro" })).toBe(false);
    expect(pode(motorista, "aprovar", "manutencao", { unidadeId: "uni-a" })).toBe(false);
  });

  it("não acessa oficinas, peças, serviços, relatórios nem auditoria", () => {
    for (const recurso of ["oficina", "peca", "servico", "relatorio", "auditoria"] as const) {
      expect(podeAlgum(motorista, "ler", recurso)).toBe(false);
    }
  });
});

describe("escopos", () => {
  it("lista os escopos de leitura por perfil (base dos filtros das listas)", () => {
    expect(escopos(oficina, "ler", "manutencao").sort()).toEqual(["emOrcamento", "oficina"]);
    expect(escopos(motorista, "ler", "manutencao")).toEqual(["proprias"]);
    expect(escopos(admin, "ler", "manutencao")).toEqual(["tudo"]);
  });
});

describe("navegação por perfil", () => {
  const rotas = (u: UsuarioComPerfil) => secoesVisiveis(u).map((s) => s.href);

  it("mostra a cada perfil só as áreas que ele pode ler", () => {
    expect(rotas(admin)).toEqual([
      "/", "/veiculos", "/oficinas", "/pecas", "/servicos", "/manutencoes", "/relatorios", "/auditoria",
    ]);
    expect(rotas(gestor)).toEqual(["/", "/veiculos", "/oficinas", "/pecas", "/servicos", "/manutencoes", "/relatorios"]);
    expect(rotas(oficina)).toEqual(["/", "/veiculos", "/oficinas", "/pecas", "/servicos", "/manutencoes"]);
    expect(rotas(motorista)).toEqual(["/", "/veiculos", "/manutencoes"]);
  });
});
