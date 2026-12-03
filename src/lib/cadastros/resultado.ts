/** Resultado tipado das ações de cadastro: a tela mostra `erro` e os erros por campo. */
export type ErrosDeCampo = Record<string, string>;

export type ResultadoAcao<T extends object = { id: string }> =
  | ({ ok: true } & T)
  | { ok: false; erro: string; campos?: ErrosDeCampo; valores?: Record<string, string> };

export const SEM_PERMISSAO = "Você não tem permissão para esta ação.";

export function recusa(erro: string, campos?: ErrosDeCampo): { ok: false; erro: string; campos?: ErrosDeCampo } {
  return campos ? { ok: false, erro, campos } : { ok: false, erro };
}

export function semPermissao() {
  return recusa(SEM_PERMISSAO);
}

export function naoEncontrado(rotulo: string) {
  return recusa(`${rotulo} não encontrado(a).`);
}
