"use client";

import { useActionState } from "react";
import { Botao } from "@/components/ui/Botao";
import { CampoSelecao, type Opcao } from "@/components/ui/Campo";
import type { EstadoFormulario } from "@/lib/manutencao/resultado";

type Acao = (anterior: EstadoFormulario, formulario: FormData) => Promise<EstadoFormulario>;

export function FormNova({
  acao,
  veiculos,
  prioridades,
  veiculoInicial,
}: {
  acao: Acao;
  veiculos: readonly Opcao[];
  prioridades: readonly Opcao[];
  veiculoInicial?: string;
}) {
  const [estado, enviar, pendente] = useActionState<EstadoFormulario, FormData>(acao, null);
  const campos = estado && !estado.ok ? (estado.campos ?? {}) : {};

  return (
    <form action={enviar} className="pilha" aria-label="Nova solicitação de manutenção">
      <CampoSelecao
        rotulo="Veículo"
        nome="veiculoId"
        opcoes={veiculos}
        opcaoVazia="Escolha o veículo"
        defaultValue={veiculoInicial ?? ""}
        erro={campos.veiculoId}
        required
      />
      <div className={campos.descricao ? "campo campo--com-erro" : "campo"}>
        <label className="campo__rotulo" htmlFor="descricao">
          Descreva o problema
        </label>
        <textarea
          id="descricao"
          name="descricao"
          className="campo__controle"
          rows={5}
          minLength={5}
          maxLength={500}
          aria-invalid={campos.descricao ? true : undefined}
          aria-describedby="descricao-ajuda"
          required
        />
        <span className="campo__ajuda" id="descricao-ajuda">
          De 5 a 500 caracteres: o que acontece, quando e com que frequência.
        </span>
        {campos.descricao ? (
          <span className="campo__erro" role="alert">
            {campos.descricao}
          </span>
        ) : null}
      </div>
      <CampoSelecao
        rotulo="Prioridade"
        nome="prioridade"
        opcoes={prioridades}
        opcaoVazia="Escolha a prioridade"
        defaultValue="MEDIA"
        erro={campos.prioridade}
        required
      />
      {estado && !estado.ok ? (
        <p className="aviso aviso--erro" role="alert">
          {estado.erro}
        </p>
      ) : null}
      <div>
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Enviando…" : "Enviar solicitação"}
        </Botao>
      </div>
    </form>
  );
}
