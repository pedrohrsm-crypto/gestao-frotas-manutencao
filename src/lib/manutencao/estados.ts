/**
 * Máquina de estados da manutenção — mora só aqui (docs/DOMINIO.md §Estados).
 * Funções puras: a tela decide o que mostrar e o servidor decide o que aceitar
 * chamando as MESMAS `transicoesPermitidas` e `validarTransicao`.
 *
 * Quem pode o quê vem da matriz em `src/lib/permissoes.ts` (via `pode`); aqui moram só
 * as regras de estado e as condições que a matriz não expressa (ex.: uma oficina orça uma vez).
 */
import type { EstadoManutencao } from "@/generated/prisma/enums";
import { pode, type Acao, type UsuarioComPerfil } from "@/lib/permissoes";

export type AcaoManutencao = Extract<
  Acao,
  "abrirOrcamento" | "orcar" | "aprovar" | "reprovar" | "executar" | "concluir" | "cancelar"
>;

/** O que a máquina precisa saber da manutenção (dados do registro, sem acesso ao banco). */
export type ContextoManutencao = {
  /** Unidade do veículo da manutenção. */
  unidadeId: string;
  solicitanteId: string;
  /** Oficina do orçamento aprovado (null até a aprovação). */
  oficinaId: string | null;
  /** Oficinas que já enviaram orçamento a esta manutenção. */
  oficinasQueOrcaram: readonly string[];
};

export type Transicao = {
  acao: AcaoManutencao;
  de: EstadoManutencao;
  para: EstadoManutencao;
  rotulo: string;
  /** O comentário é obrigatório para executar a transição. */
  exigeComentario: boolean;
  /** Falso quando a ação não muda o estado (orçamento adicional em AGUARDANDO_APROVACAO). */
  mudaEstado: boolean;
};

export type CodigoRecusa = "TRANSICAO_INVALIDA" | "SEM_PERMISSAO";

export type ResultadoValidacao =
  | { ok: true; transicao: Transicao }
  | { ok: false; codigo: CodigoRecusa; mensagem: string };

type LinhaDaTabela = { de: EstadoManutencao; para: EstadoManutencao; acao: AcaoManutencao };

/**
 * A tabela de transições. O envio de orçamento é a transição "automática" do domínio:
 * o primeiro orçamento leva EM_ORCAMENTO → AGUARDANDO_APROVACAO e os seguintes entram
 * enquanto o gestor ainda não decidiu (o estado fica como está).
 */
const TABELA: readonly LinhaDaTabela[] = [
  { de: "SOLICITADA", para: "EM_ORCAMENTO", acao: "abrirOrcamento" },
  { de: "EM_ORCAMENTO", para: "AGUARDANDO_APROVACAO", acao: "orcar" },
  { de: "AGUARDANDO_APROVACAO", para: "AGUARDANDO_APROVACAO", acao: "orcar" },
  { de: "AGUARDANDO_APROVACAO", para: "APROVADA", acao: "aprovar" },
  { de: "AGUARDANDO_APROVACAO", para: "REPROVADA", acao: "reprovar" },
  { de: "APROVADA", para: "EM_EXECUCAO", acao: "executar" },
  { de: "EM_EXECUCAO", para: "CONCLUIDA", acao: "concluir" },
  { de: "SOLICITADA", para: "CANCELADA", acao: "cancelar" },
  { de: "EM_ORCAMENTO", para: "CANCELADA", acao: "cancelar" },
  { de: "AGUARDANDO_APROVACAO", para: "CANCELADA", acao: "cancelar" },
];

const ROTULO: Record<AcaoManutencao, string> = {
  abrirOrcamento: "Abrir para orçamento",
  orcar: "Enviar orçamento",
  aprovar: "Aprovar orçamento",
  reprovar: "Reprovar manutenção",
  executar: "Iniciar execução",
  concluir: "Concluir manutenção",
  cancelar: "Cancelar solicitação",
};

const EXIGE_COMENTARIO: ReadonlySet<AcaoManutencao> = new Set<AcaoManutencao>(["reprovar"]);

export const ESTADOS_TERMINAIS: readonly EstadoManutencao[] = ["CONCLUIDA", "REPROVADA", "CANCELADA"];

/** Estados em que as oficinas ainda podem enviar orçamento (até o gestor decidir). */
export const ESTADOS_ABERTOS_A_ORCAMENTO: readonly EstadoManutencao[] = ["EM_ORCAMENTO", "AGUARDANDO_APROVACAO"];

/**
 * O escopo `emOrcamento` da matriz de permissões ("aberta a qualquer oficina") é lido sobre
 * este estado: enquanto o gestor não decide, uma manutenção em AGUARDANDO_APROVACAO continua
 * aberta a orçamentos das oficinas que ainda não orçaram (é o que o seed de demonstração
 * mostra na man-05). Mora aqui para a leitura e a escrita não divergirem.
 */
export function estadoParaPermissao(estado: EstadoManutencao): EstadoManutencao {
  return ESTADOS_ABERTOS_A_ORCAMENTO.includes(estado) ? "EM_ORCAMENTO" : estado;
}

function linhasDe(estado: EstadoManutencao, acao: AcaoManutencao): LinhaDaTabela | undefined {
  return TABELA.find((linha) => linha.de === estado && linha.acao === acao);
}

function paraTransicao(linha: LinhaDaTabela): Transicao {
  return {
    acao: linha.acao,
    de: linha.de,
    para: linha.para,
    rotulo: ROTULO[linha.acao],
    exigeComentario: EXIGE_COMENTARIO.has(linha.acao),
    mudaEstado: linha.de !== linha.para,
  };
}

function recusar(codigo: CodigoRecusa, mensagem: string): ResultadoValidacao {
  return { ok: false, codigo, mensagem };
}

/**
 * Valida se `usuario` pode executar `acao` na manutenção que está em `estado`.
 * Ordem: a ação existe a partir do estado → a matriz de permissões cobre o usuário → as condições
 * que a matriz não expressa.
 */
export function validarTransicao(
  acao: AcaoManutencao,
  estado: EstadoManutencao,
  usuario: UsuarioComPerfil,
  contexto: ContextoManutencao,
): ResultadoValidacao {
  const linha = linhasDe(estado, acao);
  if (!linha) {
    return recusar("TRANSICAO_INVALIDA", `A ação "${ROTULO[acao]}" não vale para uma manutenção neste estado.`);
  }

  const permitido = pode(usuario, acao, "manutencao", {
    unidadeId: contexto.unidadeId,
    solicitanteId: contexto.solicitanteId,
    estado: estadoParaPermissao(estado),
    oficinaIds: contexto.oficinaId ? [contexto.oficinaId] : [],
  });
  if (!permitido) {
    return recusar("SEM_PERMISSAO", `Seu perfil não pode executar "${ROTULO[acao]}" nesta manutenção.`);
  }

  switch (acao) {
    case "orcar":
      if (!usuario.oficinaId) {
        return recusar("SEM_PERMISSAO", "Só um usuário de oficina envia orçamento.");
      }
      if (contexto.oficinasQueOrcaram.includes(usuario.oficinaId)) {
        return recusar("TRANSICAO_INVALIDA", "Sua oficina já enviou orçamento para esta manutenção.");
      }
      break;
    case "executar":
    case "concluir":
      if (!contexto.oficinaId) {
        return recusar("TRANSICAO_INVALIDA", "Esta manutenção não tem oficina aprovada.");
      }
      break;
    case "cancelar":
      if (usuario.perfil === "MOTORISTA" && estado !== "SOLICITADA") {
        return recusar("SEM_PERMISSAO", "O solicitante só cancela enquanto a solicitação está como Solicitada.");
      }
      break;
    default:
      break;
  }

  return { ok: true, transicao: paraTransicao(linha) };
}

/** Transições (e o envio de orçamento) que o usuário pode executar agora, para a tela montar os botões. */
export function transicoesPermitidas(
  estado: EstadoManutencao,
  usuario: UsuarioComPerfil,
  contexto: ContextoManutencao,
): Transicao[] {
  return TABELA.filter((linha) => linha.de === estado).flatMap((linha) => {
    const resultado = validarTransicao(linha.acao, estado, usuario, contexto);
    return resultado.ok ? [resultado.transicao] : [];
  });
}

/** Quem solicita: o motorista e o gestor da unidade do veículo, e o administrador. */
export function validarSolicitacao(
  usuario: UsuarioComPerfil,
  veiculo: { unidadeId: string; estado: "ATIVO" | "EM_MANUTENCAO" | "INATIVO" },
): { ok: true } | { ok: false; codigo: CodigoRecusa; mensagem: string } {
  if (!pode(usuario, "solicitar", "manutencao", { unidadeId: veiculo.unidadeId })) {
    return { ok: false, codigo: "SEM_PERMISSAO", mensagem: "Você só solicita manutenção para veículos da sua unidade." };
  }
  if (veiculo.estado === "INATIVO") {
    return { ok: false, codigo: "TRANSICAO_INVALIDA", mensagem: "Veículo inativo não recebe nova solicitação." };
  }
  return { ok: true };
}
