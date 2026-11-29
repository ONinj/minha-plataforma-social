"use client";

/**
 * Editor de vídeo estilo CapCut: o modelo do projeto (linha do tempo), o desenho de cada quadro
 * (usado pela prévia e pela exportação) e a exportação em MP4 quadro a quadro (WebCodecs/Mediabunny).
 */

import type { Palavra, PlanoEdicao } from "./editor";
import { agoraISO, novoId } from "./util";

export type Formato = "9:16" | "4:5" | "1:1" | "16:9";
export const TAMANHOS: Record<Formato, [number, number]> = { "9:16": [1080, 1920], "4:5": [1080, 1350], "1:1": [1080, 1080], "16:9": [1920, 1080] };

/** Um pedaço de vídeo (ou foto) na trilha principal. Os clipes ficam um atrás do outro. */
export type Clipe = {
  id: string;
  fonte: string; // id da mídia (arquivo)
  tipo: "video" | "imagem";
  nome: string;
  inicio: number; // trecho do arquivo, em segundos
  fim: number;
  duracaoFonte: number; // duração total do arquivo (fotos: 0 = sem limite)
  velocidade: number;
  volume: number; // 0 a 2 (1 = normal)
  encaixe: "preencher" | "caber";
  zoom: number;
  posX: number; // deslocamento -1 a 1
  posY: number;
  brilho: number; // 100 = normal
  contraste: number;
  saturacao: number;
  entrada: "nenhuma" | "fade";
  saida: "nenhuma" | "fade";
  /** Transição de entrada (do clipe anterior para este). */
  transicao: { tipo: TipoTransicao; duracao: number };
  filtro: string;
  efeitos: string[];
};

export type TipoTransicao = "nenhuma" | "dissolver" | "deslizar" | "empurrar" | "zoom" | "piscar" | "cortina" | "girar";
export const TRANSICOES: { id: TipoTransicao; nome: string; icone: string }[] = [
  { id: "nenhuma", nome: "Nenhuma", icone: "▯" },
  { id: "dissolver", nome: "Dissolver", icone: "◐" },
  { id: "deslizar", nome: "Deslizar", icone: "⇠" },
  { id: "empurrar", nome: "Subir", icone: "⇡" },
  { id: "zoom", nome: "Zoom", icone: "⊕" },
  { id: "piscar", nome: "Flash", icone: "✦" },
  { id: "cortina", nome: "Cortina", icone: "▤" },
  { id: "girar", nome: "Girar", icone: "↻" },
];

/** Filtros prontos: filtro do canvas + uma "tinta" de cor por cima. */
export const FILTROS: { id: string; nome: string; css: string; tinta?: [string, number, GlobalCompositeOperation] }[] = [
  { id: "nenhum", nome: "Original", css: "" },
  { id: "vivo", nome: "Vivo", css: "saturate(150%) contrast(110%)" },
  { id: "quente", nome: "Quente", css: "saturate(115%)", tinta: ["#ff9a3c", 0.18, "soft-light"] },
  { id: "frio", nome: "Frio", css: "saturate(105%)", tinta: ["#3c9aff", 0.2, "soft-light"] },
  { id: "pb", nome: "Preto e branco", css: "grayscale(100%) contrast(115%)" },
  { id: "sepia", nome: "Sépia", css: "sepia(80%) contrast(105%)" },
  { id: "vintage", nome: "Vintage", css: "sepia(35%) saturate(80%) contrast(90%) brightness(105%)", tinta: ["#f4d8a8", 0.15, "multiply"] },
  { id: "drama", nome: "Drama", css: "contrast(140%) saturate(85%) brightness(92%)" },
  { id: "suave", nome: "Suave", css: "contrast(88%) brightness(108%) saturate(90%)", tinta: ["#ffe4f0", 0.12, "screen"] },
  { id: "noite", nome: "Noite", css: "brightness(80%) saturate(70%) hue-rotate(195deg)", tinta: ["#1e3a8a", 0.25, "multiply"] },
  { id: "rosa", nome: "Rosé", css: "saturate(110%)", tinta: ["#ff7eb6", 0.18, "soft-light"] },
  { id: "verao", nome: "Verão", css: "saturate(135%) brightness(106%) hue-rotate(-8deg)", tinta: ["#ffd166", 0.14, "overlay"] },
];

export const EFEITOS: { id: string; nome: string; icone: string }[] = [
  { id: "zoom-lento", nome: "Zoom lento", icone: "🔍" },
  { id: "tremer", nome: "Tremer", icone: "〰" },
  { id: "vinheta", nome: "Vinheta", icone: "◉" },
  { id: "granulado", nome: "Granulado", icone: "░" },
  { id: "desfoque", nome: "Desfoque", icone: "◌" },
  { id: "espelhar", nome: "Espelhar", icone: "⇋" },
  { id: "vhs", nome: "VHS", icone: "📼" },
  { id: "pulsar", nome: "Pulsar", icone: "💓" },
];

/** Figurinha, forma, foto ou vídeo por cima do vídeo principal (sobreposição / picture-in-picture). */
export type Camada = {
  id: string;
  tipo: "figurinha" | "forma" | "imagem" | "video";
  conteudo: string; // emoji, id da forma ou id do arquivo
  nome: string;
  inicio: number;
  fim: number;
  inicioFonte: number; // vídeo: de onde começa no arquivo
  duracaoFonte: number;
  x: number;
  y: number;
  largura: number; // fração da largura do vídeo
  rotacao: number; // graus
  opacidade: number;
  cor: string;
  volume: number;
  mascara: "nenhuma" | "circulo" | "arredondado";
  borda: boolean;
  chroma: { ativo: boolean; cor: string; tolerancia: number };
  animacao: "nenhuma" | "aparecer" | "zoom" | "pular" | "girar";
};

export const FIGURINHAS = ["🔥", "❤️", "😍", "😂", "👏", "✨", "⭐", "💯", "👉", "👆", "👇", "✅", "❌", "🎉", "💥", "😱", "🛒", "💰", "📍", "⏰", "🎁", "🍰", "☕", "🐶", "💅", "💪", "🌸", "📣", "🤩", "🙌", "💜", "⚡"];
export const FORMAS: { id: string; nome: string }[] = [
  { id: "seta", nome: "Seta" },
  { id: "circulo", nome: "Círculo" },
  { id: "caixa", nome: "Moldura" },
  { id: "sublinhado", nome: "Sublinhado" },
  { id: "balao", nome: "Balão" },
  { id: "estrela", nome: "Estrela" },
  { id: "check", nome: "Certo" },
  { id: "xis", nome: "Errado" },
  { id: "etiqueta", nome: "Etiqueta" },
  { id: "coracao", nome: "Coração" },
];

export type TextoNaTela = {
  id: string;
  texto: string;
  inicio: number; // na linha do tempo
  fim: number;
  x: number; // centro, 0 a 1
  y: number;
  tamanho: number; // fração da largura
  cor: string;
  fundo: "nenhum" | "caixa" | "contorno";
  corFundo: string;
  fonte: "padrao" | "forte" | "serifa" | "mono";
  animacao: "nenhuma" | "aparecer" | "subir" | "zoom";
};

export type Faixa = {
  id: string;
  fonte: string; // arquivo de áudio (ou de vídeo, usando só o som)
  nome: string;
  naLinha: number; // onde começa na linha do tempo
  inicio: number; // trecho do arquivo
  fim: number;
  duracaoFonte: number;
  volume: number;
  fadeIn: number; // segundos
  fadeOut: number;
};

export type EstiloLegenda = {
  ativo: boolean;
  posicao: "baixo" | "meio" | "topo";
  cor: string;
  destaque: string;
  tamanho: "p" | "m" | "g";
  maiusculas: boolean;
  fundo: boolean;
};

export type Projeto = {
  id: string;
  titulo: string;
  criadoEm: string;
  atualizadoEm: string;
  formato: Formato;
  fundo: string;
  clipes: Clipe[];
  textos: TextoNaTela[];
  faixas: Faixa[];
  camadas: Camada[];
  legendas: EstiloLegenda;
  /** Transcrição de cada arquivo (tempo do arquivo). As legendas acompanham os cortes sozinhas. */
  transcricoes: Record<string, Palavra[]>;
  logo: { ativo: boolean; posicao: PlanoEdicao["logo"]["posicao"] };
  post: PlanoEdicao["post"];
  resumo?: string;
  encaixe?: string;
};

export const LEGENDA_PADRAO: EstiloLegenda = { ativo: true, posicao: "baixo", cor: "#FFFFFF", destaque: "#FFD400", tamanho: "m", maiusculas: false, fundo: false };

export function novoProjeto(titulo = "Projeto sem título", formato: Formato = "9:16"): Projeto {
  return {
    id: novoId("edi"),
    titulo,
    criadoEm: agoraISO(),
    atualizadoEm: agoraISO(),
    formato,
    fundo: "#000000",
    clipes: [],
    textos: [],
    faixas: [],
    camadas: [],
    legendas: { ...LEGENDA_PADRAO },
    transcricoes: {},
    logo: { ativo: false, posicao: "topo-direita" },
    post: { tipo: "reels", legenda: "", hashtags: "", data: null },
  };
}

export function novoClipe(fonte: string, tipo: Clipe["tipo"], nome: string, duracao: number): Clipe {
  const dur = tipo === "imagem" ? 3 : Math.max(0.1, duracao || 0.1);
  return {
    id: novoId("clp"), fonte, tipo, nome, inicio: 0, fim: dur, duracaoFonte: tipo === "imagem" ? 0 : dur,
    velocidade: 1, volume: 1, encaixe: "preencher", zoom: 1, posX: 0, posY: 0, brilho: 100, contraste: 100, saturacao: 100,
    entrada: "nenhuma", saida: "nenhuma", transicao: { tipo: "nenhuma", duracao: 0.5 }, filtro: "nenhum", efeitos: [],
  };
}

export function novaCamada(tipo: Camada["tipo"], conteudo: string, nome: string, inicio: number, duracao = 3): Camada {
  return {
    id: novoId("cam"), tipo, conteudo, nome, inicio, fim: inicio + Math.max(0.3, duracao), inicioFonte: 0, duracaoFonte: tipo === "video" ? duracao : 0,
    x: 0.5, y: tipo === "video" || tipo === "imagem" ? 0.3 : 0.5, largura: tipo === "figurinha" ? 0.22 : tipo === "forma" ? 0.35 : 0.45,
    rotacao: 0, opacidade: 1, cor: "#FFD400", volume: 1, mascara: "nenhuma", borda: false,
    chroma: { ativo: false, cor: "#00FF00", tolerancia: 0.3 }, animacao: tipo === "figurinha" ? "pular" : "aparecer",
  };
}

export function novoTexto(inicio: number, texto = "Seu texto aqui"): TextoNaTela {
  return {
    id: novoId("txt"), texto, inicio, fim: inicio + 3, x: 0.5, y: 0.3, tamanho: 0.07, cor: "#FFFFFF", fundo: "contorno",
    corFundo: "#000000", fonte: "forte", animacao: "aparecer",
  };
}

export function novaFaixa(fonte: string, nome: string, duracao: number, naLinha: number): Faixa {
  return { id: novoId("aud"), fonte, nome, naLinha, inicio: 0, fim: Math.max(0.5, duracao), duracaoFonte: duracao, volume: 0.6, fadeIn: 0, fadeOut: 1 };
}

/** Completa projetos salvos em versões antigas. */
export function normalizarProjeto(p: Partial<Projeto>): Projeto {
  const base = novoProjeto();
  return {
    ...base,
    ...p,
    formato: p.formato && TAMANHOS[p.formato] ? p.formato : "9:16",
    clipes: (p.clipes ?? []).map((c) => ({ ...novoClipe(c.fonte, c.tipo, c.nome, c.duracaoFonte), ...c })),
    textos: (p.textos ?? []).map((t) => ({ ...novoTexto(t.inicio), ...t })),
    faixas: p.faixas ?? [],
    camadas: (p.camadas ?? []).map((c) => ({ ...novaCamada(c.tipo, c.conteudo, c.nome, c.inicio), ...c })),
    legendas: { ...LEGENDA_PADRAO, ...(p.legendas ?? {}) },
    transcricoes: p.transcricoes ?? {},
    logo: p.logo ?? base.logo,
    post: { ...base.post, ...(p.post ?? {}) },
  } as Projeto;
}

// ---------------- Tempo ----------------

export const duracaoClipe = (c: Clipe) => (c.fim - c.inicio) / c.velocidade;
export const duracaoFaixa = (f: Faixa) => f.fim - f.inicio;

/** Onde cada clipe começa na linha do tempo. */
export function inicios(p: Projeto) {
  const r: number[] = [];
  let t = 0;
  for (const c of p.clipes) {
    r.push(t);
    t += duracaoClipe(c);
  }
  return r;
}

/** Duração do vídeo final: a trilha principal (sem clipes, vale o texto mais longo). */
export function duracaoTotal(p: Projeto) {
  const soma = p.clipes.reduce((s, c) => s + duracaoClipe(c), 0);
  if (soma > 0) return soma;
  return Math.max(0, ...p.textos.map((t) => t.fim));
}

export type NoTempo = { clipe: Clipe; indice: number; inicio: number; tFonte: number; local: number };

/** Qual clipe aparece no instante t (e o tempo correspondente dentro do arquivo). */
export function clipeEm(p: Projeto, t: number): NoTempo | null {
  let ini = 0;
  for (let i = 0; i < p.clipes.length; i++) {
    const c = p.clipes[i];
    const d = duracaoClipe(c);
    if (t < ini + d || i === p.clipes.length - 1) {
      if (t > ini + d + 1e-6) return null;
      const local = Math.max(0, Math.min(d, t - ini));
      return { clipe: c, indice: i, inicio: ini, local, tFonte: c.inicio + local * c.velocidade };
    }
    ini += d;
  }
  return null;
}

export type PalavraNaLinha = Palavra & { fonte: string; indice: number };

/** Leva as palavras transcritas de cada arquivo para o tempo da linha do tempo (respeitando cortes e velocidade). */
export function palavrasNaLinha(p: Projeto): PalavraNaLinha[] {
  const r: PalavraNaLinha[] = [];
  const ini = inicios(p);
  p.clipes.forEach((c, i) => {
    if (c.tipo !== "video") return;
    (p.transcricoes[c.fonte] ?? []).forEach((w, k) => {
      const meio = (w.inicio + w.fim) / 2;
      if (meio < c.inicio || meio > c.fim) return;
      r.push({
        texto: w.texto,
        fonte: c.fonte,
        indice: k,
        inicio: ini[i] + (Math.max(w.inicio, c.inicio) - c.inicio) / c.velocidade,
        fim: ini[i] + (Math.min(w.fim, c.fim) - c.inicio) / c.velocidade,
      });
    });
  });
  return r;
}

export type BlocoLegenda = { inicio: number; fim: number; palavras: PalavraNaLinha[] };

/** Agrupa as palavras em blocos curtos de legenda (até 4 palavras ou 1,8 s). */
export function blocosDeLegenda(palavras: PalavraNaLinha[]): BlocoLegenda[] {
  const blocos: BlocoLegenda[] = [];
  for (const w of palavras) {
    const b = blocos[blocos.length - 1];
    if (b && b.palavras.length < 4 && w.inicio - b.fim < 0.4 && w.fim - b.inicio < 1.8 && b.palavras[0].fonte === w.fonte) {
      b.palavras.push(w);
      b.fim = w.fim;
    } else blocos.push({ inicio: w.inicio, fim: w.fim, palavras: [w] });
  }
  return blocos;
}

/** Troca o texto de um bloco de legenda (corrige palavras erradas da transcrição). Texto vazio apaga o bloco. */
export function editarBloco(p: Projeto, bloco: BlocoLegenda, novoTextoBloco: string): Projeto {
  const fonte = bloco.palavras[0].fonte;
  const lista = [...(p.transcricoes[fonte] ?? [])];
  const de = bloco.palavras[0].indice, ate = bloco.palavras[bloco.palavras.length - 1].indice;
  const t0 = lista[de].inicio, t1 = lista[ate].fim;
  const partes = novoTextoBloco.split(/\s+/).filter(Boolean);
  const passo = (t1 - t0) / Math.max(1, partes.length);
  const novas = partes.map((texto, i) => ({ texto, inicio: t0 + i * passo, fim: t0 + (i + 1) * passo }));
  lista.splice(de, ate - de + 1, ...novas);
  return { ...p, transcricoes: { ...p.transcricoes, [fonte]: lista } };
}

// ---------------- Edição ----------------

export type Selecao = { tipo: "clipe" | "texto" | "faixa" | "camada"; id: string } | null;

/** Divide (✂) o item selecionado — ou o clipe sob a agulha — no instante t. */
export function dividir(p: Projeto, t: number, sel: Selecao): { projeto: Projeto; novo: Selecao } | null {
  if (sel?.tipo === "camada") {
    const x = p.camadas.find((y) => y.id === sel.id);
    if (!x || t <= x.inicio + 0.1 || t >= x.fim - 0.1) return null;
    const b = { ...x, id: novoId("cam"), inicio: t, inicioFonte: x.inicioFonte + (t - x.inicio) };
    return { projeto: { ...p, camadas: p.camadas.flatMap((y) => (y.id === x.id ? [{ ...y, fim: t }, b] : [y])) }, novo: { tipo: "camada", id: b.id } };
  }
  if (sel?.tipo === "texto") {
    const x = p.textos.find((y) => y.id === sel.id);
    if (!x || t <= x.inicio + 0.1 || t >= x.fim - 0.1) return null;
    const b = { ...x, id: novoId("txt"), inicio: t };
    return { projeto: { ...p, textos: p.textos.flatMap((y) => (y.id === x.id ? [{ ...y, fim: t }, b] : [y])) }, novo: { tipo: "texto", id: b.id } };
  }
  if (sel?.tipo === "faixa") {
    const f = p.faixas.find((y) => y.id === sel.id);
    if (!f) return null;
    const local = t - f.naLinha;
    if (local <= 0.1 || local >= duracaoFaixa(f) - 0.1) return null;
    const b = { ...f, id: novoId("aud"), naLinha: t, inicio: f.inicio + local };
    return { projeto: { ...p, faixas: p.faixas.flatMap((y) => (y.id === f.id ? [{ ...y, fim: f.inicio + local }, b] : [y])) }, novo: { tipo: "faixa", id: b.id } };
  }
  const n = clipeEm(p, t);
  if (!n || n.local < 0.1 || n.local > duracaoClipe(n.clipe) - 0.1) return null;
  const a = { ...n.clipe, fim: n.tFonte, saida: "nenhuma" as const };
  const b = { ...n.clipe, id: novoId("clp"), inicio: n.tFonte, entrada: "nenhuma" as const };
  const clipes = [...p.clipes];
  clipes.splice(n.indice, 1, a, b);
  return { projeto: { ...p, clipes }, novo: { tipo: "clipe", id: b.id } };
}

export function apagar(p: Projeto, sel: Selecao): Projeto {
  if (!sel) return p;
  if (sel.tipo === "clipe") return { ...p, clipes: p.clipes.filter((c) => c.id !== sel.id) };
  if (sel.tipo === "texto") return { ...p, textos: p.textos.filter((c) => c.id !== sel.id) };
  if (sel.tipo === "camada") return { ...p, camadas: p.camadas.filter((c) => c.id !== sel.id) };
  return { ...p, faixas: p.faixas.filter((c) => c.id !== sel.id) };
}

export function duplicar(p: Projeto, sel: Selecao): { projeto: Projeto; novo: Selecao } | null {
  if (!sel) return null;
  if (sel.tipo === "clipe") {
    const i = p.clipes.findIndex((c) => c.id === sel.id);
    if (i < 0) return null;
    const c = { ...p.clipes[i], id: novoId("clp") };
    const clipes = [...p.clipes];
    clipes.splice(i + 1, 0, c);
    return { projeto: { ...p, clipes }, novo: { tipo: "clipe", id: c.id } };
  }
  if (sel.tipo === "texto") {
    const x = p.textos.find((y) => y.id === sel.id);
    if (!x) return null;
    const d = x.fim - x.inicio;
    const c = { ...x, id: novoId("txt"), inicio: x.fim, fim: x.fim + d };
    return { projeto: { ...p, textos: [...p.textos, c] }, novo: { tipo: "texto", id: c.id } };
  }
  if (sel.tipo === "camada") {
    const x = p.camadas.find((y) => y.id === sel.id);
    if (!x) return null;
    const c = { ...x, id: novoId("cam"), inicio: x.fim, fim: x.fim + (x.fim - x.inicio) };
    return { projeto: { ...p, camadas: [...p.camadas, c] }, novo: { tipo: "camada", id: c.id } };
  }
  const f = p.faixas.find((y) => y.id === sel.id);
  if (!f) return null;
  const c = { ...f, id: novoId("aud"), naLinha: f.naLinha + duracaoFaixa(f) };
  return { projeto: { ...p, faixas: [...p.faixas, c] }, novo: { tipo: "faixa", id: c.id } };
}

/** Distribui itens em linhas sem sobreposição (para desenhar a trilha). */
export function emLinhas<T extends { id: string }>(itens: T[], ini: (x: T) => number, fim: (x: T) => number): T[][] {
  const linhas: T[][] = [];
  for (const it of [...itens].sort((a, b) => ini(a) - ini(b))) {
    const l = linhas.find((ln) => fim(ln[ln.length - 1]) <= ini(it) + 1e-3);
    if (l) l.push(it);
    else linhas.push([it]);
  }
  return linhas;
}

/** Converte o plano feito pelo Claude em projeto editável. */
export function projetoDoPlano(base: Projeto, plano: PlanoEdicao, fonte: { id: string; nome: string; duracao: number }, palavras: Palavra[]): Projeto {
  const clipes = plano.cortes.map((c) => ({ ...novoClipe(fonte.id, "video", fonte.nome, fonte.duracao), inicio: c.inicio, fim: c.fim }));
  const y = { topo: 0.12, meio: 0.42, baixo: 0.88 };
  return {
    ...base,
    titulo: plano.titulo || base.titulo,
    formato: plano.formato === "original" ? base.formato : (plano.formato as Formato),
    clipes,
    textos: plano.textos.map((t) => ({ ...novoTexto(t.inicio, t.texto), fim: t.fim, y: y[t.posicao], cor: plano.legendas.cor, fundo: "caixa" as const, corFundo: "#000000" })),
    legendas: { ...base.legendas, ...plano.legendas, ativo: plano.legendas.ativo && palavras.length > 0 },
    transcricoes: { ...base.transcricoes, [fonte.id]: palavras },
    logo: plano.logo,
    post: plano.post,
    resumo: plano.resumo,
    encaixe: plano.encaixe,
  };
}

// ---------------- Desenho de um quadro ----------------

export type Imagem = { img: CanvasImageSource; w: number; h: number } | null;
export type Caixa = { id: string; tipo: "texto" | "camada"; x0: number; y0: number; x1: number; y1: number };
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Tela = HTMLCanvasElement | OffscreenCanvas;

const FONTES: Record<TextoNaTela["fonte"], string> = {
  padrao: `700 SIZEpx system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`,
  forte: `900 SIZEpx "Arial Black", "Helvetica Neue", system-ui, sans-serif`,
  serifa: `700 SIZEpx Georgia, "Times New Roman", serif`,
  mono: `700 SIZEpx "Courier New", ui-monospace, monospace`,
};
const fonteCss = (f: TextoNaTela["fonte"], px: number) => FONTES[f].replace("SIZE", String(Math.round(px)));
const FONTE_EMOJI = `"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", "Twemoji Mozilla", sans-serif`;

function novaTela(w: number, h: number): Tela {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Duração do "fade" de entrada/saída de um clipe. */
const duracaoFade = (c: Clipe) => Math.min(0.5, duracaoClipe(c) / 3);

/** Nível de escurecimento (0 a 1) causado pelos fades de entrada/saída do clipe. */
export function escurecimento(n: NoTempo | null) {
  if (!n) return 0;
  const d = duracaoClipe(n.clipe), f = duracaoFade(n.clipe);
  let a = 0;
  if (n.clipe.entrada === "fade" && n.local < f) a = Math.max(a, 1 - n.local / f);
  if (n.clipe.saida === "fade" && n.local > d - f) a = Math.max(a, 1 - (d - n.local) / f);
  return a;
}

/** Transição em andamento no instante (k vai de 0 a 1), com o clipe anterior. */
export function transicaoEm(p: Projeto, n: NoTempo | null): { k: number; anterior: Clipe; tipo: TipoTransicao } | null {
  if (!n || n.indice === 0) return null;
  const tr = n.clipe.transicao;
  if (!tr || tr.tipo === "nenhuma") return null;
  const anterior = p.clipes[n.indice - 1];
  const d = Math.min(tr.duracao, duracaoClipe(n.clipe) / 2, duracaoClipe(anterior));
  if (d <= 0 || n.local >= d) return null;
  return { k: n.local / d, anterior, tipo: tr.tipo };
}

let ruido: Tela | null = null;
function texturaRuido() {
  if (ruido) return ruido;
  ruido = novaTela(256, 256);
  const g = ruido.getContext("2d") as Ctx2D;
  const d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return ruido;
}

/** Desenha a imagem de um clipe com enquadramento, filtro e efeitos. */
function desenharClipe(g: Ctx2D, W: number, H: number, c: Clipe, imagem: Imagem, local: number) {
  if (!imagem || !imagem.w || !imagem.h) return;
  const dur = duracaoClipe(c);
  const ef = new Set(c.efeitos ?? []);
  let zoom = c.zoom;
  if (ef.has("zoom-lento")) zoom *= 1 + 0.15 * Math.min(1, local / Math.max(0.1, dur));
  if (ef.has("pulsar")) zoom *= 1 + 0.04 * Math.pow(Math.max(0, Math.sin(local * Math.PI * 2)), 4);
  const base = c.encaixe === "caber" ? Math.min(W / imagem.w, H / imagem.h) : Math.max(W / imagem.w, H / imagem.h);
  const s = base * zoom;
  const w = imagem.w * s, h = imagem.h * s;
  let x = (W - w) / 2 + (c.posX * W) / 2, y = (H - h) / 2 + (c.posY * H) / 2;
  if (ef.has("tremer")) {
    x += Math.sin(local * 37) * W * 0.012 + Math.sin(local * 23) * W * 0.008;
    y += Math.cos(local * 31) * H * 0.008;
  }
  const filtro = FILTROS.find((f) => f.id === c.filtro);
  const partes: string[] = [];
  if (filtro?.css) partes.push(filtro.css);
  if (c.brilho !== 100 || c.contraste !== 100 || c.saturacao !== 100) partes.push(`brightness(${c.brilho}%) contrast(${c.contraste}%) saturate(${c.saturacao}%)`);
  if (ef.has("desfoque")) partes.push(`blur(${Math.max(1, Math.round(W * 0.006))}px)`);
  g.save();
  if (ef.has("espelhar")) {
    g.translate(W, 0);
    g.scale(-1, 1);
  }
  if (partes.length && "filter" in g) g.filter = partes.join(" ");
  g.drawImage(imagem.img, x, y, w, h);
  if (ef.has("vhs") && "filter" in g) {
    // Cores "escorregando" para os lados, como fita VHS.
    const a = g.globalAlpha;
    g.globalCompositeOperation = "screen";
    g.globalAlpha = a * 0.3;
    g.filter = `${partes.join(" ")} hue-rotate(90deg)`;
    g.drawImage(imagem.img, x + W * 0.008, y, w, h);
    g.filter = `${partes.join(" ")} hue-rotate(-90deg)`;
    g.drawImage(imagem.img, x - W * 0.008, y, w, h);
    g.globalAlpha = a;
    g.globalCompositeOperation = "source-over";
  }
  g.restore();
  if (filtro?.tinta) {
    g.save();
    g.globalCompositeOperation = filtro.tinta[2];
    g.globalAlpha *= filtro.tinta[1];
    g.fillStyle = filtro.tinta[0];
    g.fillRect(0, 0, W, H);
    g.restore();
  }
  if (ef.has("vhs")) {
    g.save();
    g.fillStyle = "rgba(0,0,0,.18)";
    const passo = Math.max(3, Math.round(H / 240));
    for (let yy = (Math.floor(local * 30) % 2) * passo; yy < H; yy += passo * 2) g.fillRect(0, yy, W, Math.max(1, passo / 2));
    g.restore();
  }
  if (ef.has("vinheta")) {
    g.save();
    const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.6);
    r.addColorStop(0, "rgba(0,0,0,0)");
    r.addColorStop(1, "rgba(0,0,0,.75)");
    g.fillStyle = r;
    g.fillRect(0, 0, W, H);
    g.restore();
  }
  if (ef.has("granulado")) {
    g.save();
    const pad = g.createPattern(texturaRuido() as CanvasImageSource, "repeat");
    if (pad) {
      g.globalAlpha *= 0.13;
      g.globalCompositeOperation = "overlay";
      const ox = Math.floor(((local * 7919) % 1) * 256), oy = Math.floor(((local * 104729) % 1) * 256);
      g.translate(-ox, -oy);
      g.fillStyle = pad;
      g.fillRect(0, 0, W + 256, H + 256);
    }
    g.restore();
  }
}

/** Junta o clipe anterior e o atual durante a transição. */
function desenharTransicao(g: Ctx2D, W: number, H: number, tipo: TipoTransicao, k: number, A: () => void, B: () => void) {
  const e = k * k * (3 - 2 * k); // suaviza o movimento
  g.save();
  switch (tipo) {
    case "deslizar":
      g.translate(-e * W, 0);
      A();
      g.translate(W, 0);
      B();
      break;
    case "empurrar":
      g.translate(0, -e * H);
      A();
      g.translate(0, H);
      B();
      break;
    case "zoom":
      g.save();
      g.translate(W / 2, H / 2);
      g.scale(1 + e * 0.6, 1 + e * 0.6);
      g.translate(-W / 2, -H / 2);
      g.globalAlpha = 1 - e;
      A();
      g.restore();
      g.globalAlpha = e;
      B();
      break;
    case "piscar":
      if (k < 0.5) A();
      else B();
      g.globalAlpha = 1 - Math.abs(k - 0.5) * 2;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, W, H);
      break;
    case "cortina":
      A();
      g.beginPath();
      g.rect(0, 0, e * W, H);
      g.clip();
      B();
      break;
    case "girar":
      g.save();
      g.translate(W / 2, H / 2);
      g.rotate(e * Math.PI * 0.5);
      g.scale(1 - e * 0.5, 1 - e * 0.5);
      g.translate(-W / 2, -H / 2);
      g.globalAlpha = 1 - e;
      A();
      g.restore();
      g.translate(W / 2, H / 2);
      g.rotate((e - 1) * Math.PI * 0.5);
      g.translate(-W / 2, -H / 2);
      g.globalAlpha = e;
      B();
      break;
    default: // dissolver
      A();
      g.globalAlpha = e;
      B();
  }
  g.restore();
}

// ---- Chroma key (tirar o fundo verde/azul) ----
const telasChroma = new Map<string, Tela>();
function corRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
/** Deixa transparente a cor escolhida (fundo verde) e tira o reflexo verde das bordas. */
export function aplicarChroma(chave: string, im: NonNullable<Imagem>, cor: string, tolerancia: number): Tela {
  const escala = Math.min(1, 720 / Math.max(im.w, im.h));
  const w = Math.max(2, Math.round(im.w * escala)), h = Math.max(2, Math.round(im.h * escala));
  let tela = telasChroma.get(chave);
  if (!tela || tela.width !== w || tela.height !== h) {
    tela = novaTela(w, h);
    telasChroma.set(chave, tela);
  }
  const g = tela.getContext("2d", { willReadFrequently: true }) as Ctx2D;
  g.clearRect(0, 0, w, h);
  g.drawImage(im.img, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h);
  const px = d.data;
  const [kr, kg, kb] = corRgb(cor);
  const kcb = -0.169 * kr - 0.331 * kg + 0.5 * kb, kcr = 0.5 * kr - 0.419 * kg - 0.081 * kb;
  const a0 = tolerancia * 0.5, a1 = a0 + 0.1;
  const verde = kg >= kr && kg >= kb, azul = kb > kr && kb > kg;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i] / 255, gg = px[i + 1] / 255, b = px[i + 2] / 255;
    const cb = -0.169 * r - 0.331 * gg + 0.5 * b, cr = 0.5 * r - 0.419 * gg - 0.081 * b;
    const dist = Math.hypot(cb - kcb, cr - kcr);
    const alfa = dist <= a0 ? 0 : dist >= a1 ? 1 : (dist - a0) / (a1 - a0);
    px[i + 3] = Math.round(px[i + 3] * alfa);
    if (alfa > 0 && verde && gg > Math.max(r, b)) px[i + 1] = Math.round(Math.max(r, b) * 255);
    if (alfa > 0 && azul && b > Math.max(r, gg)) px[i + 2] = Math.round(Math.max(r, gg) * 255);
  }
  g.putImageData(d, 0, 0);
  return tela;
}

// ---- Formas ----
/** Desenha uma forma centrada em (0,0) com largura w. Devolve a altura. */
function desenharForma(g: Ctx2D, id: string, w: number, cor: string): number {
  g.fillStyle = cor;
  g.strokeStyle = cor;
  g.lineJoin = "round";
  g.lineCap = "round";
  const sombra = () => {
    g.shadowColor = "rgba(0,0,0,.45)";
    g.shadowBlur = w * 0.04;
    g.shadowOffsetY = w * 0.015;
  };
  sombra();
  switch (id) {
    case "seta": {
      const h = w * 0.45;
      g.beginPath();
      g.moveTo(-w / 2, -h * 0.18);
      g.lineTo(w * 0.12, -h * 0.18);
      g.lineTo(w * 0.12, -h / 2);
      g.lineTo(w / 2, 0);
      g.lineTo(w * 0.12, h / 2);
      g.lineTo(w * 0.12, h * 0.18);
      g.lineTo(-w / 2, h * 0.18);
      g.closePath();
      g.fill();
      return h;
    }
    case "circulo": {
      const h = w * 0.7;
      g.lineWidth = w * 0.05;
      g.beginPath();
      g.ellipse(0, 0, w / 2 - g.lineWidth, h / 2 - g.lineWidth, -0.05, 0, Math.PI * 2);
      g.stroke();
      return h;
    }
    case "caixa": {
      const h = w * 0.6;
      g.lineWidth = w * 0.04;
      g.beginPath();
      g.roundRect(-w / 2 + g.lineWidth, -h / 2 + g.lineWidth, w - g.lineWidth * 2, h - g.lineWidth * 2, w * 0.06);
      g.stroke();
      return h;
    }
    case "sublinhado": {
      const h = w * 0.16;
      g.lineWidth = w * 0.06;
      g.beginPath();
      g.moveTo(-w / 2 + g.lineWidth, h * 0.1);
      g.quadraticCurveTo(0, -h * 0.4, w / 2 - g.lineWidth, h * 0.05);
      g.stroke();
      return h;
    }
    case "balao": {
      const h = w * 0.7;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h * 0.78, w * 0.12);
      g.moveTo(-w * 0.2, h * 0.27);
      g.lineTo(-w * 0.28, h / 2);
      g.lineTo(-w * 0.02, h * 0.27);
      g.fill();
      return h;
    }
    case "estrela": {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? w * 0.2 : w / 2, a = -Math.PI / 2 + (i * Math.PI) / 5;
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      return w;
    }
    case "check": {
      const h = w * 0.8;
      g.lineWidth = w * 0.14;
      g.beginPath();
      g.moveTo(-w * 0.38, 0);
      g.lineTo(-w * 0.1, h * 0.3);
      g.lineTo(w * 0.4, -h * 0.35);
      g.stroke();
      return h;
    }
    case "xis": {
      g.lineWidth = w * 0.14;
      g.beginPath();
      g.moveTo(-w * 0.35, -w * 0.35);
      g.lineTo(w * 0.35, w * 0.35);
      g.moveTo(w * 0.35, -w * 0.35);
      g.lineTo(-w * 0.35, w * 0.35);
      g.stroke();
      return w;
    }
    case "etiqueta": {
      const h = w * 0.32;
      g.beginPath();
      g.roundRect(-w / 2, -h / 2, w, h, h / 2);
      g.fill();
      return h;
    }
    case "coracao": {
      const h = w * 0.9;
      g.beginPath();
      g.moveTo(0, h * 0.42);
      g.bezierCurveTo(-w * 0.6, h * 0.02, -w * 0.45, -h * 0.55, 0, -h * 0.2);
      g.bezierCurveTo(w * 0.45, -h * 0.55, w * 0.6, h * 0.02, 0, h * 0.42);
      g.fill();
      return h;
    }
  }
  return w;
}

/** Desenha uma sobreposição (figurinha, forma, foto ou vídeo). Devolve o tamanho ocupado. */
function desenharCamada(g: Ctx2D, W: number, H: number, cm: Camada, t: number, im: Imagem): { w: number; h: number } {
  const dt = t - cm.inicio, ate = cm.fim - t;
  const ent = Math.max(0, Math.min(1, dt / 0.35)), sai = Math.max(0, Math.min(1, ate / 0.2));
  let alfa = cm.opacidade, escala = 1, rot = cm.rotacao;
  if (cm.animacao === "aparecer") alfa *= Math.min(ent, sai);
  if (cm.animacao === "zoom") {
    escala = 0.4 + 0.6 * (1 - Math.pow(1 - ent, 3));
    alfa *= sai;
  }
  if (cm.animacao === "pular") {
    escala = (ent < 1 ? 0.3 + 0.7 * ent + Math.sin(ent * Math.PI) * 0.25 : 1) * (1 + 0.06 * Math.abs(Math.sin(dt * Math.PI * 1.5)));
    alfa *= sai;
  }
  if (cm.animacao === "girar") {
    rot += (1 - ent) * -180;
    escala = 0.5 + 0.5 * ent;
    alfa *= sai;
  }
  const w = W * cm.largura;
  let h = w;
  if ((cm.tipo === "imagem" || cm.tipo === "video") && im) h = cm.mascara === "circulo" ? w : (w * im.h) / im.w;
  if (cm.tipo === "imagem" || cm.tipo === "video") {
    if (!im) return { w, h };
  }
  g.save();
  g.globalAlpha = Math.max(0, alfa);
  g.translate(cm.x * W, cm.y * H);
  g.rotate((rot * Math.PI) / 180);
  g.scale(escala, escala);
  if (cm.tipo === "figurinha") {
    g.font = `${Math.round(w * 0.85)}px ${FONTE_EMOJI}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = "rgba(0,0,0,.35)";
    g.shadowBlur = w * 0.05;
    g.fillText(cm.conteudo, 0, 0);
  } else if (cm.tipo === "forma") {
    h = desenharForma(g, cm.conteudo, w, cm.cor);
  } else if (im) {
    const fonte: CanvasImageSource = cm.chroma.ativo ? (aplicarChroma(cm.id, im, cm.chroma.cor, cm.chroma.tolerancia) as CanvasImageSource) : im.img;
    const fw = cm.chroma.ativo ? (fonte as Tela).width : im.w, fh = cm.chroma.ativo ? (fonte as Tela).height : im.h;
    const caminho = () => {
      g.beginPath();
      if (cm.mascara === "circulo") g.arc(0, 0, w / 2, 0, Math.PI * 2);
      else if (cm.mascara === "arredondado") g.roundRect(-w / 2, -h / 2, w, h, w * 0.08);
      else g.rect(-w / 2, -h / 2, w, h);
    };
    if (cm.borda && !cm.chroma.ativo) {
      g.save();
      g.shadowColor = "rgba(0,0,0,.5)";
      g.shadowBlur = w * 0.05;
      caminho();
      g.fillStyle = "#fff";
      g.fill();
      g.restore();
    }
    g.save();
    if (cm.mascara !== "nenhuma") {
      caminho();
      g.clip();
    }
    // Recorta pelo centro quando a máscara é redonda (quadrado).
    if (cm.mascara === "circulo") {
      const lado = Math.min(fw, fh);
      g.drawImage(fonte, (fw - lado) / 2, (fh - lado) / 2, lado, lado, -w / 2, -h / 2, w, h);
    } else g.drawImage(fonte, -w / 2, -h / 2, w, h);
    g.restore();
    if (cm.borda && !cm.chroma.ativo) {
      g.lineWidth = Math.max(2, W * 0.008);
      g.strokeStyle = "#fff";
      caminho();
      g.stroke();
    }
  }
  g.restore();
  return { w: w * escala, h: h * escala };
}

/** Desenha o quadro do instante t. Devolve as caixas de textos e sobreposições (para arrastar na prévia). */
export function desenharQuadro(
  g: Ctx2D,
  W: number,
  H: number,
  p: Projeto,
  t: number,
  n: NoTempo | null,
  imagem: Imagem,
  extras: {
    blocos: BlocoLegenda[];
    logo: ImageBitmap | HTMLImageElement | null;
    selecionado?: string | null;
    /** Último quadro do clipe anterior (para as transições). */
    anterior?: Imagem;
    /** Quadro atual de cada sobreposição de foto/vídeo. */
    camadas?: Record<string, Imagem>;
  },
): Caixa[] {
  g.save();
  g.fillStyle = p.fundo || "#000";
  g.fillRect(0, 0, W, H);
  if (n) {
    const tr = transicaoEm(p, n);
    if (tr && extras.anterior) {
      const ant = tr.anterior, img = extras.anterior;
      desenharTransicao(g, W, H, tr.tipo, tr.k, () => desenharClipe(g, W, H, ant, img, duracaoClipe(ant)), () => desenharClipe(g, W, H, n.clipe, imagem, n.local));
    } else desenharClipe(g, W, H, n.clipe, imagem, n.local);
  }
  const escuro = escurecimento(n);
  if (escuro > 0) {
    g.fillStyle = `rgba(0,0,0,${escuro})`;
    g.fillRect(0, 0, W, H);
  }
  g.restore();

  const caixas: Caixa[] = [];
  const marcar = (c: Caixa) => {
    caixas.push(c);
    if (extras.selecionado !== c.id) return;
    g.save();
    g.strokeStyle = "#a78bfa";
    g.lineWidth = Math.max(2, W / 360);
    g.setLineDash([W / 90, W / 120]);
    g.strokeRect(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
    g.restore();
  };

  // Sobreposições (na ordem em que foram colocadas)
  for (const cm of p.camadas ?? []) {
    if (t < cm.inicio || t > cm.fim) continue;
    const { w, h } = desenharCamada(g, W, H, cm, t, extras.camadas?.[cm.id] ?? null);
    marcar({ id: cm.id, tipo: "camada", x0: cm.x * W - w / 2, y0: cm.y * H - h / 2, x1: cm.x * W + w / 2, y1: cm.y * H + h / 2 });
  }

  // Legendas automáticas
  const L = p.legendas;
  if (L.ativo) {
    const b = extras.blocos.find((x) => t >= x.inicio - 0.05 && t <= x.fim + 0.15);
    if (b) {
      const fonte = Math.round(W * ({ p: 0.045, m: 0.058, g: 0.072 }[L.tamanho] ?? 0.058));
      g.font = `800 ${fonte}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
      g.textAlign = "left";
      g.textBaseline = "middle";
      const ps = b.palavras.map((w) => ({ ...w, texto: L.maiusculas ? w.texto.toUpperCase() : w.texto }));
      const espaco = g.measureText(" ").width;
      const linhas: (typeof ps)[] = [[]];
      let largura = 0;
      for (const w of ps) {
        const lw = g.measureText(w.texto).width;
        if (largura + lw > W * 0.84 && linhas[linhas.length - 1].length) {
          linhas.push([]);
          largura = 0;
        }
        linhas[linhas.length - 1].push(w);
        largura += lw + espaco;
      }
      const yBase = L.posicao === "topo" ? H * 0.16 : L.posicao === "meio" ? H * 0.5 : H * 0.78;
      linhas.forEach((linha, i) => {
        const wLinha = linha.reduce((s, w) => s + g.measureText(w.texto).width, 0) + espaco * (linha.length - 1);
        let x = (W - wLinha) / 2;
        const y = yBase + (i - (linhas.length - 1) / 2) * fonte * 1.25;
        if (L.fundo) {
          g.fillStyle = "rgba(0,0,0,.65)";
          g.beginPath();
          g.roundRect(x - fonte * 0.35, y - fonte * 0.68, wLinha + fonte * 0.7, fonte * 1.36, fonte * 0.3);
          g.fill();
        }
        for (const w of linha) {
          if (!L.fundo) {
            g.lineWidth = fonte * 0.16;
            g.strokeStyle = "rgba(0,0,0,.85)";
            g.lineJoin = "round";
            g.strokeText(w.texto, x, y);
          }
          g.fillStyle = t >= w.inicio && t <= w.fim + 0.05 ? L.destaque : L.cor;
          g.fillText(w.texto, x, y);
          x += g.measureText(w.texto).width + espaco;
        }
      });
    }
  }

  // Textos na tela
  for (const tx of p.textos) {
    if (t < tx.inicio || t > tx.fim || !tx.texto.trim()) continue;
    const dt = t - tx.inicio, ate = tx.fim - t;
    const anim = Math.min(1, dt / 0.3, ate / 0.2);
    const px = W * tx.tamanho;
    g.save();
    g.font = fonteCss(tx.fonte, px);
    g.textAlign = "center";
    g.textBaseline = "middle";
    const linhas = tx.texto.split("\n");
    const larg = Math.max(...linhas.map((l) => g.measureText(l).width));
    const alt = linhas.length * px * 1.2;
    let cx = tx.x * W, cy = tx.y * H;
    if (tx.animacao !== "nenhuma") g.globalAlpha = Math.max(0, anim);
    if (tx.animacao === "subir") cy += (1 - Math.max(0, anim)) * px;
    if (tx.animacao === "zoom") {
      const s = 0.6 + 0.4 * Math.max(0, anim);
      g.translate(cx, cy);
      g.scale(s, s);
      cx = 0;
      cy = 0;
    }
    if (tx.fundo === "caixa") {
      g.fillStyle = tx.corFundo;
      g.beginPath();
      g.roundRect(cx - larg / 2 - px * 0.45, cy - alt / 2 - px * 0.25, larg + px * 0.9, alt + px * 0.5, px * 0.35);
      g.fill();
    }
    linhas.forEach((l, i) => {
      const y = cy + (i - (linhas.length - 1) / 2) * px * 1.2;
      if (tx.fundo === "contorno") {
        g.lineWidth = px * 0.18;
        g.strokeStyle = tx.corFundo;
        g.lineJoin = "round";
        g.strokeText(l, cx, y);
      }
      g.fillStyle = tx.cor;
      g.fillText(l, cx, y);
    });
    g.restore();
    marcar({ id: tx.id, tipo: "texto", x0: tx.x * W - larg / 2 - px * 0.45, y0: tx.y * H - alt / 2 - px * 0.25, x1: tx.x * W + larg / 2 + px * 0.45, y1: tx.y * H + alt / 2 + px * 0.25 });
  }

  // Logo
  const logo = extras.logo;
  if (p.logo.ativo && logo && logo.width > 0) {
    const lw = W * 0.14, lh = (logo.height / logo.width) * lw, m = W * 0.04;
    const x = p.logo.posicao.endsWith("direita") ? W - lw - m : m;
    const y = p.logo.posicao.startsWith("topo") ? m : H - lh - m;
    g.globalAlpha = 0.92;
    g.drawImage(logo, x, y, lw, lh);
    g.globalAlpha = 1;
  }
  return caixas;
}

// ---------------- Exportação ----------------

export class SemSuporte extends Error {}

type OpcoesExportar = {
  lerBlob: (id: string) => Promise<Blob | undefined>;
  logo?: Blob | null;
  qualidade?: "1080" | "720";
  aoProgresso?: (p: number) => void;
};

/** Lê o som de um trecho de um arquivo (vídeo ou áudio) como AudioBuffer. */
async function trechoDeAudio(blob: Blob, de: number, ate: number): Promise<AudioBuffer | null> {
  const mb = await import("mediabunny");
  try {
    const input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
    const at = await input.getPrimaryAudioTrack();
    if (!at) return null;
    if (await at.canDecode()) {
      const pedacos: AudioBuffer[] = [];
      for await (const s of new mb.AudioBufferSink(at).buffers(de, ate)) {
        const ini = Math.max(de, s.timestamp), fim = Math.min(ate, s.timestamp + s.duration);
        if (fim <= ini) continue;
        const taxa = s.buffer.sampleRate;
        const a = Math.round((ini - s.timestamp) * taxa), b = Math.min(s.buffer.length, Math.round((fim - s.timestamp) * taxa));
        if (b <= a) continue;
        const pd = new AudioBuffer({ length: b - a, numberOfChannels: Math.min(2, s.buffer.numberOfChannels), sampleRate: taxa });
        for (let ch = 0; ch < pd.numberOfChannels; ch++) pd.copyToChannel(s.buffer.getChannelData(ch).subarray(a, b), ch);
        pedacos.push(pd);
      }
      if (!pedacos.length) return null;
      const taxa = pedacos[0].sampleRate, canais = Math.max(...pedacos.map((x) => x.numberOfChannels));
      const total = new AudioBuffer({ length: pedacos.reduce((s, x) => s + x.length, 0), numberOfChannels: canais, sampleRate: taxa });
      let pos = 0;
      for (const x of pedacos) {
        for (let ch = 0; ch < canais; ch++) total.copyToChannel(x.getChannelData(Math.min(ch, x.numberOfChannels - 1)), ch, pos);
        pos += x.length;
      }
      return total;
    }
  } catch {
    /* tenta pelo navegador */
  }
  // Plano B: o próprio navegador decodifica o arquivo inteiro.
  const ctx = new OfflineAudioContext(2, 1, 48000);
  const tudo = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => null);
  if (!tudo) return null;
  const a = Math.round(de * tudo.sampleRate), b = Math.min(tudo.length, Math.round(ate * tudo.sampleRate));
  if (b <= a) return null;
  const r = new AudioBuffer({ length: b - a, numberOfChannels: tudo.numberOfChannels, sampleRate: tudo.sampleRate });
  for (let ch = 0; ch < tudo.numberOfChannels; ch++) r.copyToChannel(tudo.getChannelData(ch).subarray(a, b), ch);
  return r;
}

/** Mistura o som dos clipes e das músicas numa trilha só, já com volumes, velocidades e fades. */
export async function mixarAudio(p: Projeto, blobs: Map<string, Blob>): Promise<AudioBuffer | null> {
  const total = duracaoTotal(p);
  if (total <= 0) return null;
  const taxa = 48000;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * taxa), taxa);
  let algum = false;
  const ini = inicios(p);
  for (let i = 0; i < p.clipes.length; i++) {
    const c = p.clipes[i];
    if (c.tipo !== "video" || c.volume <= 0) continue;
    const blob = blobs.get(c.fonte);
    if (!blob) continue;
    const buf = await trechoDeAudio(blob, c.inicio, c.fim);
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = c.velocidade;
    const ganho = ctx.createGain();
    const d = duracaoClipe(c), f = duracaoFade(c), t0 = ini[i];
    ganho.gain.setValueAtTime(c.entrada === "fade" ? 0 : c.volume, t0);
    if (c.entrada === "fade") ganho.gain.linearRampToValueAtTime(c.volume, t0 + f);
    if (c.saida === "fade") {
      ganho.gain.setValueAtTime(c.volume, t0 + d - f);
      ganho.gain.linearRampToValueAtTime(0, t0 + d);
    }
    src.connect(ganho).connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + d);
    algum = true;
  }
  for (const fx of p.faixas) {
    if (fx.volume <= 0 || fx.naLinha >= total) continue;
    const blob = blobs.get(fx.fonte);
    if (!blob) continue;
    const buf = await trechoDeAudio(blob, fx.inicio, fx.fim);
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const ganho = ctx.createGain();
    const t0 = fx.naLinha, fim = Math.min(total, fx.naLinha + duracaoFaixa(fx));
    ganho.gain.setValueAtTime(fx.fadeIn > 0 ? 0 : fx.volume, t0);
    if (fx.fadeIn > 0) ganho.gain.linearRampToValueAtTime(fx.volume, t0 + fx.fadeIn);
    if (fx.fadeOut > 0) {
      ganho.gain.setValueAtTime(fx.volume, Math.max(t0, fim - fx.fadeOut));
      ganho.gain.linearRampToValueAtTime(0, fim);
    }
    src.connect(ganho).connect(ctx.destination);
    src.start(t0);
    src.stop(fim);
    algum = true;
  }
  for (const cm of p.camadas ?? []) {
    if (cm.tipo !== "video" || cm.volume <= 0 || cm.inicio >= total) continue;
    const blob = blobs.get(cm.conteudo);
    if (!blob) continue;
    const buf = await trechoDeAudio(blob, cm.inicioFonte, cm.inicioFonte + (cm.fim - cm.inicio));
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const ganho = ctx.createGain();
    ganho.gain.value = cm.volume;
    src.connect(ganho).connect(ctx.destination);
    src.start(cm.inicio);
    src.stop(Math.min(total, cm.fim));
    algum = true;
  }
  return algum ? ctx.startRendering() : null;
}

/** Tamanho final do vídeo (720p deixa a exportação mais leve). */
export function tamanhoDeSaida(p: Projeto, qualidade: "1080" | "720" = "1080"): [number, number] {
  const [W, H] = TAMANHOS[p.formato];
  if (qualidade === "1080") return [W, H];
  return [Math.round((W * 2) / 3 / 2) * 2, Math.round((H * 2) / 3 / 2) * 2];
}

/**
 * Exporta o projeto em MP4 quadro a quadro: cada quadro exato dos clipes, com textos, legendas e logo,
 * e o som mixado. Não depende de tocar o vídeo, então não perde quadros nem trava.
 */
export async function exportarProjeto(p: Projeto, op: OpcoesExportar): Promise<{ blob: Blob; mime: string; duracao: number }> {
  if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined") throw new SemSuporte("sem WebCodecs");
  if (!p.clipes.length) throw new Error("Coloque pelo menos um vídeo ou foto na linha do tempo.");
  const mb = await import("mediabunny");
  const [W, H] = tamanhoDeSaida(p, op.qualidade);
  if (!(await mb.canEncodeVideo("avc", { width: W, height: H }))) throw new SemSuporte("não codifica H.264");

  const blobs = new Map<string, Blob>();
  const fontesCamadas = (p.camadas ?? []).filter((c) => c.tipo === "imagem" || c.tipo === "video").map((c) => c.conteudo);
  for (const id of new Set([...p.clipes.map((c) => c.fonte), ...p.faixas.map((f) => f.fonte), ...fontesCamadas])) {
    const b = await op.lerBlob(id);
    if (b) blobs.set(id, b);
  }
  op.aoProgresso?.(0.02);
  const som = await mixarAudio(p, blobs);
  const codecAudio = som ? ((await mb.canEncodeAudio("aac")) ? "aac" : (await mb.canEncodeAudio("opus")) ? "opus" : null) : null;
  if (som && !codecAudio) throw new SemSuporte("não codifica áudio");
  op.aoProgresso?.(0.06);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  const logo = op.logo && p.logo.ativo ? await createImageBitmap(op.logo) : null;
  const blocos = blocosDeLegenda(palavrasNaLinha(p));
  const fps = 30;
  const total = duracaoTotal(p);

  const output = new mb.Output({ format: new mb.Mp4OutputFormat(), target: new mb.BufferTarget() });
  const video = new mb.CanvasSource(canvas, { codec: "avc", bitrate: mb.QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });
  const audio = som && codecAudio ? new mb.AudioBufferSource({ codec: codecAudio, bitrate: mb.QUALITY_HIGH }) : null;
  if (audio) output.addAudioTrack(audio);
  await output.start();

  // O som entra em pedaços de 1 s, acompanhando os quadros.
  let posSom = 0;
  async function somAte(t: number) {
    if (!som || !audio) return;
    while (posSom < som.length && posSom / som.sampleRate < t) {
      const n = Math.min(som.sampleRate, som.length - posSom);
      const pd = new AudioBuffer({ length: n, numberOfChannels: som.numberOfChannels, sampleRate: som.sampleRate });
      for (let ch = 0; ch < som.numberOfChannels; ch++) pd.copyToChannel(som.getChannelData(ch).subarray(posSom, posSom + n), ch);
      await audio.add(pd);
      posSom += n;
    }
  }

  const ini = inicios(p);
  const entradas = new Map<string, InstanceType<typeof mb.Input>>();
  const fotos = new Map<string, ImageBitmap>();
  const entrada = (id: string, blob: Blob) => {
    let input = entradas.get(id);
    if (!input) {
      input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
      entradas.set(id, input);
    }
    return input;
  };
  const foto = async (id: string, blob: Blob) => {
    let f = fotos.get(id);
    if (!f) {
      f = await createImageBitmap(blob);
      fotos.set(id, f);
    }
    return f;
  };

  // Sobreposições de vídeo: cada uma lê os próprios quadros, em ordem, junto com o vídeo principal.
  type Leitor = { it: AsyncIterator<{ canvas: HTMLCanvasElement | OffscreenCanvas } | null> | null; ultimo: Imagem };
  const leitores = new Map<string, Leitor>();
  async function imagensDasCamadas(q: number): Promise<Record<string, Imagem>> {
    const r: Record<string, Imagem> = {};
    const t = q / fps;
    for (const cm of p.camadas ?? []) {
      if ((cm.tipo !== "imagem" && cm.tipo !== "video") || t < cm.inicio || t > cm.fim) continue;
      const blob = blobs.get(cm.conteudo);
      if (!blob) continue;
      if (cm.tipo === "imagem") {
        const f = await foto(cm.conteudo, blob);
        r[cm.id] = { img: f, w: f.width, h: f.height };
        continue;
      }
      let l = leitores.get(cm.id);
      if (!l) {
        l = { it: null, ultimo: null };
        leitores.set(cm.id, l);
        const vt = await entrada(cm.conteudo, blob).getPrimaryVideoTrack();
        if (vt && (await vt.canDecode())) {
          const qb = Math.round(Math.min(cm.fim, total) * fps);
          const limite = Math.max(0, (cm.duracaoFonte || 1e9) - 0.02);
          const tempos = Array.from({ length: Math.max(1, qb - q + 1) }, (_, k) => Math.min(limite, cm.inicioFonte + (q + k) / fps - cm.inicio));
          const larg = Math.max(2, Math.min(vt.displayWidth, Math.round((W * cm.largura * 1.25) / 2) * 2));
          l.it = new mb.CanvasSink(vt, { width: larg, poolSize: 2 }).canvasesAtTimestamps(tempos)[Symbol.asyncIterator]();
        }
      }
      if (l.it) {
        const nx = await l.it.next();
        if (!nx.done && nx.value) l.ultimo = { img: nx.value.canvas, w: nx.value.canvas.width, h: nx.value.canvas.height };
      }
      r[cm.id] = l.ultimo;
    }
    return r;
  }

  // Último quadro do clipe anterior, guardado para as transições.
  const telaAnterior = document.createElement("canvas");
  let anterior: Imagem = null;
  const guardarAnterior = (im: Imagem) => {
    if (!im) return (anterior = null);
    telaAnterior.width = im.w;
    telaAnterior.height = im.h;
    telaAnterior.getContext("2d")!.drawImage(im.img, 0, 0, im.w, im.h);
    anterior = { img: telaAnterior, w: im.w, h: im.h };
  };
  let quadro = 0;
  try {
    for (let i = 0; i < p.clipes.length; i++) {
      const c = p.clipes[i];
      const blob = blobs.get(c.fonte);
      const nQuadros = Math.max(1, Math.round(((ini[i] + duracaoClipe(c)) * fps)) - Math.round(ini[i] * fps));
      const tempos = Array.from({ length: nQuadros }, (_, k) => c.inicio + (k / fps) * c.velocidade);
      const anteriorDoClipe = anterior;
      let ultimoDoClipe: Imagem = null;
      const desenhar = async (imagem: Imagem, k: number) => {
        const t = quadro / fps;
        ultimoDoClipe = imagem;
        const n: NoTempo = { clipe: c, indice: i, inicio: ini[i], local: Math.min(duracaoClipe(c), t - ini[i]), tFonte: tempos[k] };
        const camadas = await imagensDasCamadas(quadro);
        desenharQuadro(g, W, H, p, t, n, imagem, { blocos, logo, anterior: anteriorDoClipe, camadas });
        await video.add(t, 1 / fps);
        quadro++;
        if (quadro % 15 === 0) {
          await somAte(t + 1);
          op.aoProgresso?.(0.06 + 0.93 * Math.min(1, t / Math.max(0.1, total)));
        }
      };
      if (c.tipo === "imagem") {
        const f = blob ? await foto(c.fonte, blob) : null;
        for (let k = 0; k < nQuadros; k++) await desenhar(f ? { img: f, w: f.width, h: f.height } : null, k);
        guardarAnterior(ultimoDoClipe);
        continue;
      }
      if (!blob) {
        for (let k = 0; k < nQuadros; k++) await desenhar(null, k);
        guardarAnterior(null);
        continue;
      }
      const vt = await entrada(c.fonte, blob).getPrimaryVideoTrack();
      if (!vt || !(await vt.canDecode())) throw new SemSuporte("não decodifica o vídeo");
      // Lê os quadros já no tamanho em que vão aparecer (mais rápido e com a rotação do celular aplicada).
      const s = (c.encaixe === "caber" ? Math.min(W / vt.displayWidth, H / vt.displayHeight) : Math.max(W / vt.displayWidth, H / vt.displayHeight)) * c.zoom;
      const larg = Math.max(2, Math.min(4096, Math.round((vt.displayWidth * Math.min(1, s)) / 2) * 2));
      const sink = new mb.CanvasSink(vt, { width: larg, poolSize: 2 });
      let k = 0;
      let ultimo: Imagem = null;
      for await (const q of sink.canvasesAtTimestamps(tempos)) {
        if (q) ultimo = { img: q.canvas, w: q.canvas.width, h: q.canvas.height };
        await desenhar(ultimo, k++);
      }
      guardarAnterior(ultimoDoClipe);
    }
    await somAte(total + 1);
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    logo?.close();
    fotos.forEach((f) => f.close());
  }
  const buffer = (output.target as InstanceType<typeof mb.BufferTarget>).buffer!;
  op.aoProgresso?.(1);
  return { blob: new Blob([buffer], { type: "video/mp4" }), mime: "video/mp4", duracao: quadro / fps };
}
