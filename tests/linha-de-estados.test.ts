import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LinhaDeEstados } from "@/components/ui/LinhaDeEstados";
import { modeloDaLinha, NOS_DA_LINHA } from "@/components/ui/linha-de-estados";
import { rotuloDeContexto } from "@/components/ui/contexto";
import { transicoesPermitidas } from "@/lib/manutencao/estados";
import type { EstadoManutencao } from "@/generated/prisma/enums";

const USUARIOS = [
  { id: "a", perfil: "ADMIN" as const, unidadeId: null, oficinaId: null },
  { id: "g", perfil: "GESTOR" as const, unidadeId: "uni", oficinaId: null },
  { id: "o", perfil: "OFICINA" as const, unidadeId: null, oficinaId: "ofi" },
];
const CONTEXTO = { unidadeId: "uni", solicitanteId: "s", oficinaId: "ofi", oficinasQueOrcaram: [] };
/** Destinos possíveis de um estado, somando o que cada perfil pode fazer. */
const destinosDe = (estado: EstadoManutencao) =>
  USUARIOS.flatMap((u) => transicoesPermitidas(estado, u, CONTEXTO).map((t) => t.para));

const situacoes = (estado: Parameters<typeof modeloDaLinha>[0]) => modeloDaLinha(estado).nos.map((n) => n.situacao);

describe("modelo da linha de estados", () => {
  it("tem os seis nós do fluxo, sem reprovada nem cancelada", () => {
    expect(NOS_DA_LINHA).toEqual(["SOLICITADA", "EM_ORCAMENTO", "AGUARDANDO_APROVACAO", "APROVADA", "EM_EXECUCAO", "CONCLUIDA"]);
  });

  it("estado intermediário: passados antes, atual aceso, futuros depois", () => {
    expect(situacoes("AGUARDANDO_APROVACAO")).toEqual(["passado", "passado", "atual", "futuro", "futuro", "futuro"]);
  });

  it("primeiro estado não tem passados; último tem só passados e o atual", () => {
    expect(situacoes("SOLICITADA")).toEqual(["atual", "futuro", "futuro", "futuro", "futuro", "futuro"]);
    expect(situacoes("CONCLUIDA")).toEqual(["passado", "passado", "passado", "passado", "passado", "atual"]);
  });

  it("cada estado da linha tem exatamente um nó atual, na própria posição", () => {
    for (const [i, estado] of NOS_DA_LINHA.entries()) {
      const nos = modeloDaLinha(estado).nos;
      expect(nos.filter((n) => n.situacao === "atual").map((n) => n.estado)).toEqual([estado]);
      expect(nos.slice(0, i).every((n) => n.situacao === "passado")).toBe(true);
      expect(nos.slice(i + 1).every((n) => n.situacao === "futuro")).toBe(true);
    }
  });

  it("reprovada fica fora da linha, sem nó atual, com a decisão marcada como passada", () => {
    const modelo = modeloDaLinha("REPROVADA");
    expect(modelo.fora).toBe("REPROVADA");
    expect(modelo.nos.map((n) => n.situacao)).toEqual(["passado", "passado", "passado", "futuro", "futuro", "futuro"]);
  });

  it("cancelada fica fora da linha, sem nó atual; sem saber onde parou, nenhum nó é passado", () => {
    const modelo = modeloDaLinha("CANCELADA");
    expect(modelo.fora).toBe("CANCELADA");
    expect(modelo.nos.every((n) => n.situacao === "futuro")).toBe(true);
    expect(modeloDaLinha("CANCELADA", "EM_ORCAMENTO").nos.map((n) => n.situacao)).toEqual([
      "passado", "passado", "futuro", "futuro", "futuro", "futuro",
    ]);
  });

  it("sem estado (legenda do painel): fluxo todo em contorno, nada aceso", () => {
    const modelo = modeloDaLinha(null);
    expect(modelo.fora).toBeNull();
    expect(modelo.nos.every((n) => n.situacao === "futuro")).toBe(true);
  });

  it("os nós seguem a máquina de estados: cada nó leva ao seguinte por uma transição real", () => {
    for (let i = 0; i < NOS_DA_LINHA.length - 1; i++) {
      expect(destinosDe(NOS_DA_LINHA[i]!)).toContain(NOS_DA_LINHA[i + 1]);
    }
  });
});

describe("componente LinhaDeEstados", () => {
  it("marca o nó atual com aria-current=step e escreve a situação de cada nó em texto", () => {
    const html = renderToStaticMarkup(createElement(LinhaDeEstados, { estado: "APROVADA" }));
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html).toContain("Aprovada");
    expect(html).toContain("(etapa atual)");
    expect(html.match(/\(etapa concluída\)/g)).toHaveLength(3);
    expect(html.match(/\(etapa futura\)/g)).toHaveLength(2);
    expect(html).toContain("linha-estados__no--atual");
  });

  it("reprovada: rótulo fora da linha, nenhum nó atual", () => {
    const html = renderToStaticMarkup(createElement(LinhaDeEstados, { estado: "REPROVADA" }));
    expect(html).not.toContain("aria-current");
    expect(html).toContain("linha-estados__fora");
    expect(html).toContain("Reprovada");
    expect(html).toContain("selo--erro");
  });

  it("cancelada: rótulo fora da linha, nenhum nó atual", () => {
    const html = renderToStaticMarkup(createElement(LinhaDeEstados, { estado: "CANCELADA" }));
    expect(html).not.toContain("aria-current");
    expect(html).toContain("Cancelada");
    expect(html).toContain("linha-estados__fora");
  });

  it("estado dentro da linha não mostra o rótulo de fora", () => {
    expect(renderToStaticMarkup(createElement(LinhaDeEstados, { estado: "EM_EXECUCAO" }))).not.toContain("linha-estados__fora");
  });
});

describe("rótulo de contexto do cabeçalho", () => {
  it("junta perfil e vínculo sem repetir o prefixo", () => {
    expect(rotuloDeContexto("Gestor", { tipo: "unidade", nome: "Unidade Centro" })).toBe("Gestor · Unidade Centro");
    expect(rotuloDeContexto("Oficina", { tipo: "oficina", nome: "Centro Automotivo Pistão" })).toBe("Oficina · oficina Centro Automotivo Pistão");
    expect(rotuloDeContexto("Administrador", null)).toBe("Administrador · todas as unidades");
  });
});
