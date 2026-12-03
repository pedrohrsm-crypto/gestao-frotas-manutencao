import { describe, expect, it } from "vitest";
import path from "node:path";
import { arquivoDoBanco } from "../scripts/db-setup";

describe("db:setup", () => {
  it("resolve o arquivo SQLite relativo à raiz", () => {
    expect(arquivoDoBanco("file:./prisma/dev.db", "/raiz")).toBe(path.resolve("/raiz/prisma/dev.db"));
  });

  it("recusa banco que não é arquivo local", () => {
    expect(() => arquivoDoBanco("postgresql://exemplo/banco", "/raiz")).toThrow(/file:/);
    expect(() => arquivoDoBanco("file:", "/raiz")).toThrow();
  });
});
