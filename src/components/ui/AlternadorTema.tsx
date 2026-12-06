"use client";

import { Moon, Sun } from "lucide-react";
import { aplicarTema, temaAtual } from "./tema";

/** Alterna claro e escuro. Os dois ícones existem no HTML; o CSS mostra o que vale (sem divergência na hidratação). */
export function AlternadorTema() {
  return (
    <button
      type="button"
      className="botao-icone"
      aria-label="Alternar entre tema claro e escuro"
      title="Alternar tema"
      onClick={() => aplicarTema(temaAtual() === "escuro" ? "claro" : "escuro")}
    >
      <span className="alternador-tema__lua" aria-hidden="true">
        <Moon size={20} strokeWidth={1.75} />
      </span>
      <span className="alternador-tema__sol" aria-hidden="true">
        <Sun size={20} strokeWidth={1.75} />
      </span>
    </button>
  );
}
