"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { abrirSessao, encerrarSessao } from "@/lib/sessao";

export type ResultadoEntrar = { ok: false; erro: string } | null;

/** Abre a sessão simulada como o usuário escolhido (só usuários ativos do seed). */
export async function entrarComo(_anterior: ResultadoEntrar, formulario: FormData): Promise<ResultadoEntrar> {
  const usuarioId = formulario.get("usuarioId");
  if (typeof usuarioId !== "string" || usuarioId === "") {
    return { ok: false, erro: "Escolha um usuário para entrar." };
  }
  const usuario = await prisma.usuario.findFirst({ where: { id: usuarioId, ativo: true }, select: { id: true } });
  if (!usuario) {
    return { ok: false, erro: "Usuário não encontrado ou inativo. Rode `npm run db:setup` e tente de novo." };
  }
  await abrirSessao(usuario.id);
  redirect("/");
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect("/entrar");
}
