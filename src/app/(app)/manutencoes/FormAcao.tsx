"use client";

import { useActionState, type ReactNode } from "react";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import type { EstadoFormulario } from "@/lib/manutencao/resultado";

type Acao = (anterior: EstadoFormulario, formulario: FormData) => Promise<EstadoFormulario>;

export type FormAcaoProps = {
  acao: Acao;
  manutencaoId: string;
  /** Texto do botão de envio. */
  rotulo: string;
  variante?: "primario" | "secundario" | "perigo";
  /** Campo de comentário: opcional ou obrigatório (a regra de verdade está no servidor). */
  comentario?: { modo: "opcional" | "obrigatorio"; rotulo: string };
  /** Campo numérico (ex.: quilometragem na conclusão). */
  numero?: { nome: string; rotulo: string; ajuda?: string; minimo?: number };
  /** Campos escondidos extras (ex.: `orcamentoId`). */
  ocultos?: Record<string, string>;
  /** Contexto exibido acima dos campos. */
  children?: ReactNode;
};

/** Formulário de uma transição: campos opcionais, botão, erro tipado e confirmação, sempre visíveis. */
export function FormAcao({ acao, manutencaoId, rotulo, variante = "primario", comentario, numero, ocultos, children }: FormAcaoProps) {
  const [estado, enviar, pendente] = useActionState<EstadoFormulario, FormData>(acao, null);
  const campos = estado && !estado.ok ? (estado.campos ?? {}) : {};
  const idBase = `${acao.name || "acao"}-${ocultos?.orcamentoId ?? manutencaoId}`;

  return (
    <form action={enviar} className="pilha" aria-label={rotulo}>
      <input type="hidden" name="manutencaoId" value={manutencaoId} />
      {Object.entries(ocultos ?? {}).map(([nome, valor]) => (
        <input key={nome} type="hidden" name={nome} value={valor} />
      ))}
      {children}
      {numero ? (
        <Campo
          rotulo={numero.rotulo}
          nome={numero.nome}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          ajuda={numero.ajuda}
          erro={campos[numero.nome]}
          required
        />
      ) : null}
      {comentario ? (
        <div className={campos.comentario ? "campo campo--com-erro" : "campo"}>
          <label className="campo__rotulo" htmlFor={`comentario-${idBase}`}>
            {comentario.rotulo}
            {comentario.modo === "obrigatorio" ? " (obrigatório)" : " (opcional)"}
          </label>
          <textarea
            id={`comentario-${idBase}`}
            name="comentario"
            className="campo__controle"
            rows={3}
            maxLength={500}
            required={comentario.modo === "obrigatorio"}
            aria-invalid={campos.comentario ? true : undefined}
          />
          {campos.comentario ? (
            <span className="campo__erro" role="alert">
              {campos.comentario}
            </span>
          ) : null}
        </div>
      ) : null}
      {estado && !estado.ok ? (
        <p className="aviso aviso--erro" role="alert">
          {estado.erro}
        </p>
      ) : null}
      {estado?.ok ? (
        <p className="aviso" role="status">
          {estado.mensagem}
        </p>
      ) : null}
      <div>
        <Botao type="submit" variante={variante} disabled={pendente}>
          {pendente ? "Enviando…" : rotulo}
        </Botao>
      </div>
    </form>
  );
}
