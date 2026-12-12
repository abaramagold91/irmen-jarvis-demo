# Torre de metas · proposta rev04

Prévia: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-torre-rev04/>
Versão anterior (rev03): <https://abaramagold91.github.io/irmen-jarvis-demo/metas-torre-rev03/>

Os dados são fictícios e não há servidor. O rascunho fica só no navegador.

## O que mudou na rev04
- **Duas visões na mesma tela**: o botão **Torre 3D | Árvore** no topo troca entre a maquete 3D e uma árvore 2D. As duas mexem nas mesmas metas.
- **Árvore 2D**: Empresa › Diretoria › Gerência › Filial › Vendedor numa tabela com R$ e unidades em cada linha. Dá para digitar a meta em qualquer nível. A barra mostra quanto já desceu para o nível de baixo. Cada linha com equipe tem **Distribuir**: dividir igual, dividir pela equipe, completar só o que falta, copiar 100% para uma unidade ou limpar. Enter desce para a linha de baixo na mesma coluna, como numa planilha.
- **Equipamentos por família e modelo**: em **Equipamentos** você marca a família inteira (por exemplo, Escavadeiras) ou só alguns modelos. Cada modelo marcado vira uma coluna, em unidades ou em R$. No painel da torre, a aba **Dividir equipamentos** virou uma grade com as unidades de baixo nas linhas e os modelos marcados nas colunas.
- **Menu de modelos do topo**: agora é uma lista em uma coluna, agrupada por família, sem nomes sobrepostos.
- **Torre sem riscos ao girar**: os montantes da fachada são desenhados com antisserrilhado e viram a média da cor de longe. O andaime e a grua passaram a ser peças de verdade, não imagens recortadas. A oclusão de ambiente (GTAO), que fazia contornos escuros tremendo, ficou desligada (`?ao` liga para comparar).
- **Destaque por cor**: ao abrir uma unidade, cada unidade logo abaixo dela ganha uma cor. A mesma cor aparece no vidro, no rótulo ao lado da torre e no ponto da linha do painel.
- **Nomes ao lado da torre**: com uma unidade aberta, os nomes da equipe de baixo ficam em colunas nas laterais, com uma linha até o trecho de cada um. A linha tracejada indica que o trecho está do outro lado da torre.
- **Maquete de arquiteto**: tabuleiro branco com borda de madeira, praça, calçadas, rua com faixas, gramado, árvores de copa lisa, pessoas e carros em escala. Árvores e postes que ficam na frente da torre encolhem para não tampar a vista.
- **Obra só quando falta meta**: a grua sobe e as máquinas SANY (escavadeira, pá carregadeira, caminhão basculante e rolo compactador) entram no canteiro quando ainda falta distribuir alguma meta ou quando uma unidade está aberta para ajuste. Com tudo distribuído e a torre fechada, as máquinas saem, a grua recolhe e o prédio fica limpo. O selo no canto superior direito diz em que estado a torre está.
- **Noite**: as salas acendem em trechos por andar, como escritórios, e as máquinas acendem faróis e giroflex.

## Dados de teste
- 1 diretoria (Diretoria Comercial), 1 gerência (Gerência Sudeste) e 3 filiais.
- Filial Indaiatuba: 8 vendedores. Filial São José dos Campos: 2 vendedores. Filial Duque de Caxias: 2 vendedores.
- Empresa com R$ 400 mi e 1.500 unidades. Indaiatuba está toda distribuída, São José dos Campos tem 1 dos 2 vendedores com meta e Duque de Caxias ainda não tem nenhum. Por isso a torre começa em obra.
- No **Laboratório** dá para trocar a estrutura: 1 gerência para as 3 filiais, 1 gerência por filial (cada gerência copia 100% para a sua filial) ou 2 diretorias. Também dá para pôr ou tirar vendedores em Indaiatuba e ver a fundação da torre se redividir.

## Como testar
- **Mouse**: clique num trecho para abrir, arraste para girar, use a roda para aproximar ou afastar. Esc ou o X remontam.
- **Teclado**: com o foco na torre, ↑ e ↓ trocam de nível, ← e → trocam de vizinho, Enter abre e Esc remonta.
- **Sem 3D**: `?plano` abre direto na árvore.
- **Qualidade máxima**: `?hq` mantém a resolução cheia e sombras em 4096, mesmo em máquina mais fraca.

## Técnica
- **Arquivos**: página estática com three.js r160 e complementos dele em `vendor/` (MIT), sem CDN.
- **Imagem**: antisserrilhado por multiamostragem (MSAA 4x), sombras suaves, reflexos de um céu gerado no navegador, brilho noturno (bloom) e tone mapping ACES.
- **Máquinas e grua**: modeladas no código com peças arredondadas, rodas, esteiras e cilindros hidráulicos que acompanham o braço. A marca SANY aparece como letreiro nas máquinas e no contrapeso da grua.
- **Desempenho**: se o computador não segurar a taxa de quadros, a resolução baixa um pouco e, se precisar, as sombras também. Na visão em árvore o 3D fica pausado.
