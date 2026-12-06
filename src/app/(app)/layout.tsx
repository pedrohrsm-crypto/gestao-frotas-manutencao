import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirUsuario } from "@/lib/sessao";
import { ROTULO_PERFIL } from "@/lib/permissoes";
import { secoesVisiveis } from "@/lib/navegacao";
import { Navegacao } from "@/components/ui/Navegacao";
import { AlternadorTema } from "@/components/ui/AlternadorTema";
import { BotaoMenu, ProvedorMenu } from "@/components/ui/MenuContexto";
import { rotuloDeContexto } from "@/components/ui/contexto";
import { modoDemo } from "@/lib/demo";
import { sair } from "../entrar/acoes";

export default async function LayoutDoApp({ children }: { children: React.ReactNode }) {
  const usuario = await exigirUsuario();
  const itens = secoesVisiveis(usuario).map(({ href, rotulo }) => ({ href, rotulo }));
  const unidade = usuario.unidadeId
    ? await prisma.unidade.findUnique({ where: { id: usuario.unidadeId }, select: { nome: true } })
    : null;
  const oficina = usuario.oficinaId
    ? await prisma.oficina.findUnique({ where: { id: usuario.oficinaId }, select: { nome: true } })
    : null;
  const contexto = rotuloDeContexto(
    ROTULO_PERFIL[usuario.perfil],
    unidade ? { tipo: "unidade", nome: unidade.nome } : oficina ? { tipo: "oficina", nome: oficina.nome } : null,
  );

  return (
    <ProvedorMenu>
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
          <BotaoMenu />
          <Link href="/" className="marca">
            Frota+ Manutenção
          </Link>
          <span className="topo__espaco" />
          <span className="chip-contexto chip-contexto--topo">{contexto}</span>
          <AlternadorTema />
        </div>
      </header>
      <div className="casca__corpo">
        <Navegacao itens={itens}>
          <div className="navegacao__usuario">
            <span className="chip-contexto chip-contexto--lateral">{contexto}</span>
            <span className="topo__usuario-nome">{usuario.nome}</span>
            <Link href="/entrar" className="botao botao--secundario botao--pequeno">
              Trocar de perfil
            </Link>
            <form action={sair}>
              <button type="submit" className="botao botao--secundario botao--pequeno">
                Sair
              </button>
            </form>
          </div>
        </Navegacao>
        <main id="conteudo" className="conteudo">
          {children}
        </main>
      </div>
    </ProvedorMenu>
  );
}
