# Otimização do gerente (menos tokens, prompts melhores)

## O que o usuário vê
- **Configurações › Esforço do gerente › Automático (recomendado).** A plataforma escolhe o quanto o Claude pensa em cada mensagem:
  - **alto:** planejamento, calendário, campanha, estratégia e guia da marca;
  - **médio:** criar peças, legendas, ajustes, "pode seguir" e mensagens com anexo;
  - **baixo:** conversa rápida e dúvidas.

  O nível sempre respeita o limite do plano (o servidor confere). Contas novas já começam no Automático.
- **Perfis e redes › Kit visual para as IAs.** É o texto com cores, estilo, fontes e o que evitar. A plataforma o acrescenta sozinha a todo pedido de imagem e vídeo daquele perfil.
  - Em branco, o kit é montado a partir das respostas do perfil (cores, estilo das fotos, fontes, "o que não combina").
  - Dá para desligar o kit por perfil.
- **Central do gerente › Nova conversa.** Começa do zero (o perfil, o guia, as mídias e as aprovações continuam valendo). Quando a conversa passa de 60 mensagens, aparece a sugestão de começar outra.
- **Aviso "Conversa resumida automaticamente".** Aparece quando a parte antiga da conversa vira um resumo.

## O que roda por baixo (sem o usuário ver)
| Otimização | Efeito |
|---|---|
| **Resumo automático** quando a conversa passa de 60 mil tokens | As imagens e as trocas antigas saem da memória. O resumo guarda as decisões, as preferências, o planejamento combinado e todos os ids de mídias e aprovações. |
| **Cache de 1 hora** nas instruções, nas ferramentas e na conversa (gerente e chat) | Pausas de até 1 hora não fazem pagar a conversa inteira de novo. O que sai do cache custa 10% do normal. |
| **Esforço por mensagem** sem mudar o nível de base | Trocar o esforço não quebra o cache, e o histórico nunca é editado (só acrescentado). |
| **Kit visual acrescentado pela plataforma** | O Claude não reescreve as cores e o estilo em cada prompt, o que gasta menos tokens de resposta, os mais caros. As peças saem sempre com a cara da marca. |
| **Campos `texto_na_arte` e `evitar`** na ferramenta de imagem | O texto vai entre aspas com a instrução "escrito exatamente assim". O vídeo leva "sem legendas na tela". Ambos levam os cuidados padrão: sem marca d'água, sem logo inventado, sem mãos deformadas. |
| **Aprendizados do perfil** | São os ajustes e as recusas recentes (do usuário e do cliente pelo link) e os prompts que geraram peças aprovadas. Vão para o gerente em poucas linhas, e só quando mudam. |
| **Instruções mais enxutas** | Respostas sem introdução e sem consultas "por garantia", e prompts sem adjetivos vagos. |
| **Resultados das ferramentas em JSON compacto** | Menos tokens a cada consulta ao calendário e às mídias. |
| **Custo certo** | Soma as etapas internas (o resumo) e cobra o cache de 1 hora pelo preço certo. |

## Painel de consumo (Administração › Visão geral)
O card **Consumo do Claude (30 dias)** mostra, por tipo de uso (Gerente, Chat, Editor, etc.): chamadas, **aproveitamento do cache**, tokens novos, tokens de resposta, custo e custo por chamada.
- Verde (60% ou mais): o cache está funcionando bem.
- Vermelho: algo está quebrando o cache (vale investigar).

Ele usa a coluna `meta` da migração 007 e não guarda nada do conteúdo das conversas, só números.

## Onde mexer
- Regras do esforço automático, kit visual e aprendizados: `lib/otimizacao.ts`
- A partir de quantos tokens resumir e o texto do resumo: `app/api/claude/route.ts` (`LIMITE_PARA_RESUMIR`, `INSTRUCOES_DO_RESUMO`)
- Instruções do gerente: `lib/gerente.ts` (`SYSTEM_GERENTE`)
