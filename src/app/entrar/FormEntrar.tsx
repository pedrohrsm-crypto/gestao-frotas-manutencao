"use client";

import { useActionState } from "react";
import { entrarComo, type ResultadoEntrar } from "./acoes";

export type UsuarioParaEntrar = { id: string; nome: string; detalhe: string };
export type GrupoParaEntrar = { perfil: string; rotulo: string; usuarios: UsuarioParaEntrar[] };

export function FormEntrar({ grupos }: { grupos: GrupoParaEntrar[] }) {
  const [resultado, acao, pendente] = useActionState<ResultadoEntrar, FormData>(entrarComo, null);
  return (
    <form action={acao}>
      {resultado && !resultado.ok ? (
        <p className="aviso aviso--erro" role="alert">
          {resultado.erro}
        </p>
      ) : null}
      {grupos.map((grupo) => (
        <section key={grupo.perfil} className="entrar__grupo" aria-labelledby={`grupo-${grupo.perfil}`}>
          <h2 id={`grupo-${grupo.perfil}`}>{grupo.rotulo}</h2>
          <ul className="entrar__lista">
            {grupo.usuarios.map((usuario) => (
              <li key={usuario.id}>
                <button
                  type="submit"
                  name="usuarioId"
                  value={usuario.id}
                  className="entrar__usuario"
                  disabled={pendente}
                  aria-label={`Entrar como ${usuario.nome} (${grupo.rotulo})`}
                >
                  <span className="entrar__usuario-nome">{usuario.nome}</span>
                  <span className="entrar__usuario-detalhe">{usuario.detalhe}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </form>
  );
}
