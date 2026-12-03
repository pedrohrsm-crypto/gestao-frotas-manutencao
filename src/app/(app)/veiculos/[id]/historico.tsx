/**
 * Espaço do histórico de manutenções do veículo.
 * A frente de histórico e relatórios (F4) preenche este componente; aqui fica só o marcador.
 */
export function HistoricoDeManutencoes({ veiculoId }: { veiculoId: string }) {
  return (
    <section className="cartao" aria-labelledby="historico-titulo" data-veiculo-id={veiculoId}>
      <h2 id="historico-titulo">Histórico de manutenções</h2>
      <p className="texto-suave">O histórico de manutenções deste veículo aparecerá aqui.</p>
    </section>
  );
}
