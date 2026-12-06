import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { acessoALeitura } from "@/lib/acesso";
import { pode } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { obterVeiculo, unidadesDoPerfil } from "@/lib/cadastros/veiculos";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { FormularioCadastro } from "@/components/cadastros/FormularioCadastro";
import { Placa } from "@/components/cadastros/Placa";
import { camposDoVeiculo } from "../../campos";
import { salvarVeiculo } from "../../acoes";

export const metadata: Metadata = { title: "Editar veículo" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("veiculo");
  if (!permitido) return <SemPermissao />;
  const { id } = await params;
  const detalhe = await obterVeiculo(prisma, usuario, id);
  if (!detalhe.ok) return detalhe.motivo === "semPermissao" ? <SemPermissao /> : notFound();
  const { veiculo } = detalhe;
  if (!pode(usuario, "editar", "veiculo", { unidadeId: veiculo.unidadeId })) return <SemPermissao />;
  const unidades = await unidadesDoPerfil(prisma, usuario, "criar");

  return (
    <section className="pilha">
      <h1>
        Editar veículo <Placa valor={veiculo.placa} grande />
      </h1>
      <FormularioCadastro
        campos={camposDoVeiculo(unidades, {
          placa: veiculo.placa,
          marca: veiculo.marca,
          modelo: veiculo.modelo,
          ano: String(veiculo.ano),
          tipo: veiculo.tipo,
          quilometragem: String(veiculo.quilometragem),
          unidadeId: veiculo.unidadeId,
        })}
        acao={salvarVeiculo.bind(null, veiculo.id)}
        enviar="Salvar alterações"
        cancelarHref={`/veiculos/${veiculo.id}`}
      />
    </section>
  );
}
