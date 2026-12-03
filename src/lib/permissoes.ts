/**
 * Matriz de permissões do MVP — mora só aqui (docs/DOMINIO.md §Permissões).
 *
 * Regras são dados: cada regra diz que um perfil pode fazer certas ações num recurso
 * dentro de um escopo. `pode()` responde se alguma regra cobre o pedido.
 *
 * Toda ação de servidor chama `pode()` com o `alvo` (o registro, ou o que vai ser criado):
 * sem alvo, só regras de escopo "tudo" valem — escopo restrito sem alvo é recusado.
 * `podeAlgum()` serve só para decidir o que mostrar (navegação), nunca para autorizar escrita.
 */

export const PERFIS = ["ADMIN", "GESTOR", "OFICINA", "MOTORISTA"] as const;
export type Perfil = (typeof PERFIS)[number];

export const RECURSOS = [
  "unidade",
  "usuario",
  "veiculo",
  "oficina",
  "peca",
  "servico",
  "manutencao",
  "relatorio",
  "auditoria",
] as const;
export type Recurso = (typeof RECURSOS)[number];

export const ACOES = [
  "ler",
  "criar",
  "editar",
  "desativar",
  // manutenção
  "solicitar",
  "abrirOrcamento",
  "orcar",
  "aprovar",
  "reprovar",
  "executar",
  "concluir",
  "cancelar",
  // relatórios
  "exportar",
] as const;
export type Acao = (typeof ACOES)[number];

/**
 * - `tudo`: qualquer registro.
 * - `unidade`: alvo da mesma unidade do usuário.
 * - `proprias`: alvo solicitado pelo próprio usuário.
 * - `oficina`: alvo ligado à oficina do usuário (orçamento aprovado / manutenção com ela).
 * - `emOrcamento`: manutenção no estado EM_ORCAMENTO (aberta a qualquer oficina).
 */
export type Escopo = "tudo" | "unidade" | "proprias" | "oficina" | "emOrcamento";

export type Regra = {
  perfil: Perfil;
  recurso: Recurso;
  acoes: readonly Acao[];
  escopo: Escopo;
};

export type UsuarioComPerfil = {
  id: string;
  perfil: Perfil;
  unidadeId: string | null;
  oficinaId: string | null;
};

/** O que se sabe do registro alvo. Cada escopo lê só o campo de que precisa. */
export type Alvo = {
  unidadeId?: string | null;
  solicitanteId?: string | null;
  /** Oficinas ligadas ao alvo (ex.: veículo com manutenção na oficina; manutenção aprovada para ela). */
  oficinaIds?: readonly (string | null)[];
  estado?: string;
};

const CRUD = ["ler", "criar", "editar", "desativar"] as const;
const GESTAO_MANUTENCAO = [
  "ler",
  "solicitar",
  "abrirOrcamento",
  "aprovar",
  "reprovar",
  "cancelar",
] as const;

export const MATRIZ: readonly Regra[] = [
  // ADMIN: tudo, em tudo.
  ...RECURSOS.map((recurso): Regra => ({ perfil: "ADMIN", recurso, acoes: ACOES, escopo: "tudo" })),

  // GESTOR
  { perfil: "GESTOR", recurso: "unidade", acoes: ["ler"], escopo: "tudo" },
  { perfil: "GESTOR", recurso: "usuario", acoes: ["ler"], escopo: "tudo" },
  { perfil: "GESTOR", recurso: "veiculo", acoes: CRUD, escopo: "unidade" },
  { perfil: "GESTOR", recurso: "oficina", acoes: CRUD, escopo: "tudo" },
  { perfil: "GESTOR", recurso: "peca", acoes: CRUD, escopo: "tudo" },
  { perfil: "GESTOR", recurso: "servico", acoes: CRUD, escopo: "tudo" },
  { perfil: "GESTOR", recurso: "manutencao", acoes: GESTAO_MANUTENCAO, escopo: "unidade" },
  { perfil: "GESTOR", recurso: "relatorio", acoes: ["ler", "exportar"], escopo: "unidade" },

  // OFICINA
  { perfil: "OFICINA", recurso: "veiculo", acoes: ["ler"], escopo: "oficina" },
  { perfil: "OFICINA", recurso: "oficina", acoes: ["ler"], escopo: "tudo" },
  { perfil: "OFICINA", recurso: "peca", acoes: ["ler"], escopo: "tudo" },
  { perfil: "OFICINA", recurso: "servico", acoes: ["ler"], escopo: "tudo" },
  { perfil: "OFICINA", recurso: "manutencao", acoes: ["ler", "orcar"], escopo: "emOrcamento" },
  { perfil: "OFICINA", recurso: "manutencao", acoes: ["ler", "executar", "concluir"], escopo: "oficina" },

  // MOTORISTA
  { perfil: "MOTORISTA", recurso: "veiculo", acoes: ["ler"], escopo: "unidade" },
  { perfil: "MOTORISTA", recurso: "manutencao", acoes: ["solicitar"], escopo: "unidade" },
  { perfil: "MOTORISTA", recurso: "manutencao", acoes: ["ler", "cancelar"], escopo: "proprias" },
];

function escopoCobre(regra: Regra, usuario: UsuarioComPerfil, alvo: Alvo | undefined): boolean {
  if (regra.escopo === "tudo") return true;
  if (!alvo) return false;
  switch (regra.escopo) {
    case "unidade":
      return usuario.unidadeId !== null && alvo.unidadeId === usuario.unidadeId;
    case "proprias":
      return alvo.solicitanteId === usuario.id;
    case "oficina":
      return usuario.oficinaId !== null && (alvo.oficinaIds ?? []).includes(usuario.oficinaId);
    case "emOrcamento":
      return alvo.estado === "EM_ORCAMENTO";
  }
}

/** Autoriza `acao` em `recurso` para `usuario`, opcionalmente sobre um `alvo` concreto. */
export function pode(usuario: UsuarioComPerfil, acao: Acao, recurso: Recurso, alvo?: Alvo): boolean {
  return MATRIZ.some(
    (regra) =>
      regra.perfil === usuario.perfil &&
      regra.recurso === recurso &&
      regra.acoes.includes(acao) &&
      escopoCobre(regra, usuario, alvo),
  );
}

/** Há algum escopo em que o perfil faz `acao` em `recurso`? Só para exibição (menus, botões). */
export function podeAlgum(usuario: Pick<UsuarioComPerfil, "perfil">, acao: Acao, recurso: Recurso): boolean {
  return MATRIZ.some(
    (regra) => regra.perfil === usuario.perfil && regra.recurso === recurso && regra.acoes.includes(acao),
  );
}

/** Escopos em que o perfil faz `acao` em `recurso` — base para montar o filtro das listas. */
export function escopos(usuario: Pick<UsuarioComPerfil, "perfil">, acao: Acao, recurso: Recurso): Escopo[] {
  return MATRIZ.filter(
    (regra) => regra.perfil === usuario.perfil && regra.recurso === recurso && regra.acoes.includes(acao),
  ).map((regra) => regra.escopo);
}

export const ROTULO_PERFIL: Record<Perfil, string> = {
  ADMIN: "Administrador",
  GESTOR: "Gestor de frota",
  OFICINA: "Oficina",
  MOTORISTA: "Motorista",
};
