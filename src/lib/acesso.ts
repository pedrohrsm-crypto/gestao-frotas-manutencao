import { exigirUsuario, type UsuarioSessao } from "@/lib/sessao";
import { podeAlgum, type Recurso } from "@/lib/permissoes";

/**
 * Para páginas de área: exige sessão válida e diz se o perfil pode ler o recurso.
 * A página mostra <SemPermissao /> quando `permitido` é falso — conferido no servidor,
 * não só escondendo o link.
 */
export async function acessoALeitura(recurso: Recurso): Promise<{ usuario: UsuarioSessao; permitido: boolean }> {
  const usuario = await exigirUsuario();
  return { usuario, permitido: podeAlgum(usuario, "ler", recurso) };
}
