/**
 * Modo demonstração: somente leitura, ligado por `DEMO_SOMENTE_LEITURA=1`.
 * Desligado (padrão local), nada muda. A guarda de escrita mora aqui, num lugar só,
 * e é conferida no servidor, no início de cada função de domínio que grava.
 */
import type { ErroAcao } from "@/lib/manutencao/resultado";

export const MENSAGEM_DEMO = "Esta é uma demonstração somente leitura.";

export function modoDemo(): boolean {
  return process.env.DEMO_SOMENTE_LEITURA === "1";
}

/** `null` quando a escrita é permitida; no modo demo, o erro tipado de sempre para a tela. */
export function exigirEscrita(): ErroAcao | null {
  return modoDemo() ? { ok: false, codigo: "SOMENTE_LEITURA", erro: MENSAGEM_DEMO } : null;
}
