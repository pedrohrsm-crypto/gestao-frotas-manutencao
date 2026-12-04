"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirUsuario } from "@/lib/sessao";
import { inteiroDoCampo, reaisParaCentavos } from "@/lib/manutencao/entrada";
import type { EstadoFormulario, Resultado } from "@/lib/manutencao/resultado";
import {
  abrirParaOrcamento,
  aprovarOrcamento,
  cancelarManutencao,
  concluirManutencao,
  enviarOrcamento,
  iniciarExecucao,
  reprovarManutencao,
  solicitarManutencao,
  type ItemEntrada,
} from "@/lib/manutencao/servico";

/**
 * Ações de servidor do fluxo. O perfil vem sempre da sessão (cookie assinado), nunca do formulário;
 * a conferência de permissão é feita no serviço, na mesma transação da escrita.
 */

function texto(formulario: FormData, nome: string): string {
  const valor = formulario.get(nome);
  return typeof valor === "string" ? valor : "";
}

function erroInterno(erro: unknown): EstadoFormulario {
  console.error("Falha inesperada numa ação de manutenção:", erro);
  return { ok: false, codigo: "ERRO_INTERNO", erro: "Não foi possível concluir a ação. Tente novamente em instantes." };
}

function aoTerminar(resultado: Resultado<{ manutencaoId: string }>, mensagem: string): EstadoFormulario {
  if (!resultado.ok) return resultado;
  revalidatePath("/manutencoes");
  revalidatePath(`/manutencoes/${resultado.dados.manutencaoId}`);
  return { ok: true, mensagem };
}

export async function solicitar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  let resultado: Resultado<{ manutencaoId: string }>;
  try {
    resultado = await solicitarManutencao(prisma, usuario, {
      veiculoId: texto(formulario, "veiculoId"),
      descricao: texto(formulario, "descricao"),
      prioridade: texto(formulario, "prioridade"),
    });
  } catch (erro) {
    return erroInterno(erro);
  }
  if (!resultado.ok) return resultado;
  revalidatePath("/manutencoes");
  redirect(`/manutencoes/${resultado.dados.manutencaoId}`);
}

export async function abrirOrcamento(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  try {
    return aoTerminar(
      await abrirParaOrcamento(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        comentario: texto(formulario, "comentario"),
      }),
      "Manutenção aberta para orçamento.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

export async function aprovar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  try {
    return aoTerminar(
      await aprovarOrcamento(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        orcamentoId: texto(formulario, "orcamentoId"),
        comentario: texto(formulario, "comentario"),
      }),
      "Orçamento aprovado; os demais foram recusados.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

export async function reprovar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  try {
    return aoTerminar(
      await reprovarManutencao(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        comentario: texto(formulario, "comentario"),
      }),
      "Manutenção reprovada.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

export async function cancelar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  try {
    return aoTerminar(
      await cancelarManutencao(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        comentario: texto(formulario, "comentario"),
      }),
      "Solicitação cancelada.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

export async function iniciar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  try {
    return aoTerminar(
      await iniciarExecucao(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        comentario: texto(formulario, "comentario"),
      }),
      "Execução iniciada; o veículo está em manutenção.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

export async function concluir(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const quilometragem = inteiroDoCampo(texto(formulario, "quilometragem"));
  if (quilometragem === null) {
    const erro = "Informe a quilometragem do veículo (número inteiro, sem pontos).";
    return { ok: false, codigo: "VALIDACAO", erro, campos: { quilometragem: erro } };
  }
  try {
    return aoTerminar(
      await concluirManutencao(prisma, usuario, {
        manutencaoId: texto(formulario, "manutencaoId"),
        quilometragem,
        comentario: texto(formulario, "comentario"),
      }),
      "Manutenção concluída; o veículo voltou a ficar ativo.",
    );
  } catch (erro) {
    return erroInterno(erro);
  }
}

/** Itens do orçamento chegam em campos repetidos (`item`, `quantidade`, `valor`), alinhados por posição. */
function lerItens(formulario: FormData): { itens: ItemEntrada[]; erro?: string } {
  const escolhidos = formulario.getAll("item").map(String);
  const quantidades = formulario.getAll("quantidade").map(String);
  const valores = formulario.getAll("valor").map(String);
  if (escolhidos.length !== quantidades.length || escolhidos.length !== valores.length) {
    return { itens: [], erro: "Linhas de item incompletas. Recarregue a página e tente de novo." };
  }
  const itens: ItemEntrada[] = [];
  for (const [i, escolhido] of escolhidos.entries()) {
    const linha = i + 1;
    const [tipo, itemId] = escolhido.split(":");
    if ((tipo !== "PECA" && tipo !== "SERVICO") || !itemId) {
      return { itens: [], erro: `Linha ${linha}: escolha a peça ou o serviço.` };
    }
    const quantidade = inteiroDoCampo(quantidades[i] ?? "");
    if (quantidade === null) return { itens: [], erro: `Linha ${linha}: quantidade deve ser um número inteiro.` };
    const valorUnitarioCentavos = reaisParaCentavos(valores[i] ?? "");
    if (valorUnitarioCentavos === null) return { itens: [], erro: `Linha ${linha}: valor unitário inválido (ex.: 47,90).` };
    itens.push({ tipo, itemId, quantidade, valorUnitarioCentavos });
  }
  return { itens };
}

export async function orcar(_anterior: EstadoFormulario, formulario: FormData): Promise<EstadoFormulario> {
  const usuario = await exigirUsuario();
  const { itens, erro } = lerItens(formulario);
  if (erro) return { ok: false, codigo: "VALIDACAO", erro, campos: { itens: erro } };
  const prazoDias = inteiroDoCampo(texto(formulario, "prazoDias"));
  if (prazoDias === null) {
    const msg = "Informe o prazo em dias (número inteiro).";
    return { ok: false, codigo: "VALIDACAO", erro: msg, campos: { prazoDias: msg } };
  }
  try {
    const resultado = await enviarOrcamento(prisma, usuario, {
      manutencaoId: texto(formulario, "manutencaoId"),
      prazoDias,
      observacao: texto(formulario, "observacao"),
      itens,
    });
    if (!resultado.ok) return resultado;
    return aoTerminar({ ok: true, dados: { manutencaoId: resultado.dados.manutencaoId } }, "Orçamento enviado.");
  } catch (e) {
    return erroInterno(e);
  }
}
