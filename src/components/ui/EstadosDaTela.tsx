import { CircleAlert, FileSearch, LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";

type Base = { titulo: string; texto?: string; acao?: ReactNode };

function Moldura({ titulo, texto, acao, icone, classe, papel }: Base & { icone: ReactNode; classe?: string; papel: "status" | "alert" }) {
  return (
    <div className={classe ? `estado-tela ${classe}` : "estado-tela"} role={papel}>
      {icone}
      <p className="estado-tela__titulo">{titulo}</p>
      {texto ? <p className="texto-suave">{texto}</p> : null}
      {acao}
    </div>
  );
}

/** Nada para mostrar: frase curta e uma ação. */
export function EstadoVazio(props: Base) {
  return <Moldura {...props} papel="status" icone={<FileSearch size={48} strokeWidth={1.5} aria-hidden="true" />} />;
}

/** Carregando: o giro respeita `prefers-reduced-motion`. */
export function EstadoCarregando({ titulo = "Carregando…", texto }: Partial<Base>) {
  return (
    <Moldura
      titulo={titulo}
      texto={texto}
      papel="status"
      icone={<LoaderCircle className="estado-tela__giro" size={48} strokeWidth={1.5} aria-hidden="true" />}
    />
  );
}

/** Erro: a frase diz o que houve e a ação diz o que fazer. */
export function EstadoErro(props: Base) {
  return <Moldura {...props} papel="alert" classe="estado-tela--erro" icone={<CircleAlert size={48} strokeWidth={1.5} aria-hidden="true" />} />;
}
