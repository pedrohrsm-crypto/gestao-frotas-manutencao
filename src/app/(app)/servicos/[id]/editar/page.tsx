import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { obterServico } from "@/lib/cadastros/servicos";
import { centavosParaCampo } from "@/lib/cadastros/validacao";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDeServico } from "../../campos";
import { salvarServico } from "../../acoes";

export const metadata: Metadata = { title: "Editar serviço" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("servico");
  if (!permitido || !podeAlgum(usuario, "editar", "servico")) return <SemPermissao />;
  const { id } = await params;
  const registro = await obterServico(prisma, usuario, id);
  if (!registro) notFound();
  return (
    <section className="pilha">
      <h1>Editar serviço</h1>
      <FormularioCadastro
        campos={camposDeServico({ codigo: registro.codigo, nome: registro.nome, preco: centavosParaCampo(registro.precoCentavos) })}
        acao={salvarServico.bind(null, registro.id)}
        enviar="Salvar alterações"
        cancelarHref="/servicos"
      />
    </section>
  );
}
