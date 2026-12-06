import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { acessoALeitura } from "@/lib/acesso";
import { dataHora } from "@/lib/formato";
import { ROTULO_PERFIL } from "@/lib/permissoes";
import { SemPermissao } from "@/components/ui/EmConstrucao";
import { detalharAuditoria, jsonLegivel } from "@/lib/relatorios/auditoria";
import { ROTULO_ACAO } from "../rotulos";
import estilos from "../auditoria.module.css";

export const metadata: Metadata = { title: "Registro de auditoria" };

export default async function Pagina({ params }: { params: Promise<{ id: string }> }) {
  const { usuario, permitido } = await acessoALeitura("auditoria");
  if (!permitido) return <SemPermissao />;
  const { id } = await params;
  const registro = await detalharAuditoria(prisma, usuario, id);
  if (!registro) notFound();

  const antes = jsonLegivel(registro.antes);
  const depois = jsonLegivel(registro.depois);

  return (
    <section className="pilha">
      <h1>Registro de auditoria</h1>
      <div className="cartao">
        <dl className="pilha">
          <div>
            <dt className="texto-suave">Quando</dt>
            <dd>{dataHora(registro.criadoEm)}</dd>
          </div>
          <div>
            <dt className="texto-suave">Usuário</dt>
            <dd>
              {registro.usuario.nome} ({ROTULO_PERFIL[registro.usuario.perfil]})
            </dd>
          </div>
          <div>
            <dt className="texto-suave">Ação</dt>
            <dd>{ROTULO_ACAO[registro.acao]}</dd>
          </div>
          <div>
            <dt className="texto-suave">Entidade</dt>
            <dd>
              {registro.entidade} · {registro.entidadeId}
            </dd>
          </div>
        </dl>
      </div>
      <div className={estilos.comparacao}>
        <section className="cartao" aria-labelledby="antes-titulo">
          <h2 id="antes-titulo">Antes</h2>
          <p className={`mono ${estilos.rotuloAntes}`}>Valor anterior (riscado)</p>
          {antes === null ? <p className="texto-suave">Sem valor anterior (registro novo).</p> : <pre className={`${estilos.json} ${estilos.antes}`}>{antes}</pre>}
        </section>
        <section className="cartao" aria-labelledby="depois-titulo">
          <h2 id="depois-titulo">Depois</h2>
          <p className={`mono ${estilos.rotuloDepois}`}>Valor novo</p>
          {depois === null ? <p className="texto-suave">Sem valor posterior.</p> : <pre className={`${estilos.json} ${estilos.depois}`}>{depois}</pre>}
        </section>
      </div>
      <div className="filtros__acoes">
        <Link href="/auditoria" className="botao botao--secundario">
          Voltar à auditoria
        </Link>
      </div>
    </section>
  );
}
