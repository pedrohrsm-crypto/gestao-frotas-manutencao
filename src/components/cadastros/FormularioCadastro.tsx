"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Campo, CampoSelecao, type Opcao } from "@/components/ui/Campo";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";

export type CampoDef = {
  nome: string;
  rotulo: string;
  valor: string;
  opcoes?: readonly Opcao[];
  ajuda?: string;
  inputMode?: "text" | "numeric" | "decimal";
  maxLength?: number;
  autoCapitalize?: "characters";
};

export type AcaoDeFormulario = (anterior: ResultadoAcao | null, formulario: FormData) => Promise<ResultadoAcao | null>;

/**
 * Formulário de criar/editar dos cadastros. Os campos não são controlados (o que se digita antes da
 * hidratação não se perde); num erro, o servidor devolve os valores enviados e o formulário os repõe.
 */
export function FormularioCadastro({
  campos,
  acao,
  enviar,
  cancelarHref,
}: {
  campos: readonly CampoDef[];
  acao: AcaoDeFormulario;
  enviar: string;
  cancelarHref: string;
}) {
  const [resultado, executar, pendente] = useActionState<ResultadoAcao | null, FormData>(acao, null);
  const falha = resultado && !resultado.ok ? resultado : null;
  const erros = falha?.campos ?? {};

  return (
    <form key={falha ? JSON.stringify(falha.valores ?? {}) : "inicial"} action={executar} className="pilha" noValidate>
      {falha ? (
        <p className="aviso aviso--erro" role="alert">
          {falha.erro}
        </p>
      ) : null}
      {campos.map((campo) => {
        const comuns = {
          nome: campo.nome,
          rotulo: campo.rotulo,
          ajuda: campo.ajuda,
          erro: erros[campo.nome],
          defaultValue: falha?.valores?.[campo.nome] ?? campo.valor,
        };
        return campo.opcoes ? (
          <CampoSelecao
            key={campo.nome}
            {...comuns}
            opcoes={campo.opcoes}
            opcaoVazia="Escolha…"
          />
        ) : (
          <Campo
            key={campo.nome}
            {...comuns}
            inputMode={campo.inputMode}
            maxLength={campo.maxLength}
            autoCapitalize={campo.autoCapitalize}
            autoComplete="off"
          />
        );
      })}
      <div className="filtros__acoes">
        <button type="submit" className="botao botao--primario" disabled={pendente}>
          {pendente ? "Salvando…" : enviar}
        </button>
        <Link href={cancelarHref} className="botao botao--secundario">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
