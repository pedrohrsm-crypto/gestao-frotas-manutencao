# Demonstração somente leitura (Vercel gratuita)

Modo ligado por `DEMO_SOMENTE_LEITURA=1`. Desligado (padrão), nada muda no app.

## Como funciona
- **Guarda de escrita:** `src/lib/demo.ts` (`modoDemo()` e `exigirEscrita()`), conferida no servidor no início de cada função de domínio que grava (cadastros e fluxo de manutenção). Devolve o erro tipado de sempre (`codigo: "SOMENTE_LEITURA"`) com a mensagem "Esta é uma demonstração somente leitura." Como rede de segurança, `registrarAuditoria` também recusa no modo demo, derrubando a transação.
- **O que continua funcionando:** o seletor "entrar como" (cookie assinado não é escrita de domínio), todas as telas de leitura e a exportação de CSV.
- **Banco:** `npm run build:demo` recria o seed em `prisma/demo.db` (migrations + seed, sem o modo demo ligado) e roda `next build`. `outputFileTracingIncludes` leva o arquivo ao bundle das funções. Na subida, `src/lib/db.ts` copia o arquivo para o diretório temporário do sistema (`/tmp/frota-demo.db`) e abre de lá, porque o sistema de arquivos da Vercel é só leitura. Cada instância volta ao seed.
- **Faixa** "Demonstração — somente leitura" no topo do app (`src/app/(app)/layout.tsx`).

## Simular o build da Vercel localmente
```bash
export PATH=/opt/node22-stock/bin:$PATH   # Node 22
npm ci
npm run build:demo
SESSAO_SEGREDO="<segredo com 32+ caracteres>" DEMO_SOMENTE_LEITURA=1 npm start
```

## Publicar na Vercel (feito pelo PM, depois do merge)
1. Criar projeto na Vercel a partir do repositório (framework Next.js, diretório raiz `./`).
2. **Build Command:** `npm run build:demo`. **Install Command:** `npm ci` (padrão). **Node:** 22.x.
3. **Variáveis de ambiente (Production):**
   - `DEMO_SOMENTE_LEITURA` = `1`
   - `SESSAO_SEGREDO` = valor gerado só para a demo (32+ caracteres; só no painel, nunca no git)
4. Fazer o deploy e abrir `/entrar`: escolher um perfil, navegar e tentar criar algo (deve aparecer a recusa).
5. Colar a URL no README, no marcador `<!-- link-demo -->`.

## Risco conhecido
O adaptador SQLite usa `better-sqlite3` (módulo nativo). O trace do build inclui o `.node` e o `prisma/demo.db` (conferido localmente), mas só o primeiro deploy confirma o runtime Node da Vercel. Se falhar ali, avisar o PM antes de trocar a dependência.
