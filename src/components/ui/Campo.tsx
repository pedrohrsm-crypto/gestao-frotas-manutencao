import { CircleAlert } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

type Base = {
  /** Texto do rótulo, sempre visível. */
  rotulo: string;
  /** `id`/`name` do controle. */
  nome: string;
  ajuda?: string;
  erro?: string;
};

function Moldura({ rotulo, nome, ajuda, erro, children }: Base & { children: ReactNode }) {
  return (
    <div className={erro ? "campo campo--com-erro" : "campo"}>
      <label className="campo__rotulo" htmlFor={nome}>
        {rotulo}
      </label>
      {children}
      {ajuda ? (
        <span className="campo__ajuda" id={`${nome}-ajuda`}>
          {ajuda}
        </span>
      ) : null}
      {erro ? (
        <span className="campo__erro" id={`${nome}-erro`} role="alert">
          <CircleAlert size={16} strokeWidth={2} aria-hidden="true" />
          <span>{erro}</span>
        </span>
      ) : null}
    </div>
  );
}

function descritoPor(nome: string, ajuda?: string, erro?: string): string | undefined {
  const ids = [ajuda ? `${nome}-ajuda` : "", erro ? `${nome}-erro` : ""].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

export type CampoProps = Base & Omit<InputHTMLAttributes<HTMLInputElement>, "name" | "id">;

export function Campo({ rotulo, nome, ajuda, erro, ...entrada }: CampoProps) {
  return (
    <Moldura rotulo={rotulo} nome={nome} ajuda={ajuda} erro={erro}>
      <input
        id={nome}
        name={nome}
        className="campo__controle"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor(nome, ajuda, erro)}
        {...entrada}
      />
    </Moldura>
  );
}

export type Opcao = { valor: string; rotulo: string };

export type CampoSelecaoProps = Base &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "name" | "id"> & {
    opcoes: readonly Opcao[];
    /** Rótulo da opção vazia (ex.: "Todas"). Sem ele, não há opção vazia. */
    opcaoVazia?: string;
  };

export function CampoSelecao({ rotulo, nome, ajuda, erro, opcoes, opcaoVazia, ...selecao }: CampoSelecaoProps) {
  return (
    <Moldura rotulo={rotulo} nome={nome} ajuda={ajuda} erro={erro}>
      <select
        id={nome}
        name={nome}
        className="campo__controle"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor(nome, ajuda, erro)}
        {...selecao}
      >
        {opcaoVazia !== undefined ? <option value="">{opcaoVazia}</option> : null}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.rotulo}
          </option>
        ))}
      </select>
    </Moldura>
  );
}
