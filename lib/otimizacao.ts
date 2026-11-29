/**
 * Otimizações do gerente que rodam por baixo dos panos:
 * - escolhe o esforço (quanto o Claude pensa) de cada mensagem, sem perder o cache da conversa;
 * - monta o "kit visual" da marca e acrescenta aos pedidos de imagem/vídeo (o Claude não precisa repetir);
 * - junta os aprendizados do perfil (o que foi aprovado e os ajustes pedidos) em poucas linhas.
 */

import type { Aprovacao, Marca, MensagemClaude, Midia } from "./tipos";

export type Esforco = "low" | "medium" | "high" | "xhigh" | "max";
const ORDEM: Esforco[] = ["low", "medium", "high", "xhigh", "max"];

const sem = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * Esforço pela natureza do pedido (de graça, sem chamar IA):
 * - planejamento, estratégia, guia da marca → alto;
 * - produzir peças, escrever legendas, ajustar → médio;
 * - conversa rápida, dúvidas, agradecimentos → baixo.
 */
export function esforcoDoPedido(texto: string, temAnexo: boolean): Esforco {
  const t = sem(texto);
  if (/planejament|calendario|cronograma|estrateg|campanha|mes inteiro|do mes\b|mensal|guia da marca|manual da marca|posicionamento|analis|concorren|lancamento/.test(t)) return "high";
  if (temAnexo) return "medium";
  if (/\b(crie|cria|criar|gere|gera|gerar|faca|faz|fazer|monte|monta|produz|post|posts|card|carrossel|story|stories|reels?|video|imagem|arte|legenda|roteiro|hashtag|refaz|refaca|ajust|mude|muda|troque|troca|corrig|pode seguir|segue|manda ver|pode fazer|aprovad)/.test(t)) return "medium";
  if (t.length <= 160) return "low";
  return "medium";
}

export function limitarEsforco(e: Esforco, maximo?: string): Esforco {
  const teto = ORDEM.indexOf((maximo as Esforco) ?? "max");
  return teto >= 0 && ORDEM.indexOf(e) > teto ? ORDEM[teto] : e;
}

type MsgSistema = { role: "system"; content: unknown; output_config?: { effort?: Esforco } };

/** Esforço que vale agora na conversa (o último ajuste por mensagem, ou o de base). */
export function esforcoAtual(chat: MensagemClaude[], base: Esforco): Esforco {
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i] as unknown as MsgSistema;
    if (m.role === "system" && m.output_config?.effort) return m.output_config.effort;
  }
  return base;
}

/** Mensagem que muda o esforço a partir do próximo pedido, sem invalidar o cache da conversa. */
export function mensagemDeEsforco(effort: Esforco): MensagemClaude {
  return { role: "system", content: [], output_config: { effort } } as unknown as MensagemClaude;
}

// ---------------- Kit visual da marca ----------------

const lista = (v: unknown) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []).map((x) => x.trim()).filter(Boolean);

/** Kit visual montado a partir das respostas do perfil (ou o texto que o usuário escreveu). */
export function kitVisual(marca: Pick<Marca, "kitVisual" | "respostasPerfil" | "nome">): string {
  if (marca.kitVisual?.trim()) return marca.kitVisual.trim().slice(0, 600);
  const r = marca.respostasPerfil ?? {};
  const partes: string[] = [];
  const cores = lista(r.cores).slice(0, 4);
  if (cores.length) partes.push(`paleta da marca ${cores.join(", ")} (como cores de destaque, sem pintar tudo)`);
  const estilo = lista(r.estilo);
  if (estilo.length) partes.push(`estilo visual ${estilo.join(", ").toLowerCase()}`);
  const fontes = lista(r.fontes).join(" ");
  if (fontes) partes.push(`tipografia no estilo de ${fontes}`);
  const evitar = lista(r.evitar).join(" ");
  if (evitar) partes.push(`evitar: ${evitar}`);
  return partes.join("; ");
}

/** O kit vale para este perfil? (ligado por padrão quando há o que acrescentar) */
export function usarKit(marca: Pick<Marca, "kitAutomatico">) {
  return marca.kitAutomatico !== false;
}

const NEGATIVOS_IMAGEM = "texto deformado ou com erros de ortografia, marcas d'água, logotipos inventados, mãos ou dedos deformados, aparência de banco de imagem";
const NEGATIVOS_VIDEO = "legendas ou textos na tela, marcas d'água, cortes bruscos, rostos ou mãos deformados";

/** Monta o pedido final ao gerador de imagens: cena do Claude + texto exato + kit da marca + o que evitar. */
export function promptDeImagem(p: { prompt: string; textoNaArte?: string; evitar?: string; kit?: string }): string {
  const partes = [p.prompt.trim()];
  if (p.textoNaArte?.trim()) partes.push(`Texto na arte, escrito exatamente assim, legível e sem erros: "${p.textoNaArte.trim()}". Nenhum outro texto.`);
  if (p.kit?.trim()) partes.push(`Identidade visual: ${p.kit.trim()}.`);
  partes.push(`Evite: ${[p.evitar?.trim(), NEGATIVOS_IMAGEM].filter(Boolean).join("; ")}.`);
  return partes.join("\n\n");
}

/** Monta o pedido final ao gerador de vídeos (Veo/Seedance). */
export function promptDeVideo(p: { prompt: string; evitar?: string; kit?: string }): string {
  const partes = [p.prompt.trim()];
  if (p.kit?.trim()) partes.push(`Estilo e cores: ${p.kit.trim()}.`);
  partes.push(`Evite: ${[p.evitar?.trim(), NEGATIVOS_VIDEO].filter(Boolean).join("; ")}.`);
  return partes.join("\n\n");
}

// ---------------- Aprendizados do perfil ----------------

const PREFIXO_APRENDIZADOS = "[Aprendizados deste perfil, atualizados pela plataforma]";

/**
 * Resumo curto do que este perfil já aprovou e do que pediu para mudar.
 * Vai para o gerente só quando muda (e em poucas linhas), para ele acertar de primeira.
 */
export function aprendizados(aprovacoes: Aprovacao[], midias: Midia[]): string {
  const porData = [...aprovacoes].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const ajustes = porData
    .flatMap((a) => {
      const itens: string[] = [];
      if ((a.status === "ajuste" || a.status === "reprovado") && a.feedback?.trim()) itens.push(`${a.status === "reprovado" ? "Reprovou" : "Pediu ajuste em"} "${a.titulo}": ${a.feedback.trim()}`);
      if (a.cliente?.decisao === "ajuste" && a.cliente.comentario?.trim()) itens.push(`O cliente pediu ajuste em "${a.titulo}": ${a.cliente.comentario.trim()}`);
      return itens;
    })
    .slice(0, 6)
    .map((x) => `- ${x.slice(0, 200)}`);
  const aprovados = porData
    .filter((a) => a.status === "aprovado")
    .flatMap((a) => a.midias.map((id) => midias.find((m) => m.id === id)).filter((m): m is Midia => !!m?.prompt && m.origem !== "upload").map((m) => ({ a, m })))
    .slice(0, 3)
    .map(({ a, m }) => `- "${a.titulo}" (${m.origem === "gemini" ? "imagem" : "vídeo"}): ${m.prompt!.split("\n\n")[0].replace(/\s+/g, " ").slice(0, 240)}`);
  const n = porData.filter((a) => a.status === "aprovado").length;
  if (!ajustes.length && !aprovados.length) return "";
  const partes = [PREFIXO_APRENDIZADOS];
  if (ajustes.length) partes.push(`Ajustes e recusas recentes (não repita esses erros):\n${ajustes.join("\n")}`);
  if (aprovados.length) partes.push(`Pedidos que geraram peças aprovadas (${n} aprovadas no total; use como referência de estilo):\n${aprovados.join("\n")}`);
  return partes.join("\n");
}

/** Último resumo de aprendizados que já foi mandado ao gerente nesta conversa. */
export function ultimosAprendizadosEnviados(chat: MensagemClaude[]): string {
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m.role !== "user" || typeof m.content === "string") continue;
    for (const b of m.content) if (b.type === "text" && b.text.startsWith(PREFIXO_APRENDIZADOS)) return b.text;
  }
  return "";
}
