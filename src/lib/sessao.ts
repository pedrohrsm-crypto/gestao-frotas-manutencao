/**
 * Sessão simulada: o usuário escolhe "entrar como" um usuário do seed.
 * O cookie guarda `usuarioId.assinatura`, com assinatura HMAC-SHA256 (segredo `SESSAO_SEGREDO`).
 * Cookie adulterado, sem assinatura ou de usuário inativo vale como "sem sessão".
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Perfil } from "@/lib/permissoes";

export const COOKIE_SESSAO = "frota_sessao";
export const TAMANHO_MINIMO_SEGREDO = 32;

export type UsuarioSessao = {
  id: string;
  nome: string;
  email: string;
  perfil: Perfil;
  unidadeId: string | null;
  oficinaId: string | null;
};

export function segredoDaSessao(): string {
  const segredo = process.env.SESSAO_SEGREDO;
  if (!segredo || segredo.length < TAMANHO_MINIMO_SEGREDO) {
    throw new Error(
      `SESSAO_SEGREDO ausente ou curto (mínimo ${TAMANHO_MINIMO_SEGREDO} caracteres). Copie .env.example para .env.`,
    );
  }
  return segredo;
}

function hmac(valor: string, segredo: string): string {
  return createHmac("sha256", segredo).update(valor).digest("base64url");
}

/** `usuarioId` → `usuarioId.assinatura`. */
export function assinar(usuarioId: string, segredo: string): string {
  if (!usuarioId || usuarioId.includes(".")) {
    throw new Error("Identificador de usuário inválido para a sessão");
  }
  return `${usuarioId}.${hmac(usuarioId, segredo)}`;
}

/** Devolve o `usuarioId` se a assinatura confere; senão `null`. Comparação em tempo constante. */
export function verificar(token: string | undefined | null, segredo: string): string | null {
  if (!token) return null;
  const ponto = token.lastIndexOf(".");
  if (ponto <= 0 || ponto === token.length - 1) return null;
  const usuarioId = token.slice(0, ponto);
  const recebida = Buffer.from(token.slice(ponto + 1));
  const esperada = Buffer.from(hmac(usuarioId, segredo));
  if (recebida.length !== esperada.length) return null;
  return timingSafeEqual(recebida, esperada) ? usuarioId : null;
}

/** Usuário da sessão atual, ou `null` se não há cookie válido ou o usuário está inativo. */
export async function usuarioAtual(): Promise<UsuarioSessao | null> {
  const loja = await cookies();
  const usuarioId = verificar(loja.get(COOKIE_SESSAO)?.value, segredoDaSessao());
  if (!usuarioId) return null;
  const { prisma } = await import("@/lib/db");
  const usuario = await prisma.usuario.findFirst({
    where: { id: usuarioId, ativo: true },
    select: { id: true, nome: true, email: true, perfil: true, unidadeId: true, oficinaId: true },
  });
  return usuario;
}

/** Como `usuarioAtual()`, mas redireciona para `/entrar` quando não há sessão válida. */
export async function exigirUsuario(): Promise<UsuarioSessao> {
  const usuario = await usuarioAtual();
  if (!usuario) redirect("/entrar");
  return usuario;
}

/** Grava o cookie assinado. Só pode ser chamada em Server Function ou Route Handler. */
export async function abrirSessao(usuarioId: string): Promise<void> {
  const loja = await cookies();
  loja.set(COOKIE_SESSAO, assinar(usuarioId, segredoDaSessao()), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function encerrarSessao(): Promise<void> {
  const loja = await cookies();
  loja.delete(COOKIE_SESSAO);
}
