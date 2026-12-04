"use client";

import { useActionState, useMemo, useState } from "react";
import { Botao } from "@/components/ui/Botao";
import { Campo } from "@/components/ui/Campo";
import { moeda } from "@/lib/formato";
import { centavosParaCampo, inteiroDoCampo, reaisParaCentavos } from "@/lib/manutencao/entrada";
import type { EstadoFormulario } from "@/lib/manutencao/resultado";
import { totalDoOrcamento } from "@/lib/manutencao/totais";
import estilos from "./manutencoes.module.css";

type ItemCatalogo = { id: string; codigo: string; nome: string; precoCentavos: number };
type Acao = (anterior: EstadoFormulario, formulario: FormData) => Promise<EstadoFormulario>;

type Linha = { chave: number; item: string; quantidade: string; valor: string };

/** Formulário do orçamento: itens do catálogo, quantidade e valor unitário (pré-preenchido, editável). */
export function FormOrcamento({
  acao,
  manutencaoId,
  pecas,
  servicos,
}: {
  acao: Acao;
  manutencaoId: string;
  pecas: readonly ItemCatalogo[];
  servicos: readonly ItemCatalogo[];
}) {
  const [estado, enviar, pendente] = useActionState<EstadoFormulario, FormData>(acao, null);
  const [linhas, setLinhas] = useState<Linha[]>([{ chave: 1, item: "", quantidade: "1", valor: "" }]);
  const [proxima, setProxima] = useState(2);
  const campos = estado && !estado.ok ? (estado.campos ?? {}) : {};

  const preco = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const p of pecas) mapa.set(`PECA:${p.id}`, p.precoCentavos);
    for (const s of servicos) mapa.set(`SERVICO:${s.id}`, s.precoCentavos);
    return mapa;
  }, [pecas, servicos]);

  // Prévia do total: só soma as linhas completas e válidas; o servidor recalcula e é a fonte da verdade.
  const previa = useMemo(() => {
    const validas = linhas.flatMap((l) => {
      const quantidade = inteiroDoCampo(l.quantidade);
      const valorUnitarioCentavos = reaisParaCentavos(l.valor);
      return l.item && quantidade && quantidade > 0 && valorUnitarioCentavos !== null
        ? [{ quantidade, valorUnitarioCentavos }]
        : [];
    });
    return totalDoOrcamento(validas);
  }, [linhas]);

  function alterar(chave: number, mudanca: Partial<Linha>) {
    setLinhas((atuais) => atuais.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));
  }

  function escolherItem(chave: number, item: string) {
    const referencia = preco.get(item);
    alterar(chave, { item, ...(referencia !== undefined ? { valor: centavosParaCampo(referencia) } : {}) });
  }

  return (
    <form action={enviar} className="pilha" aria-label="Enviar orçamento">
      <input type="hidden" name="manutencaoId" value={manutencaoId} />

      <fieldset className={estilos.itens} aria-describedby={campos.itens ? "erro-itens" : undefined}>
        <legend>Itens do orçamento</legend>
        {linhas.map((linha, indice) => {
          const n = indice + 1;
          return (
            <div key={linha.chave} className={estilos.linhaItem}>
              <div className="campo">
                <label className="campo__rotulo" htmlFor={`item-${linha.chave}`}>
                  Item {n}
                </label>
                <select
                  id={`item-${linha.chave}`}
                  name="item"
                  className="campo__controle"
                  value={linha.item}
                  onChange={(e) => escolherItem(linha.chave, e.target.value)}
                  required
                >
                  <option value="">Escolha peça ou serviço</option>
                  <optgroup label="Peças">
                    {pecas.map((p) => (
                      <option key={p.id} value={`PECA:${p.id}`}>
                        {p.codigo} · {p.nome}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Serviços">
                    {servicos.map((s) => (
                      <option key={s.id} value={`SERVICO:${s.id}`}>
                        {s.codigo} · {s.nome}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="campo">
                <label className="campo__rotulo" htmlFor={`quantidade-${linha.chave}`}>
                  Quantidade (item {n})
                </label>
                <input
                  id={`quantidade-${linha.chave}`}
                  name="quantidade"
                  className="campo__controle"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={linha.quantidade}
                  onChange={(e) => alterar(linha.chave, { quantidade: e.target.value })}
                  required
                />
              </div>
              <div className="campo">
                <label className="campo__rotulo" htmlFor={`valor-${linha.chave}`}>
                  Valor unitário em reais (item {n})
                </label>
                <input
                  id={`valor-${linha.chave}`}
                  name="valor"
                  className="campo__controle"
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  value={linha.valor}
                  onChange={(e) => alterar(linha.chave, { valor: e.target.value })}
                  required
                />
              </div>
              <Botao
                variante="secundario"
                pequeno
                disabled={linhas.length === 1}
                onClick={() => setLinhas((atuais) => atuais.filter((l) => l.chave !== linha.chave))}
                aria-label={`Remover item ${n}`}
              >
                Remover
              </Botao>
            </div>
          );
        })}
        <div>
          <Botao
            variante="secundario"
            pequeno
            onClick={() => {
              setLinhas((atuais) => [...atuais, { chave: proxima, item: "", quantidade: "1", valor: "" }]);
              setProxima((p) => p + 1);
            }}
          >
            Adicionar item
          </Botao>
        </div>
        {campos.itens ? (
          <p id="erro-itens" className="campo__erro" role="alert">
            {campos.itens}
          </p>
        ) : null}
      </fieldset>

      <p className={estilos.total} aria-live="polite">
        Total (prévia): <strong>{moeda(previa)}</strong>
      </p>

      <div className={estilos.duasColunas}>
        <Campo
          rotulo="Prazo (dias)"
          nome="prazoDias"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          erro={campos.prazoDias}
          required
        />
        <div className={campos.observacao ? "campo campo--com-erro" : "campo"}>
          <label className="campo__rotulo" htmlFor="observacao">
            Observação (opcional)
          </label>
          <textarea id="observacao" name="observacao" className="campo__controle" rows={3} maxLength={500} />
          {campos.observacao ? (
            <span className="campo__erro" role="alert">
              {campos.observacao}
            </span>
          ) : null}
        </div>
      </div>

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
        <Botao type="submit" disabled={pendente}>
          {pendente ? "Enviando…" : "Enviar orçamento"}
        </Botao>
      </div>
    </form>
  );
}
