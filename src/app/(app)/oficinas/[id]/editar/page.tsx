import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { obterOficina } from "@/lib/cadastros/oficinas";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDeOficina } from "../../campos";
import { salvarOficina } from "../../acoes";

export const metadata: Metadata = { title: "Editar oficina" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("oficina");
  if (!permitido || !podeAlgum(usuario, "editar", "oficina")) return <SemPermissao />;
  const { id } = await params;
  const registro = await obterOficina(prisma, usuario, id);
  if (!registro) notFound();
  return (
    <section className="pilha">
      <h1>Editar oficina</h1>
      <FormularioCadastro
        campos={camposDeOficina({ nome: registro.nome, cnpj: registro.cnpj, cidade: registro.cidade, telefone: registro.telefone })}
        acao={salvarOficina.bind(null, registro.id)}
        enviar="Salvar alterações"
        cancelarHref="/oficinas"
      />
    </section>
  );
}
