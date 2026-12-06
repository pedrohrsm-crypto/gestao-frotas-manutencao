/** Texto do chip do cabeçalho: perfil e vínculo do usuário ("GESTOR · UNIDADE CENTRO"). A caixa-alta vem do CSS. */
export function rotuloDeContexto(
  perfil: string,
  vinculo: { tipo: "unidade" | "oficina"; nome: string } | null,
): string {
  if (!vinculo) return `${perfil} · todas as unidades`;
  const nome = vinculo.nome.trim();
  const jaTemPrefixo = nome.toLowerCase().startsWith(vinculo.tipo);
  return `${perfil} · ${jaTemPrefixo ? nome : `${vinculo.tipo} ${nome}`}`;
}
