import { placa as formatarPlaca } from "@/lib/formato";
import estilos from "./cadastros.module.css";

/** Placa em mono caixa-alta (docs/GUIA_VISUAL.md). O texto vem de `formato.ts`, a única fonte do formato. */
export function Placa({ valor, grande = false }: { valor: string; grande?: boolean }) {
  return <span className={grande ? `${estilos.placa} ${estilos.placaGrande}` : estilos.placa}>{formatarPlaca(valor)}</span>;
}
