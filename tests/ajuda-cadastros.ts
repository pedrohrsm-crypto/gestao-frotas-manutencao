import { criarCliente } from "@/lib/db";
import type { UsuarioSessao } from "@/lib/sessao";
import { URL_BANCO_TESTE } from "./setup-global";

export const prisma = criarCliente(URL_BANCO_TESTE);

function usuario(id: string, perfil: UsuarioSessao["perfil"], unidadeId: string | null, oficinaId: string | null = null): UsuarioSessao {
  return { id, nome: `Teste ${id}`, email: `${id}@frota.demo`, perfil, unidadeId, oficinaId };
}

export const USUARIOS = {
  admin: usuario("cad-admin", "ADMIN", null),
  gestorA: usuario("cad-gestor-a", "GESTOR", "cad-uni-a"),
  gestorB: usuario("cad-gestor-b", "GESTOR", "cad-uni-b"),
  motoristaA: usuario("cad-motorista-a", "MOTORISTA", "cad-uni-a"),
  oficina: usuario("cad-oficina", "OFICINA", null, "cad-ofi-1"),
};

/** Recria do zero os dados de apoio dos testes de cadastros (ids com prefixo `cad-`). */
export async function prepararBase(): Promise<void> {
  await prisma.auditoria.deleteMany();
  await prisma.manutencao.deleteMany({ where: { id: { startsWith: "cad-" } } });
  await prisma.veiculo.deleteMany();
  await prisma.usuario.deleteMany({ where: { id: { startsWith: "cad-" } } });
  await prisma.unidade.deleteMany({ where: { id: { startsWith: "cad-" } } });
  await prisma.oficina.deleteMany();
  await prisma.peca.deleteMany();
  await prisma.servico.deleteMany();
  await prisma.unidade.createMany({
    data: [
      { id: "cad-uni-a", nome: "Cad Unidade A", cidade: "Cidade A" },
      { id: "cad-uni-b", nome: "Cad Unidade B", cidade: "Cidade B" },
    ],
  });
  await prisma.oficina.create({
    data: { id: "cad-ofi-1", nome: "Cad Oficina Um", cnpj: "00.000.901/0001-01", cidade: "Cidade A", telefone: "(00) 4000-0901" },
  });
  await prisma.usuario.createMany({
    data: Object.values(USUARIOS).map((u) => ({
      id: u.id,
      nome: u.nome,
      email: u.email,
      perfil: u.perfil,
      unidadeId: u.unidadeId,
      oficinaId: u.oficinaId,
    })),
  });
}

export const VEICULO_VALIDO = {
  placa: "CAD1A23",
  modelo: "Modelo Teste",
  marca: "Marca Teste",
  ano: "2022",
  tipo: "CARRO",
  quilometragem: "1.500",
  unidadeId: "cad-uni-a",
};
