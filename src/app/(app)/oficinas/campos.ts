import type { CampoDef } from "@/components/cadastros/FormularioCadastro";

type Valores = Partial<Record<"nome" | "cnpj" | "cidade" | "telefone", string>>;

export function camposDeOficina(v: Valores = {}): CampoDef[] {
  return [
    { nome: "nome", rotulo: "Nome", valor: v.nome ?? "", maxLength: 80 },
    { nome: "cnpj", rotulo: "CNPJ", valor: v.cnpj ?? "", ajuda: "Formato 00.000.000/0000-00.", inputMode: "numeric", maxLength: 18 },
    { nome: "cidade", rotulo: "Cidade", valor: v.cidade ?? "", maxLength: 60 },
    { nome: "telefone", rotulo: "Telefone", valor: v.telefone ?? "", ajuda: "Exemplo: (00) 4000-0000.", maxLength: 20 },
  ];
}
