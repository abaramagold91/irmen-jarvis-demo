# Central de metas · proposta rev06

As três opções da rev05 (planilha, assistente e divisor) juntas numa tela só, sem repetir tarefa.

- Acesso: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-central-rev06/>
- Planilha direto: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-central-rev06/#planilha>
- Dados fictícios. Nada é gravado em servidor: o rascunho fica só no navegador (localStorage).

## O que veio de cada opção

| Peça | Origem | Onde está agora |
| --- | --- | --- |
| Etapas Empresa → Diretorias → Gerências → Filiais → Vendedores → Revisão | B · Assistente | A trilha do topo virou as etapas (clique em qualquer uma) |
| Barra de arrastar as divisórias, unidades e modelos seguindo o R$ | C · Divisor | Em cada cartão de divisão |
| Métodos Igual, Pela equipe, Manual, Copiar 100%, Completar, Em todas | B · Assistente | Cabeçalho de cada cartão e da etapa |
| Percentual digitado | B · Assistente | Coluna "Parte" de cada linha |
| Estrutura sempre à vista, com anéis de progresso | C · Divisor | Coluna da esquerda (busca incluída) |
| Equipamentos por família, com "Personalizar" | C · Divisor | Botão "Equipamentos por família" no cartão |
| Modelos de cada vendedor | C · Divisor | Seta da linha do vendedor; ao mudar um modelo, os outros dele e os colegas se ajustam para fechar a filial |
| Grade única, teclado de planilha, colar do Excel | A · Planilha | Botão "Planilha" no topo (mesmos dados) |
| Distribuir tudo de uma vez, mapa da cascata | B · Assistente | Etapa 1 e etapa 6 |

Novo na rev06: ações rápidas (Ctrl+K) para ir a qualquer unidade, dividir, copiar 100% ou distribuir tudo; Alt+← e Alt+→ trocam de etapa.

## Regras de distribuição

Iguais às da rev05: maior resto em R$ 1.000 e unidades inteiras, matriz unidade × modelo fechando linhas e colunas, e "Níveis abaixo acompanham" reescalando a divisão de baixo na mesma proporção.

## Arquivos

`index.html` (casca), `app.js` (etapas, troca Mesa/Planilha, ações rápidas, laboratório), `mesa.js` (a mesa de distribuição), `opt-a.js` (planilha), `core.js` (dados e regras), `styles.css`. Fontes em `../vendor/fonts/`.
