import type { EstadoManutencao } from "@/generated/prisma/enums";
import { ESTADOS_MANUTENCAO, SeloEstado } from "./SeloEstado";
import { modeloDaLinha, type EstadoDaLinha, type SituacaoDoNo } from "./linha-de-estados";

const TEXTO_SITUACAO: Record<SituacaoDoNo, string> = { passado: "etapa concluída", atual: "etapa atual", futuro: "etapa futura" };

/**
 * Linha de estados da manutenção (componente-assinatura): horizontal no desktop, vertical no celular.
 * Passados em petróleo cheio, o atual aceso em amarelo, os futuros em contorno. Reprovada e cancelada
 * ficam fora da linha, com rótulo. A situação de cada nó também vai em texto para leitores de tela.
 */
export function LinhaDeEstados({
  estado,
  canceladaApos,
  rotulo = "Linha de estados da manutenção",
}: {
  estado: EstadoManutencao | null;
  canceladaApos?: EstadoDaLinha;
  rotulo?: string;
}) {
  const { nos, fora } = modeloDaLinha(estado, canceladaApos);
  return (
    <div>
      <ol className="linha-estados" aria-label={rotulo}>
        {nos.map((no) => (
          <li
            key={no.estado}
            className={`linha-estados__no linha-estados__no--${no.situacao}`}
            aria-current={no.situacao === "atual" ? "step" : undefined}
          >
            <span>{ESTADOS_MANUTENCAO[no.estado].rotulo}</span>
            <span className="visualmente-oculto"> ({TEXTO_SITUACAO[no.situacao]})</span>
          </li>
        ))}
      </ol>
      {fora ? (
        <p className="linha-estados__fora">
          <SeloEstado tipo="manutencao" estado={fora} /> <span className="texto-suave">Fora da linha: o fluxo não segue além deste estado.</span>
        </p>
      ) : null}
    </div>
  );
}
