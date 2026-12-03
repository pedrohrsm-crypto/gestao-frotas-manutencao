import type { CampoDef } from "@/components/cadastros/FormularioCadastro";

type Valores = Partial<Record<"codigo" | "nome" | "preco", string>>;

export function camposDeServico(v: Valores = {}): CampoDef[] {
  return [
    { nome: "codigo", rotulo: "Código", valor: v.codigo ?? "", ajuda: "Único. Letras, números e hífen.", maxLength: 20, autoCapitalize: "characters" },
    { nome: "nome", rotulo: "Nome", valor: v.nome ?? "", maxLength: 80 },
    { nome: "preco", rotulo: "Preço (R$)", valor: v.preco ?? "", ajuda: "Exemplo: 1.234,56", inputMode: "decimal", maxLength: 14 },
  ];
}
