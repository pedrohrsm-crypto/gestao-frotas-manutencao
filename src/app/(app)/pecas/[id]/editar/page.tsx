import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { obterPeca } from "@/lib/cadastros/pecas";
import { centavosParaCampo } from "@/lib/cadastros/validacao";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDePeca } from "../../campos";
import { salvarPeca } from "../../acoes";

export const metadata: Metadata = { title: "Editar peça" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("peca");
  if (!permitido || !podeAlgum(usuario, "editar", "peca")) return <SemPermissao />;
  const { id } = await params;
  const registro = await obterPeca(prisma, usuario, id);
  if (!registro) notFound();
  return (
    <section className="pilha">
      <h1>Editar peça</h1>
      <FormularioCadastro
        campos={camposDePeca({ codigo: registro.codigo, nome: registro.nome, preco: centavosParaCampo(registro.precoCentavos) })}
        acao={salvarPeca.bind(null, registro.id)}
        enviar="Salvar alterações"
        cancelarHref="/pecas"
      />
    </section>
  );
}
