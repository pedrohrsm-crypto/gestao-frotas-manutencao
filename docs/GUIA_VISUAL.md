# Guia visual — gestao-frotas-manutencao

> Recebido pelo PM em 2026-12-06 (Estúdio dos MVPs, a pedido do Maestro). Origem: direção criativa do carrossel do projeto (05-12-2026), adaptada para a interface web, com par de tema escuro. Contrastes pela fórmula WCAG 2.x; todo par de texto listado passa de 4,5:1.

## Conceito
"Ficha de oficina rastreável". Cada manutenção é uma ordem de serviço (OS). A interface parece uma prancheta de oficina organizada: fundo concreto, fichas brancas, tipografia condensada, IDs e estados em monoespaçada caixa-alta, e uma linha de estados que mostra onde a OS está (o nó atual aceso). Utilitário e sóbrio, sem enfeite.

## Paleta (papel de cada cor)
### Tema claro (padrão)
- fundo da página: concreto `#ECEAE4`
- superfície (cartão, tabela, modal): branco `#FFFFFF`
- texto principal: grafite `#1F2328` (13,13:1 no concreto; 15,80:1 no branco)
- texto de apoio: grafite-suave `#4A5058` (6,77:1; 8,14:1)
- marca / ação primária / link: petróleo `#0B4F5C` (7,63:1; 9,18:1). Botão petróleo com texto branco (9,18:1)
- cabeçalho e áreas escuras de destaque: petróleo-escuro `#0A3A44` com texto concreto `#ECEAE4` (10,26:1)
- sinal / atenção: amarelo-sinal `#F2B705` SÓ como preenchimento (chip, marcador, nó aceso), sempre com texto grafite (8,69:1). Nunca texto amarelo no claro
- sucesso (aprovada, concluída): verde `#2E6B3A` (5,32:1; 6,40:1)
- erro / reprovada / cancelada: ferrugem `#A8401E` (5,11:1; 6,15:1)
- atenção como texto, se precisar: `#8A6A00` no branco (5,07:1)
- bordas: `#D4D1C8` (decorativo); contorno de input `#8E948C` (3,1:1 contra o branco do campo)

### Tema escuro (par)
- fundo: `#141A1E`; superfície: `#1D252A`
- texto principal: concreto `#ECEAE4` (14,59:1 / 12,93:1)
- texto de apoio: `#A9B1B8` (8,08:1 / 7,16:1)
- marca / link: petróleo-claro `#5FB3C4` (7,30:1 / 6,47:1). Botão `#5FB3C4` com texto `#141A1E` (7,30:1)
- amarelo `#F2B705` pode ser texto aqui (9,66:1 / 8,55:1) e continua preenchimento com texto grafite
- sucesso: `#7CC48A` (8,46:1 / 7,49:1); erro: `#E58A66` (6,82:1 / 6,04:1)
- bordas: `#2C363C`; contorno de input `#6B757C` (3,3:1 na superfície)

## Fontes
- Títulos e números grandes: Barlow Condensed 600 (700 no número-herói dos relatórios)
- Corpo e interface: Barlow 400, 500 e 600
- IDs, placas, estados e códigos: IBM Plex Mono 500, caixa-alta, espaçamento de letra 0,04em
- Servidas localmente (pacote npm com os arquivos, ou `next/font`), sem CDN em tempo de execução.

## Escala tipográfica (base 16 px; rem)
- display (número de painel/relatório): 3,5rem / 1,0 Barlow Condensed 700
- h1: 2,5rem / 1,1 Barlow Condensed 600; h2: 2rem / 1,15; h3: 1,5rem / 1,2
- corpo: 1rem / 1,5 Barlow 400; forte 600
- pequeno (legenda, ajuda): 0,875rem / 1,45 Barlow 400 (mínimo)
- rótulo mono (estado, ID "OS-0031", placa): 0,8125rem / 1,2 IBM Plex Mono 500 caixa-alta
- Respeitar zoom de 200% e fonte do sistema a 140% sem quebrar layout.

## Espaçamento e grade
- Base 4 px; escala 4, 8, 12, 16, 24, 32, 48, 72
- Página: margem 16 px em 360, 24 no tablet, 72 no desktop; conteúdo até 1200 px
- 6 colunas no desktop, calha 24; 1 coluna em 360
- Densidade: tabelas compactas (linha de 44 px), 16 px entre campos de formulário

## Raios e sombras
- Raio 4 px (chips, inputs, botões); cartão 8 px; modal 12 px. É ficha, não balão
- Sombra discreta no cartão: `0 1px 2px rgba(31,35,40,.08), 0 2px 8px rgba(31,35,40,.06)`. No escuro, sem sombra; borda `#2C363C`
- Chamadas numeradas: círculo amarelo `#F2B705` de 24 px com número grafite em mono

## Componentes
- **Cabeçalho:** faixa petróleo-escuro `#0A3A44`, 64 px, nome do sistema em Barlow Condensed 600 concreto; à direita, unidade e perfil em chip mono ("GESTOR · UNIDADE CENTRO"). No escuro: `#0E1417` com borda inferior `#2C363C`
- **Navegação:** barra lateral no desktop (Barlow 500 1rem, ícone 20 px, ativo com barra de 4 px petróleo à esquerda e fundo `#DCE7E9`; escuro `#1F3036`); no celular, menu inferior ou gaveta, alvo mínimo de 44 px
- **Linha de estados (componente-assinatura):** nós em linha solicitada → em orçamento → aguardando aprovação → aprovada → em execução → concluída (reprovada/cancelada fora da linha); passados em petróleo cheio, atual em amarelo com contorno grafite, futuros em contorno; rótulos em mono. No celular, vertical
- **Chips de estado** (mono caixa-alta, raio 4, padding 4×8): solicitada/em orçamento: contorno grafite; aguardando aprovação: fundo amarelo + texto grafite; aprovada/concluída: fundo verde + texto branco; em execução: fundo petróleo + texto branco; reprovada/cancelada: fundo ferrugem + texto branco. Sempre com a palavra
- **Botões:** primário petróleo/branco; secundário contorno petróleo 1,5 px; destrutivo ferrugem; altura 40 px (44 no celular), Barlow 600, sem caixa-alta. Foco: anel 2 px `#F2B705` com afastamento 2 px
- **Cartões** (ficha da OS, veículo): branco, raio 8, cabeçalho com ID em mono + chip de estado
- **Tabelas** (veículos, orçamentos, auditoria): cabeçalho mono caixa-alta 0,8125rem cor de apoio, zebra leve (`#F6F5F1`; escuro `#182024`), números à direita com algarismos tabulares. Comparação de orçamentos: coluna escolhida com borda petróleo 2 px e selo "ESCOLHIDO". Auditoria: "antes" riscado em ferrugem e "depois" em verde, sempre com rótulo textual
- **Formulários:** rótulo acima (Barlow 500), input branco com borda `#8E948C`, foco petróleo 2 px, erro em ferrugem com ícone e texto abaixo
- **Estados vazio/carregando/erro:** ilustração mínima de linha, frase curta e uma ação

## Ilustração e ícones
- Ícones de linha 1,75–2 px, cantos retos (Lucide ou Tabler), 20/24 px, na cor do texto
- Ilustração: diagramas técnicos simples (ficha, chave, veículo em silhueta de linha), monocromáticos em petróleo com um toque amarelo. Sem fotos, sem pessoas, sem 3D

## Evitar
- Amarelo como cor de texto no tema claro
- Cor sem rótulo para estado
- Qualquer sugestão visual de pular etapa (o fluxo não tem atalho)
- Visual "SaaS genérico" roxo/gradiente; fotos de banco de imagem; logos de terceiros
- Nomes de clientes reais; números que não estejam no README


---
_Generated by [Claude Code](https://claude.ai/code)_
