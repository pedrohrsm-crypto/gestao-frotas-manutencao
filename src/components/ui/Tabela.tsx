import type { ReactNode } from "react";

export type Coluna<T> = {
  chave: string;
  titulo: string;
  celula: (linha: T) => ReactNode;
  /** Números e dinheiro alinham à direita. */
  alinhamento?: "esquerda" | "direita";
};

type NomeDaTabela =
  /** Legenda da tabela (`caption`). */
  | { legenda: string; rotuloPor?: never }
  /** Id de um título renderizado antes da tabela; vira o nome acessível (`aria-labelledby`) no lugar da legenda. */
  | { rotuloPor: string; legenda?: never };

export type TabelaProps<T> = NomeDaTabela & {
  colunas: readonly Coluna<T>[];
  linhas: readonly T[];
  chaveDaLinha: (linha: T) => string;
  vazio?: string;
};

export function Tabela<T>({ legenda, rotuloPor, colunas, linhas, chaveDaLinha, vazio = "Nenhum registro encontrado." }: TabelaProps<T>) {
  return (
    <div className="tabela-rolagem">
      <table className="tabela" aria-labelledby={rotuloPor}>
        {rotuloPor ? null : <caption>{legenda}</caption>}
        <thead>
          <tr>
            {colunas.map((coluna) => (
              <th key={coluna.chave} scope="col" className={coluna.alinhamento === "direita" ? "alinhar-direita" : undefined}>
                {coluna.titulo}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.length === 0 ? (
            <tr>
              <td colSpan={colunas.length} className="tabela__vazia">
                {vazio}
              </td>
            </tr>
          ) : (
            linhas.map((linha) => (
              <tr key={chaveDaLinha(linha)}>
                {colunas.map((coluna) => (
                  <td key={coluna.chave} className={coluna.alinhamento === "direita" ? "alinhar-direita" : undefined}>
                    {coluna.celula(linha)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
