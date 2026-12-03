"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { alterarSituacaoOficina, criarOficina, editarOficina } from "@/lib/cadastros/oficinas";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";
import { textoDoFormulario } from "@/lib/cadastros/validacao";
import { exigirUsuario } from "@/lib/sessao";

const CAMPOS = ["nome", "cnpj", "cidade", "telefone"] as const;

/** Cria (id nulo) ou edita. A permissão é conferida no servidor, em `src/lib/cadastros/oficinas.ts`. */
export async function salvarOficina(id: string | null, _anterior: ResultadoAcao | null, formulario: FormData): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const entrada = textoDoFormulario(formulario, CAMPOS);
  const resultado = id ? await editarOficina(prisma, usuario, id, entrada) : await criarOficina(prisma, usuario, entrada);
  if (!resultado.ok) return { ...resultado, valores: entrada };
  revalidatePath("/oficinas");
  redirect("/oficinas");
}

export async function mudarSituacaoOficina(
  id: string,
  acao: "desativar" | "reativar",
  _anterior: ResultadoAcao | null,
  _formulario: FormData,
): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const resultado = await alterarSituacaoOficina(prisma, usuario, id, acao);
  if (!resultado.ok) return resultado;
  revalidatePath("/oficinas");
  return null;
}
