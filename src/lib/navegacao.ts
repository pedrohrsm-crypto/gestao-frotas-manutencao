import { podeAlgum, type Perfil, type Recurso } from "@/lib/permissoes";

/**
 * Todas as rotas finais do MVP, declaradas uma vez (as frentes F2–F4 preenchem as páginas,
 * sem editar a navegação). Cada item aparece se o perfil pode ler o recurso.
 */
export type Secao = {
  href: string;
  rotulo: string;
  recurso: Recurso | null;
  descricao: string;
};

export const SECOES: readonly Secao[] = [
  { href: "/", rotulo: "Painel", recurso: null, descricao: "Visão geral." },
  { href: "/veiculos", rotulo: "Veículos", recurso: "veiculo", descricao: "Frota por unidade e estado." },
  { href: "/oficinas", rotulo: "Oficinas", recurso: "oficina", descricao: "Oficinas parceiras." },
  { href: "/pecas", rotulo: "Peças", recurso: "peca", descricao: "Catálogo de peças e preços." },
  { href: "/servicos", rotulo: "Serviços", recurso: "servico", descricao: "Serviços e mão de obra de referência." },
  { href: "/manutencoes", rotulo: "Manutenções", recurso: "manutencao", descricao: "Solicitações, orçamentos e execução." },
  { href: "/relatorios", rotulo: "Relatórios", recurso: "relatorio", descricao: "Custos e prazos, com exportação CSV." },
  { href: "/auditoria", rotulo: "Auditoria", recurso: "auditoria", descricao: "Quem fez o quê, e quando." },
];

export function secoesVisiveis(usuario: { perfil: Perfil }): Secao[] {
  return SECOES.filter((secao) => secao.recurso === null || podeAlgum(usuario, "ler", secao.recurso));
}

export function secao(href: string): Secao {
  const encontrada = SECOES.find((s) => s.href === href);
  if (!encontrada) throw new Error(`Seção não declarada em SECOES: ${href}`);
  return encontrada;
}
