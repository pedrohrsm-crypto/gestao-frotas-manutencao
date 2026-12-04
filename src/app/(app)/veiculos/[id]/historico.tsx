import Link from "next/link";
import { prisma } from "@/lib/db";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { data, moeda, quilometragem } from "@/lib/formato";
import { historicoDoVeiculo } from "@/lib/relatorios/historico";
import { SeloEstado } from "@/components/ui/SeloEstado";
import estilos from "./historico.module.css";

/** Linha do tempo das manutenções do veículo que o perfil pode ver, da mais recente para a mais antiga. */
export async function HistoricoDeManutencoes({ veiculoId, usuario }: { veiculoId: string; usuario: UsuarioComPerfil }) {
  const { linhas, totalGastoCentavos } = await historicoDoVeiculo(prisma, usuario, veiculoId);

  return (
    <section className="cartao" aria-labelledby="historico-titulo">
      <h2 id="historico-titulo">Histórico de manutenções</h2>
      <div className={estilos.resumo}>
        <span className="texto-suave">
          {linhas.length} {linhas.length === 1 ? "manutenção" : "manutenções"}
        </span>
        <span className={estilos.total} data-testid="total-gasto">
          Total gasto: {totalGastoCentavos === null ? "—" : moeda(totalGastoCentavos)}
        </span>
      </div>
      {linhas.length === 0 ? (
        <p className="texto-suave">Nenhuma manutenção registrada para este veículo.</p>
      ) : (
        <ol className={estilos.linha}>
          {linhas.map((m) => (
            <li key={m.id} className={estilos.item}>
              <div className={estilos.itemTopo}>
                <SeloEstado tipo="manutencao" estado={m.estado} />
                <Link href={`/manutencoes/${m.id}`}>Ver manutenção</Link>
              </div>
              <p className={estilos.descricao}>{m.descricao}</p>
              <dl className={estilos.meta}>
                <div>
                  <dt className="texto-suave">Aberta em </dt>
                  <dd>{data(m.criadaEm)}</dd>
                </div>
                {m.concluidaEm ? (
                  <div>
                    <dt className="texto-suave">Concluída em </dt>
                    <dd>{data(m.concluidaEm)}</dd>
                  </div>
                ) : null}
                <div>
                  <dt className="texto-suave">Oficina </dt>
                  <dd>{m.oficina ?? "—"}</dd>
                </div>
                <div>
                  <dt className="texto-suave">Quilometragem </dt>
                  <dd>{quilometragem(m.quilometragem)}</dd>
                </div>
                <div>
                  <dt className="texto-suave">Total aprovado </dt>
                  <dd>
                    {m.totalAprovadoCentavos === null ? "—" : moeda(m.totalAprovadoCentavos)}
                  </dd>
                </div>
              </dl>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
