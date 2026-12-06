import type { ReactNode } from "react";
import { Placa } from "./Placa";
import estilos from "./cadastros.module.css";

export type DadosFicha = {
  placa: string;
  estado: ReactNode;
  itens: readonly { rotulo: string; valor: ReactNode }[];
};

/** Ficha do veículo: placa em mono + chip de estado no cabeçalho e os dados em grade de rótulo/valor. */
export function FichaVeiculo({ placa, estado, itens }: DadosFicha) {
  return (
    <article className="cartao" aria-label="Ficha do veículo">
      <header className="cartao__cabecalho">
        <Placa valor={placa} />
        {estado}
      </header>
      <dl className={estilos.ficha}>
        {itens.map((item) => (
          <div key={item.rotulo} className={estilos.fichaItem}>
            <dt className="rotulo-mono texto-suave">{item.rotulo}</dt>
            <dd>{item.valor}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
