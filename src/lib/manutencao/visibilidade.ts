/**
 * O que cada perfil enxerga de manutenções, orçamentos e eventos — decidido no servidor.
 *
 * `filtroDeLeitura` (para listas) e `podeVer` (para um registro) saem da MESMA matriz
 * (`escopos` / `pode`), então lista e detalhe nunca discordam; o teste de integração confere
 * os dois contra o seed inteiro.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { EstadoManutencao } from "@/generated/prisma/enums";
import { pode, escopos, type Alvo, type UsuarioComPerfil } from "@/lib/permissoes";
import { ESTADOS_ABERTOS_A_ORCAMENTO, estadoParaPermissao } from "@/lib/manutencao/estados";

type ManutencaoParaLeitura = {
  estado: EstadoManutencao;
  solicitanteId: string;
  oficinaId: string | null;
  veiculo: { unidadeId: string };
  orcamentos: readonly { oficinaId: string }[];
};

/** Alvo de leitura: a oficina "ligada" é a aprovada e toda oficina que enviou orçamento (as próprias). */
export function alvoDeLeitura(m: ManutencaoParaLeitura): Alvo {
  return {
    unidadeId: m.veiculo.unidadeId,
    solicitanteId: m.solicitanteId,
    estado: estadoParaPermissao(m.estado),
    oficinaIds: [m.oficinaId, ...m.orcamentos.map((o) => o.oficinaId)],
  };
}

export function podeVer(usuario: UsuarioComPerfil, m: ManutencaoParaLeitura): boolean {
  return pode(usuario, "ler", "manutencao", alvoDeLeitura(m));
}

const NENHUMA: Prisma.ManutencaoWhereInput = { id: { in: [] } };

/** `where` do Prisma equivalente a `podeVer` para listas. Sem nenhum escopo, não vê nada. */
export function filtroDeLeitura(usuario: UsuarioComPerfil): Prisma.ManutencaoWhereInput {
  const partes: Prisma.ManutencaoWhereInput[] = [];
  for (const escopo of escopos(usuario, "ler", "manutencao")) {
    switch (escopo) {
      case "tudo":
        return {};
      case "unidade":
        partes.push(usuario.unidadeId ? { veiculo: { unidadeId: usuario.unidadeId } } : NENHUMA);
        break;
      case "proprias":
        partes.push({ solicitanteId: usuario.id });
        break;
      case "oficina":
        partes.push(
          usuario.oficinaId
            ? { OR: [{ oficinaId: usuario.oficinaId }, { orcamentos: { some: { oficinaId: usuario.oficinaId } } }] }
            : NENHUMA,
        );
        break;
      case "emOrcamento":
        partes.push({ estado: { in: [...ESTADOS_ABERTOS_A_ORCAMENTO] } });
        break;
    }
  }
  return partes.length === 0 ? NENHUMA : { OR: partes };
}

/**
 * Orçamentos: gestão (administrador e gestor da unidade, já filtrados pela manutenção) vê todos;
 * a oficina vê só o próprio; o motorista não vê valores. A matriz não tem recurso "orçamento",
 * então a regra mora aqui, em um lugar só.
 */
export function filtroDeOrcamentos(usuario: UsuarioComPerfil): Prisma.OrcamentoWhereInput {
  switch (usuario.perfil) {
    case "ADMIN":
    case "GESTOR":
      return {};
    case "OFICINA":
      return usuario.oficinaId ? { oficinaId: usuario.oficinaId } : { id: { in: [] } };
    case "MOTORISTA":
      return { id: { in: [] } };
  }
}

/** Linha do tempo: a oficina não vê o que as concorrentes fizeram (ex.: que também orçaram). */
export function filtroDeEventos(usuario: UsuarioComPerfil): Prisma.EventoManutencaoWhereInput {
  if (usuario.perfil !== "OFICINA") return {};
  return usuario.oficinaId
    ? { NOT: { usuario: { perfil: "OFICINA", oficinaId: { not: usuario.oficinaId } } } }
    : { usuario: { perfil: { not: "OFICINA" } } };
}
