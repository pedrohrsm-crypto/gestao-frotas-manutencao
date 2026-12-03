import Link from "next/link";

export default function ManutencaoNaoEncontrada() {
  return (
    <section className="pilha">
      <h1>Manutenção não encontrada</h1>
      <p className="aviso aviso--erro" role="alert">
        Essa manutenção não existe ou seu perfil não tem acesso a ela.
      </p>
      <div>
        <Link href="/manutencoes" className="botao botao--secundario">
          Voltar às manutenções
        </Link>
      </div>
    </section>
  );
}
