import { execFileSync } from "node:child_process";
import { criarCliente } from "@/lib/db";
import type { UsuarioComPerfil } from "@/lib/permissoes";
import { URL_BANCO_TESTE } from "../setup-global";

/** Recria o banco de teste com o seed de demonstração de verdade (o mesmo do `npm run db:seed`). */
export function semearBancoDeTeste(): void {
  execFileSync("npx", ["tsx", "prisma/seed.ts"], {
    stdio: "ignore",
    env: { ...process.env, DATABASE_URL: URL_BANCO_TESTE },
  });
}

export function clienteDeTeste() {
  return criarCliente(URL_BANCO_TESTE);
}

export type BancoDeTeste = ReturnType<typeof clienteDeTeste>;

/** Usuário do seed pelo id (ex.: "usr-gestor-centro"), no formato que `pode()` espera. */
export async function usuarioDoSeed(db: BancoDeTeste, id: string): Promise<UsuarioComPerfil> {
  const u = await db.usuario.findUniqueOrThrow({
    where: { id },
    select: { id: true, perfil: true, unidadeId: true, oficinaId: true },
  });
  return u;
}

/** Esvazia o banco de teste (ordem das chaves estrangeiras) para não atrapalhar os testes de outros arquivos. */
export async function limparBancoDeTeste(db: BancoDeTeste): Promise<void> {
  await db.auditoria.deleteMany();
  await db.eventoManutencao.deleteMany();
  await db.manutencao.updateMany({ data: { orcamentoAprovadoId: null } });
  await db.itemOrcamento.deleteMany();
  await db.orcamento.deleteMany();
  await db.manutencao.deleteMany();
  await db.veiculo.deleteMany();
  await db.usuario.deleteMany();
  await db.oficina.deleteMany();
  await db.peca.deleteMany();
  await db.servico.deleteMany();
  await db.unidade.deleteMany();
}
