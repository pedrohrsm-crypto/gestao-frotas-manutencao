import type { Metadata } from "next";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDeOficina } from "../campos";
import { salvarOficina } from "../acoes";

export const metadata: Metadata = { title: "Nova oficina" };

export default async function Pagina() {
  const { usuario, permitido } = await acessoALeitura("oficina");
  if (!permitido || !podeAlgum(usuario, "criar", "oficina")) return <SemPermissao />;
  return (
    <section className="pilha">
      <h1>Nova oficina</h1>
      <FormularioCadastro campos={camposDeOficina()} acao={salvarOficina.bind(null, null)} enviar="Criar oficina" cancelarHref="/oficinas" />
    </section>
  );
}
