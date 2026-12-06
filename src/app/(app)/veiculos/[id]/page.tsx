import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acessoALeitura } from "@/lib/acesso";
import { pode } from "@/lib/permissoes";
import { prisma } from "@/lib/db";
import { obterVeiculo } from "@/lib/cadastros/veiculos";
import { ROTULO_TIPO_VEICULO } from "@/lib/cadastros/opcoes";
import { quilometragem } from "@/lib/formato";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { SeloEstado } from "@/components/ui/SeloEstado";
import { BotaoAcao } from "@/components/cadastros/BotaoAcao";
import { FichaVeiculo } from "@/components/cadastros/FichaVeiculo";
import { Placa } from "@/components/cadastros/Placa";
import { mudarSituacaoVeiculo } from "../acoes";
import { HistoricoDeManutencoes } from "./historico";

export const metadata: Metadata = { title: "Veículo" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("veiculo");
  if (!permitido) return <SemPermissao />;
  const { id } = await params;
  const detalhe = await obterVeiculo(prisma, usuario, id);
  if (!detalhe.ok) return detalhe.motivo === "semPermissao" ? <SemPermissao /> : notFound();
  const { veiculo } = detalhe;
  const alvo = { unidadeId: veiculo.unidadeId };

  return (
    <section className="pilha">
      <h1>
        Veículo <Placa valor={veiculo.placa} grande />
      </h1>
      <FichaVeiculo
        placa={veiculo.placa}
        estado={<SeloEstado tipo="veiculo" estado={veiculo.estado} />}
        itens={[
          { rotulo: "Veículo", valor: `${veiculo.marca} ${veiculo.modelo} (${veiculo.ano}) · ${ROTULO_TIPO_VEICULO[veiculo.tipo]}` },
          { rotulo: "Unidade", valor: veiculo.unidade.nome },
          { rotulo: "Quilometragem", valor: quilometragem(veiculo.quilometragem) },
        ]}
      />
      <div className="filtros__acoes">
        {pode(usuario, "editar", "veiculo", alvo) ? (
          <Link href={`/veiculos/${veiculo.id}/editar`} className="botao botao--primario">
            Editar
          </Link>
        ) : null}
        {veiculo.estado === "ATIVO" && pode(usuario, "desativar", "veiculo", alvo) ? (
          <BotaoAcao acao={mudarSituacaoVeiculo.bind(null, veiculo.id, "desativar")} rotulo="Desativar" variante="perigo" />
        ) : null}
        {veiculo.estado === "INATIVO" && pode(usuario, "editar", "veiculo", alvo) ? (
          <BotaoAcao acao={mudarSituacaoVeiculo.bind(null, veiculo.id, "reativar")} rotulo="Reativar" />
        ) : null}
        <Link href="/veiculos" className="botao botao--secundario">
          Voltar à lista
        </Link>
      </div>
      <HistoricoDeManutencoes veiculoId={veiculo.id} usuario={usuario} />
    </section>
  );
}
