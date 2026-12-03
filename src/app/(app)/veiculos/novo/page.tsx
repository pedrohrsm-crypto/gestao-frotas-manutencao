import type { Metadata } from "next";
import { acessoALeitura } from "@/lib/acesso";
import { podeAlgum } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { unidadesDoPerfil } from "@/lib/cadastros/veiculos";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { camposDoVeiculo } from "../campos";
import { salvarVeiculo } from "../acoes";

export const metadata: Metadata = { title: "Novo veículo" };

export default async function Pagina() {
  const { usuario, permitido } = await acessoALeitura("veiculo");
  if (!permitido || !podeAlgum(usuario, "criar", "veiculo")) return <SemPermissao />;
  const unidades = await unidadesDoPerfil(prisma, usuario, "criar");
  return (
    <section className="pilha">
      <h1>Novo veículo</h1>
      <FormularioCadastro
        campos={camposDoVeiculo(unidades, { unidadeId: unidades.length === 1 ? (unidades[0]?.id ?? "") : "" })}
        acao={salvarVeiculo.bind(null, null)}
        enviar="Criar veículo"
        cancelarHref="/veiculos"
      />
    </section>
  );
}
