import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirUsuario } from "@/lib/sessao";
import { podeAlgum } from "@/lib/permissoes";
import { placa } from "@/lib/formato";
import { veiculosParaSolicitar } from "@/lib/manutencao/consultas";
import { PRIORIDADES } from "@/lib/manutencao/servico";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { solicitar } from "../acoes";
import { ROTULO_PRIORIDADE } from "../SeloPrioridade";
import { FormNova } from "./FormNova";

export const metadata: Metadata = { title: "Nova solicitação" };

export default async function PaginaNova({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const usuario = await exigirUsuario();
  if (!podeAlgum(usuario, "solicitar", "manutencao")) return <SemPermissao />;

  const veiculos = await veiculosParaSolicitar(prisma, usuario);
  const sugerido = (await searchParams).veiculo;
  const veiculoInicial = veiculos.find((v) => v.id === (Array.isArray(sugerido) ? sugerido[0] : sugerido))?.id;

  return (
    <section className="pilha">
      <h1>Nova solicitação de manutenção</h1>
      {veiculos.length === 0 ? (
        <p className="aviso" role="status">
          Não há veículo disponível para solicitação na sua unidade.
        </p>
      ) : (
        <FormNova
          acao={solicitar}
          veiculoInicial={veiculoInicial}
          veiculos={veiculos.map((v) => ({
            valor: v.id,
            rotulo: `${placa(v.placa)} · ${v.modelo} (${v.unidade.nome})`,
          }))}
          prioridades={PRIORIDADES.map((valor) => ({ valor, rotulo: ROTULO_PRIORIDADE[valor] }))}
        />
      )}
      <div>
        <Link href="/manutencoes" className="botao botao--secundario">
          Voltar às manutenções
        </Link>
      </div>
    </section>
  );
}
