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
};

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
    entrada: "nenhuma", saida: "nenhuma",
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

export type Selecao = { tipo: "clipe" | "texto" | "faixa"; id: string } | null;

/** Divide (✂) o item selecionado — ou o clipe sob a agulha — no instante t. */
export function dividir(p: Projeto, t: number, sel: Selecao): { projeto: Projeto; novo: Selecao } | null {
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
export type Caixa = { id: string; x0: number; y0: number; x1: number; y1: number };
type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const FONTES: Record<TextoNaTela["fonte"], string> = {
  padrao: `700 SIZEpx system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`,
  forte: `900 SIZEpx "Arial Black", "Helvetica Neue", system-ui, sans-serif`,
  serifa: `700 SIZEpx Georgia, "Times New Roman", serif`,
  mono: `700 SIZEpx "Courier New", ui-monospace, monospace`,
};
const fonteCss = (f: TextoNaTela["fonte"], px: number) => FONTES[f].replace("SIZE", String(Math.round(px)));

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

/** Desenha o quadro do instante t: imagem do clipe, textos, legendas e logo. Devolve as caixas dos textos (para arrastar). */
export function desenharQuadro(
  g: Ctx2D,
  W: number,
  H: number,
  p: Projeto,
  t: number,
  n: NoTempo | null,
  imagem: Imagem,
  extras: { blocos: BlocoLegenda[]; logo: ImageBitmap | HTMLImageElement | null; selecionado?: string | null },
): Caixa[] {
  g.save();
  g.fillStyle = p.fundo || "#000";
  g.fillRect(0, 0, W, H);
  if (n && imagem && imagem.w > 0 && imagem.h > 0) {
    const c = n.clipe;
    const base = c.encaixe === "caber" ? Math.min(W / imagem.w, H / imagem.h) : Math.max(W / imagem.w, H / imagem.h);
    const s = base * c.zoom;
    const w = imagem.w * s, h = imagem.h * s;
    const x = (W - w) / 2 + (c.posX * W) / 2, y = (H - h) / 2 + (c.posY * H) / 2;
    const filtro = c.brilho !== 100 || c.contraste !== 100 || c.saturacao !== 100;
    if (filtro && "filter" in g) g.filter = `brightness(${c.brilho}%) contrast(${c.contraste}%) saturate(${c.saturacao}%)`;
    g.drawImage(imagem.img, x, y, w, h);
    if (filtro && "filter" in g) g.filter = "none";
  }
  const escuro = escurecimento(n);
  if (escuro > 0) {
    g.fillStyle = `rgba(0,0,0,${escuro})`;
    g.fillRect(0, 0, W, H);
  }
  g.restore();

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
  const caixas: Caixa[] = [];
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
    const caixa = { id: tx.id, x0: tx.x * W - larg / 2 - px * 0.45, y0: tx.y * H - alt / 2 - px * 0.25, x1: tx.x * W + larg / 2 + px * 0.45, y1: tx.y * H + alt / 2 + px * 0.25 };
    caixas.push(caixa);
    if (extras.selecionado === tx.id) {
      g.save();
      g.strokeStyle = "#a78bfa";
      g.lineWidth = Math.max(2, W / 360);
      g.setLineDash([W / 90, W / 120]);
      g.strokeRect(caixa.x0, caixa.y0, caixa.x1 - caixa.x0, caixa.y1 - caixa.y0);
      g.restore();
    }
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
  for (const id of new Set([...p.clipes.map((c) => c.fonte), ...p.faixas.map((f) => f.fonte)])) {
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
  let quadro = 0;
  try {
    for (let i = 0; i < p.clipes.length; i++) {
      const c = p.clipes[i];
      const blob = blobs.get(c.fonte);
      const nQuadros = Math.max(1, Math.round(((ini[i] + duracaoClipe(c)) * fps)) - Math.round(ini[i] * fps));
      const tempos = Array.from({ length: nQuadros }, (_, k) => c.inicio + (k / fps) * c.velocidade);
      const desenhar = async (imagem: Imagem, k: number) => {
        const t = (quadro) / fps;
        const n: NoTempo = { clipe: c, indice: i, inicio: ini[i], local: Math.min(duracaoClipe(c), t - ini[i]), tFonte: tempos[k] };
        desenharQuadro(g, W, H, p, t, n, imagem, { blocos, logo });
        await video.add(t, 1 / fps);
        quadro++;
        if (quadro % 15 === 0) {
          await somAte(t + 1);
          op.aoProgresso?.(0.06 + 0.93 * Math.min(1, t / Math.max(0.1, total)));
        }
      };
      if (c.tipo === "imagem") {
        let foto = fotos.get(c.fonte);
        if (!foto && blob) {
          foto = await createImageBitmap(blob);
          fotos.set(c.fonte, foto);
        }
        for (let k = 0; k < nQuadros; k++) await desenhar(foto ? { img: foto, w: foto.width, h: foto.height } : null, k);
        continue;
      }
      if (!blob) {
        for (let k = 0; k < nQuadros; k++) await desenhar(null, k);
        continue;
      }
      let input = entradas.get(c.fonte);
      if (!input) {
        input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
        entradas.set(c.fonte, input);
      }
      const vt = await input.getPrimaryVideoTrack();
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
