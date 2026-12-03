"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { alterarSituacaoServico, criarServico, editarServico } from "@/lib/cadastros/servicos";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";
import { textoDoFormulario } from "@/lib/cadastros/validacao";
import { exigirUsuario } from "@/lib/sessao";

const CAMPOS = ["codigo", "nome", "preco"] as const;

/** Cria (id nulo) ou edita. A permissão é conferida no servidor, em `src/lib/cadastros/servicos.ts`. */
export async function salvarServico(id: string | null, _anterior: ResultadoAcao | null, formulario: FormData): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const entrada = textoDoFormulario(formulario, CAMPOS);
  const resultado = id ? await editarServico(prisma, usuario, id, entrada) : await criarServico(prisma, usuario, entrada);
  if (!resultado.ok) return { ...resultado, valores: entrada };
  revalidatePath("/servicos");
  redirect("/servicos");
}

export async function mudarSituacaoServico(
  id: string,
  acao: "desativar" | "reativar",
  _anterior: ResultadoAcao | null,
  _formulario: FormData,
): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const resultado = await alterarSituacaoServico(prisma, usuario, id, acao);
  if (!resultado.ok) return resultado;
  revalidatePath("/servicos");
  return null;
}
