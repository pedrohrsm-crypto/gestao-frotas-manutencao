import type { Metadata } from "next";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDeServico } from "../campos";
import { salvarServico } from "../acoes";

export const metadata: Metadata = { title: "Novo serviço" };

export default async function Pagina() {
  const { usuario, permitido } = await acessoALeitura("servico");
  if (!permitido || !podeAlgum(usuario, "criar", "servico")) return <SemPermissao />;
  return (
    <section className="pilha">
      <h1>Novo serviço</h1>
      <FormularioCadastro campos={camposDeServico()} acao={salvarServico.bind(null, null)} enviar="Criar serviço" cancelarHref="/servicos" />
    </section>
  );
}
