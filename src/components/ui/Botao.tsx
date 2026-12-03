import type { ButtonHTMLAttributes } from "react";

type Variante = "primario" | "secundario" | "perigo";

export type BotaoProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: Variante;
  pequeno?: boolean;
};

export function Botao({ variante = "primario", pequeno = false, className, type = "button", ...resto }: BotaoProps) {
  const classes = ["botao", `botao--${variante}`, pequeno ? "botao--pequeno" : "", className ?? ""]
    .filter(Boolean)
    .join(" ");
  return <button type={type} className={classes} {...resto} />;
}
