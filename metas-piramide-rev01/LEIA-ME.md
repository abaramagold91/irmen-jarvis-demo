# Pirâmide de metas · proposta rev01

Prévia: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-piramide-rev01/>

Os dados são fictícios e não há servidor. O rascunho fica só no navegador, e o menu **Exemplo** restaura o estado inicial.

## A ideia
A meta desce pela escada **Diretoria → Gerências → Filiais → Vendedores**, em valor, unidades e equipamentos por modelo. Cada degrau precisa somar exatamente a meta do degrau de cima.

- **Pirâmide 3D**: o topo, com o símbolo IR, é a diretoria. As camadas abaixo são as gerências, as filiais e, na base, os vendedores. A fatia de cada unidade é proporcional à equipe dela, por isso as colunas se alinham da base ao topo.
- **Preenchimento**: cada bloco se enche conforme a meta dele é distribuída para baixo. Azul significa em andamento, verde significa fechado e vermelho significa que passou da meta de cima. Na base, o bloco do vendedor acende quando ele tem meta.
- **Abrir e remontar**: ao clicar num bloco, a pirâmide se separa em camadas, o bloco se destaca, os filhos se afastam e o painel abre. Esc ou o X remontam a pirâmide. No topo, a câmera gira e olha de cima.
- **Escada lateral**: mostra a soma de cada nível contra a meta da diretoria. O número em destaque, "Chegou aos vendedores", diz quanto da meta já chegou à base. O clique num degrau abre a próxima unidade com pendência.
- **Painel**: tem três abas.
  - *Meta*: a diretoria edita a própria meta e o mix de modelos. Nos outros níveis a meta aparece só para leitura, com um atalho para ajustá-la no nível de cima.
  - *Dividir R$ e un.*: divide igual, pela equipe (número de vendedores) ou à mão. Quando a gerência tem uma só filial, o botão **Copiar 100% para a filial** copia valor, unidades e todos os modelos. Com várias filiais, há um ícone de cópia por filial.
  - *Dividir equipamentos*: tem um chip por modelo, com o estado de cada um. A opção "Seguir a divisão do R$" aplica a mesma proporção do valor a todos os modelos.
- **Medida exibida**: Valor, Unidades ou um modelo específico. A pirâmide, a escada e os rótulos mudam juntos.
- **Revisar e confirmar**: lista as pendências por unidade, com um atalho para abrir cada uma, e simula a confirmação. Há também Desfazer (Ctrl+Z).

## Como testar
- **Mouse**: clique num bloco, arraste para girar e use a roda para aproximar ou afastar.
- **Teclado**: com o foco na pirâmide, ↑ vai para o nível de cima, ↓ para o nível de baixo, ← e → para os vizinhos, Enter abre e Esc remonta.
- **Toque**: toque para abrir e arraste para girar.
- **Sem 3D**: abra `?plano` para ver a pirâmide plana em blocos. Essa versão também entra sozinha quando o navegador não tem WebGL.
- **Temas e celular**: Dark e Slate no cabeçalho. No celular, a escada vira uma faixa horizontal e o painel fica abaixo da pirâmide.

## Reutiliza contratos atuais (propostos em META-DEP-01, HIE-DEP-01, ACC-DEP-01)
- Hierarquia diretoria › gerência › filial › vendedor, com vínculos vigentes (HIE-DEP-01).
- Uma meta por unidade e por vendedor (`commercial_goals`), com R$ total, unidades e unidades por modelo (`commercial_goal_measures`). Motivo e revisão ficam em `commercial_goal_revisions`.
- A meta de cada nível é separada da soma dos subordinados (R13): a pirâmide só mostra a comparação, nunca soma níveis diferentes.
- Quem edita qual degrau vem de `goal.manage` e do escopo (ACC-DEP-01).

## Exige integração com o Codex
1. **R$ por modelo**: o contrato só prevê unidades por categoria e por modelo. É preciso acrescentar `AMOUNT_BY_MODEL` ou tirar a opção.
2. **Vínculo de distribuição**: cada meta filha precisa apontar para a meta de cima (por exemplo, `allocated_from_goal_id`), para o servidor validar que a soma não passa e listar as pendências.
3. **Gravação em lote atômica** da cascata inteira, ou de um degrau, com um motivo comum e resposta por item.
4. **Leitura agregada**: meta própria e soma dos filhos por nó e por medida num único read model, para desenhar a pirâmide sem uma chamada por bloco.
5. **Catálogo ao vivo**: o mix usa uma lista fixa de 8 modelos. Na integração, entram todos os modelos ativos do cadastro.
6. **Escopo da diretoria**: definir se a diretoria pode atribuir direto ao vendedor ou só às gerências.

## Técnica
Página estática com `index.html`, `styles.css` e `app.js` (módulo ES). O three.js r160 fica em `vendor/`, com licença MIT, e as fontes vêm de `../vendor/fonts`, sem CDN. A animação respeita "movimento reduzido".
