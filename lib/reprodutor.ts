"use client";

import {
  blocosDeLegenda,
  clipeEm,
  desenharQuadro,
  duracaoFaixa,
  duracaoTotal,
  escurecimento,
  palavrasNaLinha,
  TAMANHOS,
  type BlocoLegenda,
  type Caixa,
  type Imagem,
  type Projeto,
} from "./timeline";

type Fonte = { tipo: "video"; el: HTMLVideoElement } | { tipo: "imagem"; el: HTMLImageElement } | { tipo: "audio"; el: HTMLAudioElement };

/**
 * Prévia ao vivo do projeto: toca os clipes na ordem, com som, textos e legendas, num canvas.
 * Também serve de plano B para exportar (grava a reprodução) em navegadores sem WebCodecs.
 */
export class Reprodutor {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private W = 540;
  private H = 960;
  private escala = 0.5;
  private projeto: Projeto | null = null;
  private blocos: BlocoLegenda[] = [];
  private fontes = new Map<string, Fonte>();
  private urls: string[] = [];
  private faixasEl = new Map<string, HTMLAudioElement>();
  private ctx: AudioContext | null = null;
  private mestre: GainNode | null = null;
  private ganhos = new Map<HTMLMediaElement, GainNode>();
  private logo: HTMLImageElement | null = null;
  private quadroPedido = 0;
  private relogio = 0;
  private base = 0;
  t = 0;
  tocando = false;
  selecionado: string | null = null;
  caixas: Caixa[] = [];
  aoTempo?: (t: number) => void;
  aoParar?: () => void;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.g = this.canvas.getContext("2d")!;
  }

  /** Carrega um arquivo (vídeo, foto ou áudio) para a prévia. */
  adicionarFonte(id: string, blob: Blob, tipo: "video" | "imagem" | "audio") {
    if (this.fontes.has(id)) return;
    const url = URL.createObjectURL(blob);
    this.urls.push(url);
    if (tipo === "imagem") {
      const el = new Image();
      el.onload = () => this.desenhar();
      el.src = url;
      this.fontes.set(id, { tipo, el });
      return;
    }
    const el = document.createElement(tipo === "video" ? "video" : "audio") as HTMLVideoElement;
    el.src = url;
    el.preload = "auto";
    el.playsInline = true;
    el.crossOrigin = "anonymous";
    el.addEventListener("seeked", () => !this.tocando && this.desenhar());
    el.addEventListener("loadeddata", () => !this.tocando && this.desenhar());
    this.fontes.set(id, tipo === "video" ? { tipo, el } : { tipo: "audio", el });
    this.ligarSom(el);
  }

  temFonte(id: string) {
    return this.fontes.has(id);
  }

  definirLogo(blob: Blob | null) {
    if (!blob) {
      this.logo = null;
      return;
    }
    const el = new Image();
    const url = URL.createObjectURL(blob);
    this.urls.push(url);
    el.onload = () => this.desenhar();
    el.src = url;
    this.logo = el;
  }

  definirProjeto(p: Projeto) {
    const mudouFormato = !this.projeto || this.projeto.formato !== p.formato;
    this.projeto = p;
    this.blocos = blocosDeLegenda(palavrasNaLinha(p));
    if (mudouFormato) this.redimensionar();
    // Uma faixa de música = um elemento de áudio (a mesma música pode aparecer duas vezes).
    for (const f of p.faixas) {
      if (this.faixasEl.has(f.id)) continue;
      const fonte = this.fontes.get(f.fonte);
      if (!fonte || fonte.tipo === "imagem") continue;
      const el = document.createElement("audio");
      el.src = fonte.el.src;
      el.preload = "auto";
      this.faixasEl.set(f.id, el);
      this.ligarSom(el);
    }
    const t = Math.min(this.t, duracaoTotal(p));
    if (t !== this.t) this.t = t;
    if (!this.tocando) this.irPara(this.t);
  }

  private redimensionar() {
    if (!this.projeto) return;
    const [W, H] = TAMANHOS[this.projeto.formato];
    this.W = Math.round(W * this.escala);
    this.H = Math.round(H * this.escala);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
  }

  /** Som passa pelo Web Audio (volume acima de 100% e gravação). */
  private ligarSom(el: HTMLMediaElement) {
    if (!this.ctx || !this.mestre || this.ganhos.has(el)) return;
    const g = this.ctx.createGain();
    this.ctx.createMediaElementSource(el).connect(g).connect(this.mestre);
    this.ganhos.set(el, g);
  }

  private iniciarSom() {
    if (this.ctx) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.mestre = this.ctx.createGain();
    this.mestre.connect(this.ctx.destination);
    for (const f of this.fontes.values()) if (f.tipo !== "imagem") this.ligarSom(f.el);
    for (const el of this.faixasEl.values()) this.ligarSom(el);
  }

  private volume(el: HTMLMediaElement, v: number) {
    const g = this.ganhos.get(el);
    if (g) g.gain.value = v;
    else el.volume = Math.max(0, Math.min(1, v));
  }

  /** Vai para o instante t (arrastar a agulha). */
  irPara(t: number) {
    if (!this.projeto) return;
    this.t = Math.max(0, Math.min(t, duracaoTotal(this.projeto)));
    if (this.tocando) {
      this.base = this.t;
      this.relogio = performance.now();
      for (const f of this.fontes.values()) if (f.tipo === "video") f.el.pause();
      for (const el of this.faixasEl.values()) el.pause();
      return;
    }
    const n = clipeEm(this.projeto, this.t);
    if (n?.clipe.tipo === "video") {
      const f = this.fontes.get(n.clipe.fonte);
      if (f?.tipo === "video" && Math.abs(f.el.currentTime - n.tFonte) > 0.01) f.el.currentTime = n.tFonte;
    }
    this.desenhar();
    this.aoTempo?.(this.t);
  }

  tocar() {
    if (!this.projeto || this.tocando) return;
    this.iniciarSom();
    void this.ctx?.resume();
    if (this.t >= duracaoTotal(this.projeto) - 0.05) this.t = 0;
    this.tocando = true;
    this.base = this.t;
    this.relogio = performance.now();
    this.quadro();
  }

  pausar() {
    if (!this.tocando) return;
    this.tocando = false;
    cancelAnimationFrame(this.quadroPedido);
    for (const f of this.fontes.values()) if (f.tipo !== "imagem") f.el.pause();
    for (const el of this.faixasEl.values()) el.pause();
    this.irPara(this.t);
    this.aoParar?.();
  }

  private quadro = () => {
    if (!this.tocando || !this.projeto) return;
    const p = this.projeto;
    const total = duracaoTotal(p);
    this.t = this.base + (performance.now() - this.relogio) / 1000;
    if (this.t >= total) {
      this.t = total;
      this.pausar();
      return;
    }
    const n = clipeEm(p, this.t);
    const atual = n?.clipe.tipo === "video" ? this.fontes.get(n.clipe.fonte) : null;
    for (const f of this.fontes.values()) if (f.tipo === "video" && f !== atual && !f.el.paused) f.el.pause();
    if (n && atual?.tipo === "video") {
      const el = atual.el;
      if (el.playbackRate !== n.clipe.velocidade) el.playbackRate = n.clipe.velocidade;
      const fade = 1 - escurecimento(n);
      this.volume(el, n.clipe.volume * fade);
      if (el.paused) {
        el.currentTime = n.tFonte;
        void el.play().catch(() => {});
      } else if (!el.seeking && Math.abs(el.currentTime - n.tFonte) > 0.3) {
        el.currentTime = n.tFonte;
      }
    }
    for (const f of p.faixas) {
      const el = this.faixasEl.get(f.id);
      if (!el) continue;
      const local = this.t - f.naLinha, dur = duracaoFaixa(f);
      if (local < 0 || local >= dur) {
        if (!el.paused) el.pause();
        continue;
      }
      let v = f.volume;
      if (f.fadeIn > 0 && local < f.fadeIn) v *= local / f.fadeIn;
      const fimReal = Math.min(dur, total - f.naLinha);
      if (f.fadeOut > 0 && local > fimReal - f.fadeOut) v *= Math.max(0, (fimReal - local) / f.fadeOut);
      this.volume(el, v);
      const esperado = f.inicio + local;
      if (el.paused) {
        el.currentTime = esperado;
        void el.play().catch(() => {});
      } else if (!el.seeking && Math.abs(el.currentTime - esperado) > 0.3) el.currentTime = esperado;
    }
    this.desenhar();
    this.aoTempo?.(this.t);
    this.quadroPedido = requestAnimationFrame(this.quadro);
  };

  desenhar() {
    const p = this.projeto;
    if (!p) return;
    const n = clipeEm(p, this.t);
    let imagem: Imagem = null;
    if (n) {
      const f = this.fontes.get(n.clipe.fonte);
      if (f?.tipo === "video" && f.el.readyState >= 2) imagem = { img: f.el, w: f.el.videoWidth, h: f.el.videoHeight };
      if (f?.tipo === "imagem" && f.el.complete && f.el.naturalWidth) imagem = { img: f.el, w: f.el.naturalWidth, h: f.el.naturalHeight };
    }
    this.caixas = desenharQuadro(this.g, this.W, this.H, p, this.t, n, imagem, { blocos: this.blocos, logo: this.logo, selecionado: this.tocando ? null : this.selecionado });
  }

  /** Texto clicado na prévia (coordenadas de 0 a 1). */
  textoEm(x: number, y: number) {
    const px = x * this.W, py = y * this.H;
    return [...this.caixas].reverse().find((c) => px >= c.x0 && px <= c.x1 && py >= c.y0 && py <= c.y1)?.id ?? null;
  }

  /** Plano B de exportação: grava a reprodução em tempo real (navegadores sem WebCodecs). */
  async gravar(aoProgresso?: (p: number) => void): Promise<{ blob: Blob; mime: string; duracao: number }> {
    if (!this.projeto) throw new Error("Nada para gravar.");
    this.pausar();
    this.iniciarSom();
    await this.ctx!.resume();
    const escalaAntes = this.escala;
    this.escala = 1;
    this.redimensionar();
    const destino = this.ctx!.createMediaStreamDestination();
    this.mestre!.connect(destino);
    const tipos = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
    const mime = tipos.find((t) => MediaRecorder.isTypeSupported(t)) ?? "video/webm";
    const fluxo = new MediaStream([...this.canvas.captureStream(30).getVideoTracks(), ...destino.stream.getAudioTracks()]);
    const rec = new MediaRecorder(fluxo, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    const partes: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    const total = duracaoTotal(this.projeto);
    const fim = new Promise<void>((ok) => (rec.onstop = () => ok()));
    const antes = this.aoParar, antesTempo = this.aoTempo;
    this.aoTempo = (t) => {
      antesTempo?.(t);
      aoProgresso?.(t / total);
    };
    this.aoParar = () => rec.state !== "inactive" && rec.stop();
    this.irPara(0);
    await new Promise((r) => setTimeout(r, 300));
    rec.start(500);
    this.tocar();
    await fim;
    this.aoParar = antes;
    this.aoTempo = antesTempo;
    this.mestre!.disconnect(destino);
    this.escala = escalaAntes;
    this.redimensionar();
    this.desenhar();
    return { blob: new Blob(partes, { type: mime.split(";")[0] }), mime: mime.split(";")[0], duracao: total };
  }

  destruir() {
    this.pausar();
    for (const f of this.fontes.values()) if (f.tipo !== "imagem") f.el.removeAttribute("src");
    for (const el of this.faixasEl.values()) el.removeAttribute("src");
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    void this.ctx?.close();
  }
}

