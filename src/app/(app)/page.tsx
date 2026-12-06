import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { exigirUsuario } from "@/lib/sessao";
import { ROTULO_PERFIL } from "@/lib/permissoes";
import { secoesVisiveis } from "@/lib/navegacao";
import { IconeSecao } from "@/components/ui/icones";
import { LinhaDeEstados } from "@/components/ui/LinhaDeEstados";

export const metadata: Metadata = { title: "Painel" };

export default async function Painel() {
  const usuario = await exigirUsuario();
  const vinculo = usuario.unidadeId
    ? await prisma.unidade.findUnique({ where: { id: usuario.unidadeId }, select: { nome: true } })
    : usuario.oficinaId
      ? await prisma.oficina.findUnique({ where: { id: usuario.oficinaId }, select: { nome: true } })
      : null;
  const secoes = secoesVisiveis(usuario).filter((s) => s.href !== "/");

  return (
    <div className="pilha">
      <section>
        <h1>Painel</h1>
        <p className="texto-suave">
          Olá, {usuario.nome}. Você entrou como <strong>{ROTULO_PERFIL[usuario.perfil]}</strong>
          {vinculo ? <> — {vinculo.nome}</> : <> — todas as unidades</>}.
        </p>
      </section>
      <section aria-labelledby="titulo-areas">
        <h2 id="titulo-areas">Suas áreas</h2>
        <ul className="grade-cartoes">
          {secoes.map((secao) => (
            <li key={secao.href}>
              <Link href={secao.href} className="cartao cartao-link">
                <h3>
                  <IconeSecao href={secao.href} tamanho={24} />
                  {secao.rotulo}
                </h3>
                <p className="texto-suave">{secao.descricao}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="titulo-fluxo" className="cartao">
        <h2 id="titulo-fluxo">Como uma manutenção caminha</h2>
        <p className="texto-suave">
          Toda manutenção passa por todas as etapas, na ordem: não há atalho. Reprovada e cancelada encerram o fluxo.
        </p>
        <LinhaDeEstados estado={null} rotulo="Fluxo de uma manutenção" />
      </section>
    </div>
  );
}
