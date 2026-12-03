"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { alterarSituacaoPeca, criarPeca, editarPeca } from "@/lib/cadastros/pecas";
import type { ResultadoAcao } from "@/lib/cadastros/resultado";
import { textoDoFormulario } from "@/lib/cadastros/validacao";
import { exigirUsuario } from "@/lib/sessao";

const CAMPOS = ["codigo", "nome", "preco"] as const;

/** Cria (id nulo) ou edita. A permissão é conferida no servidor, em `src/lib/cadastros/pecas.ts`. */
export async function salvarPeca(id: string | null, _anterior: ResultadoAcao | null, formulario: FormData): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const entrada = textoDoFormulario(formulario, CAMPOS);
  const resultado = id ? await editarPeca(prisma, usuario, id, entrada) : await criarPeca(prisma, usuario, entrada);
  if (!resultado.ok) return { ...resultado, valores: entrada };
  revalidatePath("/pecas");
  redirect("/pecas");
}

export async function mudarSituacaoPeca(
  id: string,
  acao: "desativar" | "reativar",
  _anterior: ResultadoAcao | null,
  _formulario: FormData,
): Promise<ResultadoAcao | null> {
  const usuario = await exigirUsuario();
  const resultado = await alterarSituacaoPeca(prisma, usuario, id, acao);
  if (!resultado.ok) return resultado;
  revalidatePath("/pecas");
  return null;
}
