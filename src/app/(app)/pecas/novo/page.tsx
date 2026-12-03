import type { Metadata } from "next";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDePeca } from "../campos";
import { salvarPeca } from "../acoes";

export const metadata: Metadata = { title: "Nova peça" };

export default async function Pagina() {
  const { usuario, permitido } = await acessoALeitura("peca");
  if (!permitido || !podeAlgum(usuario, "criar", "peca")) return <SemPermissao />;
  return (
    <section className="pilha">
      <h1>Nova peça</h1>
      <FormularioCadastro campos={camposDePeca()} acao={salvarPeca.bind(null, null)} enviar="Criar peça" cancelarHref="/pecas" />
    </section>
  );
}
