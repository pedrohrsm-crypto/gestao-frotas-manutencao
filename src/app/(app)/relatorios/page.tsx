import type { Metadata } from "next";
import { acessoALeitura } from "@/lib/acesso";
import { secao } from "@/lib/navegacao";
import { EmConstrucao, SemPermissao } from "@/components/ui/EmConstrucao";

const SECAO = secao("/relatorios");

export const metadata: Metadata = { title: SECAO.rotulo };

export default async function Pagina() {
  const { permitido } = await acessoALeitura("relatorio");
  if (!permitido) return <SemPermissao />;
  return <EmConstrucao titulo={SECAO.rotulo} descricao={SECAO.descricao} />;
}
