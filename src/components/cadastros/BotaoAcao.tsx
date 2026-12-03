"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/Botao";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";

export type AcaoDeRegistro = (anterior: ResultadoAcao | null, formulario: FormData) => Promise<ResultadoAcao | null>;

/** Botão de uma ação sobre um registro (desativar, reativar): mostra o erro tipado da ação na tela. */
export function BotaoAcao({
  acao,
  rotulo,
  variante = "secundario",
  pequeno = false,
}: {
  acao: AcaoDeRegistro;
  rotulo: string;
  variante?: "primario" | "secundario" | "perigo";
  pequeno?: boolean;
}) {
  const [resultado, executar, pendente] = useActionState<ResultadoAcao | null, FormData>(acao, null);
  return (
    <form action={executar}>
      <Botao type="submit" variante={variante} pequeno={pequeno} disabled={pendente}>
        {pendente ? "Aguarde…" : rotulo}
      </Botao>
      {resultado && !resultado.ok ? (
        <p className="aviso aviso--erro" role="alert">
          {resultado.erro}
        </p>
      ) : null}
    </form>
  );
}
