# Telas de metas · proposta rev05

Três jeitos de preencher as metas comerciais de 2027, com os mesmos dados. O que é preenchido numa opção aparece nas outras.

- Acesso: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-telas-rev05/>
- Direto em cada opção: [A · Planilha](https://abaramagold91.github.io/irmen-jarvis-demo/metas-telas-rev05/#a) · [B · Assistente](https://abaramagold91.github.io/irmen-jarvis-demo/metas-telas-rev05/#b) · [C · Divisor](https://abaramagold91.github.io/irmen-jarvis-demo/metas-telas-rev05/#c)
- Dados fictícios. Nada é gravado em servidor: o rascunho fica só no navegador (localStorage).

## Cenário de teste

Empresa → Diretoria Comercial → Gerência Sudeste → 3 filiais: Indaiatuba (8 vendedores), São José dos Campos (2) e Duque de Caxias (2). O Laboratório troca para 1 gerência por filial, 2 diretorias ou mais/menos vendedores (na integração, isso vem da base). Catálogo fictício com 11 modelos em 6 famílias; na integração vem do cadastro ativo de equipamentos.

## As três opções

| Opção | Ideia | Destaques |
| --- | --- | --- |
| A · Planilha em cascata | Toda a estrutura numa grade | Enter desce, setas navegam, colar bloco do Excel, famílias abrem em modelos, "Distribuir" por linha, completar ou refazer tudo |
| B · Assistente por etapas | Um nível por vez, do topo à base | Meta da empresa com mix de famílias, métodos Igual / Pela equipe / Percentual (com trava) / Manual, copiar 100% para uma só, "Distribuir tudo de uma vez", mapa da cascata na revisão |
| C · Divisor visual | Uma unidade por vez | Arrastar as divisórias da barra (ou setas do teclado), unidades e modelos seguem o R$, família personalizada, cartões que abrem o nível de baixo |

Comum às três: trilha da cascata no topo (soma de cada nível contra a empresa), "Níveis abaixo acompanham" (ao mudar uma meta, a divisão de baixo é reescalada na mesma proporção, fechando valor, unidades e cada modelo), desfazer (Ctrl+Z), revisão com pendências, temas Dark e Slate, atalhos 1, 2, 3.

## Regras de distribuição

- Arredondamento pelo maior resto, em R$ 1.000 e unidades inteiras; a soma dos filhos fecha exatamente a meta do pai.
- Modelos: matriz (unidade × modelo) arredondada para fechar o total de cada unidade e o de cada modelo.
- Reescala para baixo parte do mix anterior (ajuste proporcional iterativo) e fecha linhas e colunas.

## Arquivos

`index.html` (casca), `app.js` (troca de opção, trilha, laboratório, revisão), `core.js` (dados e regras), `opt-a.js`, `opt-b.js`, `opt-c.js`, `styles.css`. Fontes em `../vendor/fonts/`.
