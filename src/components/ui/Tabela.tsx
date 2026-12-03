import type { ReactNode } from "react";

export type Coluna<T> = {
  chave: string;
  titulo: string;
  celula: (linha: T) => ReactNode;
  /** Números e dinheiro alinham à direita. */
  alinhamento?: "esquerda" | "direita";
};

export type TabelaProps<T> = {
  legenda: string;
  colunas: readonly Coluna<T>[];
  linhas: readonly T[];
  chaveDaLinha: (linha: T) => string;
  vazio?: string;
};

export function Tabela<T>({ legenda, colunas, linhas, chaveDaLinha, vazio = "Nenhum registro encontrado." }: TabelaProps<T>) {
  return (
    <div className="tabela-rolagem">
      <table className="tabela">
        <caption>{legenda}</caption>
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
