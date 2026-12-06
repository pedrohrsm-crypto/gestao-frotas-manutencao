import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { PERFIS, ROTULO_PERFIL } from "@/lib/permissoes";
import { AlternadorTema } from "@/components/ui/AlternadorTema";
import { FormEntrar, type GrupoParaEntrar } from "./FormEntrar";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function PaginaEntrar() {
  const usuarios = await prisma.usuario.findMany({
    where: { ativo: true },
    select: {
      id: true,
      nome: true,
      email: true,
      perfil: true,
      unidade: { select: { nome: true } },
      oficina: { select: { nome: true } },
    },
    orderBy: [{ nome: "asc" }],
  });

  const grupos: GrupoParaEntrar[] = PERFIS.map((perfil) => ({
    perfil,
    rotulo: ROTULO_PERFIL[perfil],
    usuarios: usuarios
      .filter((u) => u.perfil === perfil)
      .map((u) => ({
        id: u.id,
        nome: u.nome,
        detalhe: u.unidade?.nome ?? u.oficina?.nome ?? "Todas as unidades",
      })),
  })).filter((grupo) => grupo.usuarios.length > 0);

  return (
    <main className="entrar">
      <div className="entrar__topo">
        <h1>Frota+ Manutenção</h1>
        <AlternadorTema />
      </div>
      <p className="texto-suave">
        Demonstração com dados fictícios. Escolha com quem entrar — cada perfil vê uma parte diferente do sistema.
      </p>
      {grupos.length === 0 ? (
        <p className="aviso aviso--erro" role="alert">
          Nenhum usuário no banco. Rode <code>npm run db:setup</code> para criar os dados de demonstração.
        </p>
      ) : (
        <FormEntrar grupos={grupos} />
      )}
    </main>
  );
}
