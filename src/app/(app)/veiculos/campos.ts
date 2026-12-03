import { ROTULO_TIPO_VEICULO, TIPOS_VEICULO } from "@/lib/cadastros/opcoes";
import type { CampoDef } from "@/components/cadastros/FormularioCadastro";

type Valores = Partial<Record<"placa" | "modelo" | "marca" | "ano" | "tipo" | "quilometragem" | "unidadeId", string>>;

export function camposDoVeiculo(unidades: readonly { id: string; nome: string }[], v: Valores = {}): CampoDef[] {
  return [
    { nome: "placa", rotulo: "Placa", valor: v.placa ?? "", ajuda: "Formato ABC1234 ou ABC1D23.", maxLength: 8, autoCapitalize: "characters" },
    { nome: "marca", rotulo: "Marca", valor: v.marca ?? "", maxLength: 60 },
    { nome: "modelo", rotulo: "Modelo", valor: v.modelo ?? "", maxLength: 60 },
    { nome: "ano", rotulo: "Ano", valor: v.ano ?? "", inputMode: "numeric", maxLength: 4 },
    { nome: "tipo", rotulo: "Tipo", valor: v.tipo ?? "", opcoes: TIPOS_VEICULO.map((t) => ({ valor: t, rotulo: ROTULO_TIPO_VEICULO[t] })) },
    { nome: "quilometragem", rotulo: "Quilometragem (km)", valor: v.quilometragem ?? "", inputMode: "numeric", maxLength: 9 },
    { nome: "unidadeId", rotulo: "Unidade", valor: v.unidadeId ?? "", opcoes: unidades.map((u) => ({ valor: u.id, rotulo: u.nome })) },
  ];
}
