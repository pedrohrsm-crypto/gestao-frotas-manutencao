/**
 * Filtros dos relatórios (período e unidade) lidos da URL. Uma função só serve a página e a rota CSV,
 * então a tela e o arquivo nunca discordam. O período vale para a data de abertura da manutenção,
 * no fuso de Brasília (UTC-3, sem horário de verão desde 2019).
 */
import { escopos, pode, type UsuarioComPerfil } from "@/lib/permissoes";

export type FiltrosRelatorio = {
  /** Início do período (inclusive), instante UTC. */
  de?: Date;
  /** Fim do período (exclusive): meia-noite do dia seguinte ao "até". */
  ateExclusivo?: Date;
  /** Texto original ("AAAA-MM-DD"), para devolver ao formulário. */
  deTexto?: string;
  ateTexto?: string;
  /** Unidade efetiva (o gestor fica sempre preso à própria). */
  unidadeId?: string;
};

export type ResultadoFiltros = { ok: true; filtros: FiltrosRelatorio } | { ok: false; erro: string };

const PADRAO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
const DIA_EM_MS = 24 * 60 * 60 * 1000;

/** "2026-12-03" → meia-noite de Brasília como instante UTC; `null` se não for uma data real. */
export function inicioDoDia(texto: string): Date | null {
  const m = PADRAO_DATA.exec(texto);
  if (!m) return null;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const verificacao = new Date(Date.UTC(ano, mes - 1, dia));
  if (verificacao.getUTCFullYear() !== ano || verificacao.getUTCMonth() !== mes - 1 || verificacao.getUTCDate() !== dia) {
    return null;
  }
  return new Date(`${texto}T00:00:00-03:00`);
}

function um(valor: string | string[] | undefined): string | undefined {
  const v = Array.isArray(valor) ? valor[0] : valor;
  return v === undefined || v === "" ? undefined : v;
}

export type ParametrosBrutos = Record<string, string | string[] | undefined>;

/** O perfil pode ver relatórios? (recusa também gestor sem unidade). */
export function podeVerRelatorios(usuario: UsuarioComPerfil): boolean {
  return escopos(usuario, "exportar", "relatorio").some((escopo) =>
    escopo === "tudo" ? true : usuario.unidadeId !== null && pode(usuario, "exportar", "relatorio", { unidadeId: usuario.unidadeId }),
  );
}

export function lerFiltros(usuario: UsuarioComPerfil, parametros: ParametrosBrutos): ResultadoFiltros {
  if (!podeVerRelatorios(usuario)) return { ok: false, erro: "Seu perfil não pode ver relatórios." };

  const filtros: FiltrosRelatorio = {};
  const deTexto = um(parametros.de);
  const ateTexto = um(parametros.ate);
  if (deTexto) {
    const de = inicioDoDia(deTexto);
    if (!de) return { ok: false, erro: "Data inicial inválida. Use o formato AAAA-MM-DD." };
    filtros.de = de;
    filtros.deTexto = deTexto;
  }
  if (ateTexto) {
    const ate = inicioDoDia(ateTexto);
    if (!ate) return { ok: false, erro: "Data final inválida. Use o formato AAAA-MM-DD." };
    filtros.ateExclusivo = new Date(ate.getTime() + DIA_EM_MS);
    filtros.ateTexto = ateTexto;
  }
  if (filtros.de && filtros.ateExclusivo && filtros.de >= filtros.ateExclusivo) {
    return { ok: false, erro: "A data inicial não pode ser depois da data final." };
  }

  if (usuario.perfil === "ADMIN") {
    const unidadeId = um(parametros.unidade);
    if (unidadeId) filtros.unidadeId = unidadeId;
  } else if (usuario.unidadeId) {
    // Gestor: sempre a própria unidade, qualquer que seja o parâmetro.
    filtros.unidadeId = usuario.unidadeId;
  }

  // Confere de novo com a matriz, sobre o alvo efetivo.
  const alvo = filtros.unidadeId ? { unidadeId: filtros.unidadeId } : undefined;
  if (!pode(usuario, "exportar", "relatorio", alvo) || !pode(usuario, "ler", "relatorio", alvo)) {
    return { ok: false, erro: "Seu perfil não pode ver relatórios desta unidade." };
  }
  return { ok: true, filtros };
}
