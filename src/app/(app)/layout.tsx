import Link from "next/link";
import { exigirUsuario } from "@/lib/sessao";
import { ROTULO_PERFIL } from "@/lib/permissoes";
import { secoesVisiveis } from "@/lib/navegacao";
import { Navegacao } from "@/components/ui/Navegacao";
import { modoDemo } from "@/lib/demo";
import { sair } from "../entrar/acoes";

export default async function LayoutDoApp({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const itens = secoesVisiveis(usuario).map(({ href, rotulo }) => ({ href, rotulo }));

  return (
    <>
      <a href="#conteudo" className="pular-para-conteudo">
        Pular para o conteúdo
      </a>
      {modoDemo() ? (
        <div className="faixa-demo" role="status">
          Demonstração — somente leitura. Dados fictícios; nada é gravado.
        </div>
      ) : null}
      <header className="topo">
        <div className="topo__barra">
          <Link href="/" className="marca">
            Frota+ Manutenção
          </Link>
          <div className="topo__usuario">
            <span>
              <span className="topo__usuario-nome">{usuario.nome}</span>{" "}
              <span className="texto-suave">· {ROTULO_PERFIL[usuario.perfil]}</span>
            </span>
            <Link href="/entrar" className="botao botao--secundario botao--pequeno">
              Trocar de perfil
            </Link>
            <form action={sair}>
              <button type="submit" className="botao botao--secundario botao--pequeno">
                Sair
              </button>
            </form>
          </div>
        </div>
        <Navegacao itens={itens} />
      </header>
      <main id="conteudo" className="conteudo">
        {children}
      </main>
    </>
  );
}
