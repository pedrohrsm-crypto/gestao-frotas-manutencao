"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Menu } from "lucide-react";

type EstadoMenu = { aberto: boolean; abrir: () => void; fechar: () => void };

const ContextoDoMenu = createContext<EstadoMenu | null>(null);

export function useMenu(): EstadoMenu {
  const menu = useContext(ContextoDoMenu);
  if (!menu) throw new Error("useMenu fora do ProvedorMenu");
  return menu;
}

/** Estado da gaveta de navegação no celular (no desktop a barra lateral é fixa). */
export function ProvedorMenu({ children }: { children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const menu = useMemo<EstadoMenu>(() => ({ aberto, abrir: () => setAberto(true), fechar: () => setAberto(false) }), [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") setAberto(false);
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [aberto]);

  return <ContextoDoMenu.Provider value={menu}>{children}</ContextoDoMenu.Provider>;
}

export function BotaoMenu() {
  const { aberto, abrir } = useMenu();
  return (
    <button
      type="button"
      className="botao-icone botao-menu"
      aria-label="Abrir menu"
      aria-expanded={aberto}
      aria-controls="menu-lateral"
      onClick={abrir}
    >
      <Menu size={24} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
