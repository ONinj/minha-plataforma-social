# Editor de vídeo (estilo CapCut)

Fica na aba **Editor de vídeo**. Tudo roda no navegador: montar e exportar o vídeo **não gasta créditos**. Só gastam créditos as **legendas automáticas** e o **"Editar com o Claude"**, e são poucos.

## Começar
- **Novo projeto:** escolha o formato: 9:16 (Reels/Story), 4:5 (Feed), 1:1 ou 16:9.
- **✨ Começar com o Claude:** o Claude faz a primeira versão e você ajusta depois.
- **Salvamento:** os projetos se salvam sozinhos e ficam em "Seus projetos", por perfil. Dá para abrir, duplicar ou apagar.

## A tela
- **Esquerda, os painéis:**
  - **Mídia:** vídeos e fotos. O **+** põe no fim do vídeo e o **⧉** põe por cima (sobreposição). Também dá para enviar novos.
  - **Texto:** modelos de texto.
  - **Figuras:** figurinhas (emojis) e formas (seta, círculo, moldura, sublinhado, balão, estrela, certo, errado, etiqueta, coração).
  - **Efeitos:** filtros, efeitos e transições do clipe selecionado.
  - **Áudio:** músicas, ou o som de outro vídeo.
  - **Legendas:** legendas automáticas, estilo e correção de palavras.
  - **Claude:** o Claude edita para você.
- **Meio, a prévia:** toca o vídeo com som. Arraste os textos com o mouse para mudar de lugar.
- **Direita, as propriedades:** ajustes do item selecionado. Sem nada selecionado, aparecem os ajustes do projeto: formato, cor do fundo e logo.
- **Embaixo, a linha do tempo:**
  - sobreposições e textos em cima, vídeos e fotos no meio, legendas e músicas embaixo;
  - o quadradinho entre dois clipes abre a transição;
  - clique na régua para mover a agulha;
  - arraste os itens para mudar a ordem ou a posição;
  - arraste as pontas para cortar;
  - use o controle de zoom para aproximar.

## O que dá para fazer
- **Cortar e dividir:** puxe as pontas do clipe, ou coloque a agulha e aperte ✂ (ou a tecla **S**).
- **Organizar:** mudar a ordem dos clipes, duplicar e apagar.
- **Velocidade:** de 0,25x a 3x.
- **Volume do clipe:** até 200%, ou sem som.
- **Enquadramento:** preencher ou mostrar inteiro, zoom e posição.
- **Ajustes de cor:** brilho, contraste e saturação.
- **Transição:** surgir do preto e escurecer no final.
- **Fotos:** entram com 3 s, e você muda a duração.
- **Textos:** 4 estilos de letra, tamanho, cor, contorno ou caixa, animação (aparecer, subir, zoom) e tempo na tela.
- **Música:** envie um MP3, M4A ou WAV. Ajuste o volume e faça a música aumentar e abaixar aos poucos. Use só músicas que você tem direito de usar.
- **Legendas automáticas:** a IA escreve cada palavra no tempo certo, e a palavra falada fica destacada. As legendas acompanham os cortes sozinhas. Dá para corrigir as palavras no painel.
- **Logo da marca:** o logo salvo na Biblioteca, na pasta "Identidade visual".
- **Desfazer e refazer:** Ctrl+Z e Ctrl+Shift+Z.
- **Exportar:** MP4 em 1080p ou 720p, quadro a quadro (sem travadas). Depois disso:
  - **Enviar para aprovação**, com a legenda, as hashtags e a data;
  - **Salvar em Mídias**;
  - **Baixar**.

## Filtros, efeitos e transições (painel Efeitos)
- **12 filtros:** Original, Vivo, Quente, Frio, Preto e branco, Sépia, Vintage, Drama, Suave, Noite, Rosé e Verão. Dá para usar o mesmo filtro em todos os clipes.
- **Efeitos (pode juntar vários):** zoom lento, tremer, vinheta, granulado, desfoque, espelhar, VHS e pulsar.
- **Transições entre clipes:**
  - tipos: dissolver, deslizar, subir, zoom, flash, cortina e girar;
  - duração de 0,2 a 1,5 s;
  - dá para usar a mesma transição entre todos os clipes.

## Sobreposições (vídeo sobre vídeo, figurinhas e formas)
- **O que pode ir por cima:** fotos, vídeos (picture-in-picture), figurinhas e formas.
- **Como mexer:**
  - arraste na prévia para mudar de lugar;
  - a rodinha do mouse muda o tamanho;
  - nas propriedades: tamanho, girar, transparência, posição rápida e trazer para frente ou mandar para trás.
- **Fotos e vídeos por cima:** formato retângulo, arredondado ou círculo, e borda branca com sombra.
- **Tela verde (chroma key):** tira o fundo de uma cor, como o verde, o azul, o branco ou a cor que você escolher. Dá para ajustar a intensidade. Roda no navegador e **não gasta créditos**.
- **Remover fundo com IA:**
  - foto: vira um PNG sem fundo;
  - vídeo de até 60 s: volta com fundo verde, e o editor tira o verde sozinho;
  - **usa créditos**;
  - o arquivo sem fundo também fica salvo em Mídias.
  - O custo estimado (foto US$ 0,02; vídeo US$ 0,03 por segundo) fica em `app/api/fal/remover-fundo/route.ts`. Confira no painel do fal.ai e ajuste se precisar.
- **Animações:** aparecer, zoom, pular e girar.
- **Som:** vídeos por cima têm volume próprio.

## Atalhos
| Tecla | Faz |
|---|---|
| Espaço | Tocar / pausar |
| S ou Ctrl+B | Dividir na agulha |
| Delete | Apagar o item selecionado |
| Ctrl+D | Duplicar |
| Ctrl+Z / Ctrl+Shift+Z | Desfazer / refazer |
| ← → | Andar 1 quadro (com Shift, 1 segundo) |

## Navegadores
- **Chrome e Edge (computador e Android):** exportação completa, quadro a quadro.
- **Navegadores sem esse recurso (alguns Safari antigos):** o editor grava a reprodução. Isso leva o tempo do vídeo e pode sair em WebM.

## Ainda não tem
- Recorte livre do quadro, máscaras desenhadas e keyframes (animar posição e tamanho ao longo do tempo).
- Efeitos de som prontos e gravação de narração dentro do editor.
- Modelos de vídeo prontos (templates).
