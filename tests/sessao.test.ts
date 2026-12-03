import { describe, expect, it, vi, afterEach } from "vitest";
import { assinar, segredoDaSessao, verificar } from "@/lib/sessao";

const SEGREDO = "segredo-de-teste-com-mais-de-32-caracteres";

describe("cookie assinado da sessão simulada", () => {
  it("aceita o token que ele mesmo assinou", () => {
    const token = assinar("usr-gestor-centro", SEGREDO);
    expect(verificar(token, SEGREDO)).toBe("usr-gestor-centro");
  });

  it("recusa cookie adulterado (troca de usuário mantendo a assinatura)", () => {
    const token = assinar("usr-motorista-centro", SEGREDO);
    const assinatura = token.split(".")[1];
    expect(verificar(`usr-admin.${assinatura}`, SEGREDO)).toBeNull();
  });

  it("recusa assinatura alterada, ausente ou de outro segredo", () => {
    const token = assinar("usr-admin", SEGREDO);
    const ultimo = token.at(-1) === "A" ? "B" : "A";
    expect(verificar(token.slice(0, -1) + ultimo, SEGREDO)).toBeNull();
    expect(verificar("usr-admin", SEGREDO)).toBeNull();
    expect(verificar("usr-admin.", SEGREDO)).toBeNull();
    expect(verificar(".abc", SEGREDO)).toBeNull();
    expect(verificar("", SEGREDO)).toBeNull();
    expect(verificar(undefined, SEGREDO)).toBeNull();
    expect(verificar(token, "outro-segredo-tambem-com-mais-de-32-chars")).toBeNull();
  });

  it("não assina identificador vazio ou com ponto", () => {
    expect(() => assinar("", SEGREDO)).toThrow();
    expect(() => assinar("a.b", SEGREDO)).toThrow();
  });
});

describe("segredo da sessão", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("exige SESSAO_SEGREDO com pelo menos 32 caracteres", () => {
    vi.stubEnv("SESSAO_SEGREDO", "curto");
    expect(() => segredoDaSessao()).toThrow(/SESSAO_SEGREDO/);
    vi.stubEnv("SESSAO_SEGREDO", SEGREDO);
    expect(segredoDaSessao()).toBe(SEGREDO);
  });
});
