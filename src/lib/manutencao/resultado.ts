/**
 * Resultado tipado das ações de servidor: a tela recebe sempre `ok` ou um erro com código,
 * mensagem em pt-BR e, quando couber, o erro de cada campo. Nada é descartado em silêncio.
 */
export type CodigoErro =
  | "VALIDACAO"
  | "SEM_PERMISSAO"
  | "SOMENTE_LEITURA"
  | "NAO_ENCONTRADO"
  | "TRANSICAO_INVALIDA"
  | "CONFLITO"
  | "ERRO_INTERNO";

export type ErroAcao = {
  ok: false;
  codigo: CodigoErro;
  erro: string;
  campos?: Record<string, string>;
};

export type Resultado<T> = { ok: true; dados: T } | ErroAcao;

/** Lançado dentro de uma transação para desfazer tudo e devolver o erro tipado. */
export class Recusa extends Error {
  readonly erro: ErroAcao;

  constructor(codigo: CodigoErro, erro: string, campos?: Record<string, string>) {
    super(erro);
    this.name = "Recusa";
    this.erro = campos ? { ok: false, codigo, erro, campos } : { ok: false, codigo, erro };
  }
}

/** Estado de um formulário ligado a uma ação de servidor (`useActionState`): nada, erro tipado ou sucesso. */
export type EstadoFormulario = ErroAcao | { ok: true; mensagem: string } | null;
