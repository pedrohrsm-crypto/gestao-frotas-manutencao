export function EmConstrucao({ titulo, descricao }: { titulo: string; descricao: string }) {
  return (
    <section className="pilha">
      <h1>{titulo}</h1>
      <p className="aviso" role="status">
        Em construção. {descricao}
      </p>
    </section>
  );
}

export function SemPermissao() {
  return (
    <section className="pilha">
      <h1>Acesso não permitido</h1>
      <p className="aviso aviso--erro" role="alert">
        Seu perfil não tem acesso a esta área. Troque de perfil ou volte ao painel.
      </p>
    </section>
  );
}
