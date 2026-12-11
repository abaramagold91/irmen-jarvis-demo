# Pirâmide de metas · proposta rev02

Prévia: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-piramide-rev02/>
Versão anterior: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-piramide-rev01/>

Os dados são fictícios e não há servidor. O rascunho fica só no navegador. O menu **Laboratório** restaura o exemplo e simula estruturas diferentes vindas da base.

## O que mudou da rev01
- **Topo fixo da empresa**: o bico da pirâmide é sempre a meta da empresa (ex.: 1.500 máquinas e R$ 400 mi). Abaixo dele vêm uma ou mais diretorias, depois as gerências, as filiais e, na base, os vendedores. Com duas diretorias continua existindo um único topo.
- **Estrutura vinda da base**: a pirâmide é montada pela contagem real de diretorias, gerências, filiais e vendedores. Sete vendedores geram sete fatias, quinze geram quinze. No Laboratório dá para alternar entre 1 e 2 diretorias e para incluir ou retirar vendedores na Filial Curitiba, para ver a pirâmide se refazer.
- **Gelo com linhas escuras**: a pirâmide é de vidro gelo. De dia as arestas são pretas, à noite viram linhas ciano luminosas. O vermelho fica só no bico da empresa e no símbolo IR, que tem dois arcos tracejados girando, como no AVA.
- **Desmontar e isolar**: ao abrir um bloco, as peças que não fazem parte da cadeia daquela unidade saem para os lados e descem. Ficam só a empresa, a diretoria, a gerência, a filial e o vendedor daquele caminho, separados em degraus para cada um ficar visível. Ao fechar, as peças voltam em sequência e a pirâmide se remonta.
- **Rótulos em todos os blocos**: nome, valor e percentual em empresa, diretorias, gerências, filiais e vendedores. O seletor **Nomes / Só valores / Ocultar** tira os nomes ou deixa só os blocos.
- **Canteiro de obra**: uma escavadeira cava ao lado de um monte de terra, uma pá carregadeira vai e volta, um caminhão basculante dá a volta na obra e um guindaste gira a lança. Há cones, barreiras e postes. O que ficar entre a câmera e a pirâmide se recolhe no chão para não tampar a visão.
- **Dia e noite só nesta tela**: no Slate o sol nasce e o céu clareia. No Dark o sol se põe, a lua sobe, as estrelas aparecem, os postes acendem e as máquinas ligam faróis e giroflex.
- **Painel mais largo**, com mais espaço nas linhas e nos campos de valor.
- **Soma dos modelos sempre fecha**: ao dividir, cada unidade recebe o mix de modelos que fecha exatamente o seu total em unidades e em R$, sem sobra nem falta por arredondamento.

## Como testar
- **Mouse**: clique num bloco para abrir, arraste para girar, use a roda para aproximar ou afastar. Esc ou o X remontam.
- **Teclado**: com o foco na pirâmide, ↑ e ↓ trocam de nível, ← e → trocam de vizinho, Enter abre e Esc remonta.
- **Toque**: toque para abrir e arraste para girar.
- **Dia e noite**: troque Dark e Slate no cabeçalho e espere cerca de 3 segundos de transição.
- **Laboratório**: "1 diretoria" ou "2 diretorias", "+ vendedor" e "− vendedor" na Filial Curitiba simulam o que viria da base.
- **Sem 3D**: `?plano` mostra a pirâmide plana em blocos. Essa versão também entra sozinha quando o navegador não tem WebGL.

## Reutiliza contratos atuais (propostos em META-DEP-01, HIE-DEP-01, ACC-DEP-01)
- Níveis COMPANY, DIRECTORATE, MANAGEMENT, BRANCH e SELLER em `commercial_goals`.
- Medidas R$ total, unidades e unidades por modelo em `commercial_goal_measures`, com revisão em `commercial_goal_revisions`.
- A meta de cada nível é separada da soma dos subordinados (R13). A pirâmide só compara, nunca soma níveis diferentes.
- Quem edita cada degrau vem de `goal.manage` e do escopo (ACC-DEP-01).

## Exige integração com o Codex
1. **Contagem da estrutura**: um read model com diretorias, gerências, filiais e vendedores ativos no período, e o vínculo de cada um, para a pirâmide se montar sozinha. A empresa é sempre o topo, mesmo com mais de uma diretoria.
2. **R$ por modelo**: o contrato prevê só unidades por categoria e por modelo. É preciso incluir `AMOUNT_BY_MODEL` ou tirar a opção.
3. **Vínculo de distribuição**: cada meta filha aponta para a meta de cima (ex.: `allocated_from_goal_id`), para o servidor validar que a soma não passa e listar as pendências.
4. **Gravação em lote atômica** da cascata ou de um degrau, com motivo comum e resposta por item.
5. **Leitura agregada**: meta própria e soma dos filhos por nó e por medida, numa única chamada.
6. **Catálogo ao vivo**: o protótipo usa 8 modelos fixos. Na integração entram todos os modelos ativos do cadastro (hoje 24 escavadeiras e 9 rolos, por exemplo).
7. **Escopo da diretoria**: definir se a diretoria pode atribuir direto ao vendedor ou só às gerências.

## Marca nas máquinas
As máquinas são genéricas, nas cores IRMEN, sem logotipo de fabricante, para seguir a regra de white label do design system. Se a marca do fabricante for liberada, ela entra só no adesivo das máquinas.

## Técnica
Página estática com `index.html`, `styles.css` e `app.js` (módulo ES). O three.js r160 fica em `vendor/`, com licença MIT, e as fontes vêm de `../vendor/fonts`, sem CDN. As máquinas, o céu, o sol e a lua são desenhados no próprio código, sem imagens externas. A animação respeita "movimento reduzido". Em telas pequenas as sombras ficam desligadas para poupar bateria.
