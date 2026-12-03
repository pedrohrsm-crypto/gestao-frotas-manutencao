"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { alterarSituacaoVeiculo, criarVeiculo, editarVeiculo } from "@/lib/cadastros/veiculos";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";
import { textoDoFormulario } from "@/lib/cadastros/validacao";
import { exigirUsuario } from "@/lib/sessao";

const CAMPOS = ["placa", "modelo", "marca", "ano", "tipo", "quilometragem", "unidadeId"] as const;

/** Cria (id nulo) ou edita. A permissão é conferida no servidor, em `src/lib/cadastros/veiculos.ts`. */
export async function salvarVeiculo(id: string | null, _anterior: ResultadoAcao | null, formulario: FormData): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const entrada = textoDoFormulario(formulario, CAMPOS);
  const resultado = id ? await editarVeiculo(prisma, usuario, id, entrada) : await criarVeiculo(prisma, usuario, entrada);
  if (!resultado.ok) return { ...resultado, valores: entrada };
  revalidatePath("/veiculos");
  redirect(`/veiculos/${resultado.id}`);
}

export async function mudarSituacaoVeiculo(
  id: string,
  acao: "desativar" | "reativar",
  _anterior: ResultadoAcao | null,
  _formulario: FormData,
): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const resultado = await alterarSituacaoVeiculo(prisma, usuario, id, acao);
  if (!resultado.ok) return resultado;
  revalidatePath("/veiculos");
  revalidatePath(`/veiculos/${id}`);
  return null;
}
