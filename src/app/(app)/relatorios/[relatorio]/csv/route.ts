import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { usuarioAtual } from "@/lib/sessao";
import { gerarCsv } from "@/lib/relatorios/csv";
import { lerFiltros } from "@/lib/relatorios/filtros";
import { manutencoesParaRelatorio } from "@/lib/relatorios/consultas";
import { ehIdRelatorio, montarRelatorio } from "@/lib/relatorios/montar";

/** Respostas de erro em texto simples; o arquivo só sai depois de sessão e permissão conferidas aqui no servidor. */
function recusa(status: number, mensagem: string): Response {
  return new Response(mensagem, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}

export async function GET(requisicao: NextRequest, contexto: { params: Promise<{ relatorio: string }> }) {
  const usuario = await usuarioAtual();
  if (!usuario) return recusa(401, "Sessão ausente ou expirada.");

  const { relatorio } = await contexto.params;
  if (!ehIdRelatorio(relatorio)) return recusa(404, "Relatório não encontrado.");

  const parametros = Object.fromEntries(requisicao.nextUrl.searchParams.entries());
  const lidos = lerFiltros(usuario, parametros);
  if (!lidos.ok) {
    // Perfil sem acesso é 403; parâmetro ruim é 400.
    const semAcesso = lidos.erro.startsWith("Seu perfil");
    return recusa(semAcesso ? 403 : 400, lidos.erro);
  }

  const manutencoes = await manutencoesParaRelatorio(prisma, usuario, lidos.filtros);
  const montado = montarRelatorio(relatorio, manutencoes, "csv");
  const corpo = gerarCsv(montado.cabecalho, montado.linhas);
  return new Response(corpo, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${relatorio}.csv"`,
      "cache-control": "no-store",
    },
  });
}
