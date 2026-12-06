/** Tema da interface: preferência do sistema, com alternador manual guardado no navegador. */
export const CHAVE_TEMA = "tema";
export type Tema = "claro" | "escuro";

/** Roda no `<head>`, antes de pintar. Sem `localStorage` (bloqueado), cai na preferência do sistema. */
export const SCRIPT_TEMA_INICIAL = `(function(){var d=document.documentElement;var t="claro";try{var s=localStorage.getItem("${CHAVE_TEMA}");if(s==="claro"||s==="escuro"){t=s}else if(matchMedia("(prefers-color-scheme: dark)").matches){t="escuro"}}catch(e){t=matchMedia("(prefers-color-scheme: dark)").matches?"escuro":"claro"}d.dataset.tema=t})();`;

export function temaAtual(): Tema {
  return document.documentElement.dataset.tema === "escuro" ? "escuro" : "claro";
}

export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  try {
    localStorage.setItem(CHAVE_TEMA, tema);
  } catch (erro) {
    // Navegador sem armazenamento: o tema vale só nesta página.
    console.warn("Não foi possível guardar o tema:", erro);
  }
}
