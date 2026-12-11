# Torre de metas · proposta rev03 (teste visual)

Prévia: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-torre-rev03/>
Versão da pirâmide: <https://abaramagold91.github.io/irmen-jarvis-demo/metas-piramide-rev02/>

Os dados são fictícios e não há servidor. O rascunho fica só no navegador. O painel, a escada e o Laboratório são os mesmos da pirâmide rev02. O que muda é o desenho 3D.

## A ideia
A meta vira uma torre que fica pronta conforme é distribuída.

- **Fundação**: os vendedores. Cada vendedor tem o mesmo trecho de fachada nos andares térreos.
- **Andares**: acima da fundação vêm as filiais, depois as gerências e as diretorias. Cada faixa tem um recuo, e cada unidade ocupa o trecho de fachada que fica acima da sua equipe.
- **Coroa**: a empresa, com o letreiro IRMEN nas quatro faces.
- **Obra e acabamento**: o vidro sobe andar por andar conforme a meta daquela unidade é distribuída para baixo. O que ainda falta fica em obra, com andaime. Uma unidade com 100% distribuído fica toda em vidro. Se passar da meta de cima, a fachada acende em vermelho.
- **Recortes**: ao abrir uma unidade, o trecho dela desliza para fora e mostra o andar por dentro, com núcleo, lajes, pilares, mesas e luminárias. Os vizinhos viram contorno holográfico. Os andares de cima se desmontam, e só a cadeia daquela unidade (filial, gerência, diretoria e empresa) continua no alto. Ao fechar, a torre se monta de novo de baixo para cima.
- **Dia e noite**: no Slate o sol nasce e o vidro reflete o céu. No Dark sai a lua, as janelas acendem, o letreiro brilha e os frisos de LED dos terraços acendem.
- **Entorno simples**: só a praça, algumas árvores, postes e a grua. Não há prédios vizinhos.

## Como testar
- **Mouse**: clique num trecho para abrir, arraste para girar, use a roda para aproximar ou afastar. Esc ou o X remontam.
- **Teclado**: com o foco na torre, ↑ e ↓ trocam de nível, ← e → trocam de vizinho, Enter abre e Esc remonta.
- **Sem 3D**: `?plano` mostra a versão plana em blocos.

## Técnica
- **Arquivos**: página estática com three.js r160 e os complementos de pós-processamento dele, todos em `vendor/` (MIT), sem CDN.
- **Iluminação**: sombras suaves, oclusão de ambiente (GTAO), brilho noturno (bloom) e tone mapping ACES.
- **Reflexos**: o vidro reflete um mapa de ambiente gerado no próprio navegador. É um céu com silhuetas de cidade que aparecem só no reflexo.
- **Fachada**: montantes, faixas de laje e janelas acesas são desenhados por shader, sem imagens.
- **Desempenho**: se o computador não segurar a taxa de quadros, a oclusão de ambiente desliga sozinha. No celular ela já começa desligada, junto com as sombras.
