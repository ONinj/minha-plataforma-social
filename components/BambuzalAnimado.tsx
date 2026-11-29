"use client";

import { useEffect, useRef } from "react";

/**
 * Bambuzal em pixel art, desenhado ao vivo: os bambus crescem do chão ao abrir a página,
 * balançam com o vento (em "degraus" de pixel), as folhas mexem, vagalumes sobem
 * e as camadas se movem em profundidades diferentes ao rolar e ao mexer o mouse.
 */

const BG: [number, number, number] = [7, 8, 13];
const CLARO: [number, number, number] = [149, 101, 252];
const MEDIO: [number, number, number] = [96, 52, 196];
const ESCURO: [number, number, number] = [53, 14, 114];
const FOLHA: [number, number, number] = [122, 78, 236];

const mistura = (c: [number, number, number], a: number) => `rgb(${c.map((v, i) => Math.round(v * a + BG[i] * (1 - a))).join(",")})`;

function aleatorio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Caule = {
  x: number; // posição (fração da largura)
  linhas: number;
  largura: number;
  nos: Set<number>;
  folhas: { linha: number; lado: 1 | -1 }[];
  inclinacao: number;
  fase: number;
  atraso: number;
  amplitude: number;
};
type Camada = { P: number; brilho: number; caules: Caule[]; paralaxe: number; mouse: number; desfoque: number; cores: Record<string, string> };

function criarCamada(rnd: () => number, W: number, H: number, P: number, n: number, brilho: number, alturas: [number, number], soLados: boolean, opc: { paralaxe: number; mouse: number; desfoque: number; atrasoBase: number }): Camada {
  const caules: Caule[] = [];
  for (let k = 0; k < n; k++) {
    let x = rnd();
    if (soLados) x = rnd() < 0.5 ? rnd() * 0.3 - 0.03 : 0.73 + rnd() * 0.3;
    const altura = H * (alturas[0] + rnd() * (alturas[1] - alturas[0]));
    const linhas = Math.max(8, Math.round(altura / P));
    const nos = new Set<number>();
    const folhas: Caule["folhas"] = [];
    let i = 0;
    while (i < linhas) {
      i += 6 + Math.floor(rnd() * 4);
      if (i < linhas - 1) {
        nos.add(i);
        if (rnd() < 0.45) folhas.push({ linha: i, lado: rnd() < 0.6 ? 1 : -1 });
      }
    }
    caules.push({
      x, linhas, largura: 4, nos, folhas,
      inclinacao: (rnd() - 0.4) * 0.2,
      fase: rnd() * Math.PI * 2,
      atraso: opc.atrasoBase + rnd() * 0.9,
      amplitude: 0.8 + rnd() * 1.4,
    });
  }
  return {
    P, brilho, caules, paralaxe: opc.paralaxe, mouse: opc.mouse, desfoque: opc.desfoque,
    cores: { claro: mistura(CLARO, brilho), medio: mistura(MEDIO, brilho), escuro: mistura(ESCURO, brilho), folha: mistura(FOLHA, brilho) },
  };
}

function desenharCamada(g: CanvasRenderingContext2D, c: Camada, W: number, H: number, t: number, dx: number, dy: number, vento: number) {
  const P = c.P;
  for (const s of c.caules) {
    const cresc = Math.max(0, Math.min(1, (t - s.atraso) / 1.6));
    if (cresc <= 0) continue;
    const visiveis = Math.round(s.linhas * (1 - Math.pow(1 - cresc, 3)));
    const x0 = Math.round((s.x * W + dx) / P) * P;
    const base = H + P + dy;
    for (let i = 0; i < visiveis; i++) {
      const prog = i / s.linhas;
      // Balanço: mais forte no topo e "em degraus" de pixel.
      const balanco = Math.round(s.amplitude * vento * prog * prog * Math.sin(t * 0.9 + s.fase + prog * 1.2));
      const x = x0 + (Math.round(i * s.inclinacao) + balanco) * P;
      const y = Math.round(base - (i + 1) * P);
      if (s.nos.has(i)) {
        g.fillStyle = c.cores.escuro;
        g.fillRect(x - P, y, (s.largura + 2) * P, P);
        continue;
      }
      g.fillStyle = c.cores.claro;
      g.fillRect(x, y, (s.largura - 1) * P, P);
      g.fillStyle = c.cores.medio;
      g.fillRect(x + (s.largura - 1) * P, y, P, P);
      g.fillStyle = c.cores.escuro;
      g.fillRect(x + s.largura * P, y, P, P);
    }
    // Folhas (balançam um pouquinho)
    for (const f of s.folhas) {
      if (f.linha >= visiveis) continue;
      const prog = f.linha / s.linhas;
      const balanco = Math.round(s.amplitude * vento * prog * prog * Math.sin(t * 0.9 + s.fase + prog * 1.2));
      const bate = Math.sin(t * 2.6 + s.fase + f.linha) > 0.55 ? 1 : 0;
      const xb = x0 + (Math.round(f.linha * s.inclinacao) + balanco) * P;
      const y = Math.round(base - (f.linha + 1) * P) - bate * P;
      const fx = f.lado > 0 ? xb + (s.largura + 1) * P : xb - 2 * P;
      for (let k = 0; k < 4; k++) {
        for (let j = 0; j < 3 - Math.abs(k - 1); j++) {
          g.fillStyle = j ? c.cores.folha : c.cores.claro;
          g.fillRect(fx + f.lado * k * P, y - (j + Math.floor(k / 2)) * P, P, P);
        }
      }
    }
  }
}

type Vagalume = { x: number; y: number; v: number; fase: number; cor: string; tam: number };

export default function BambuzalAnimado({ semente = 21 }: { semente?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0, camadas: Camada[] = [], longe: HTMLCanvasElement | null = null, vagalumes: Vagalume[] = [];
    let mouseX = 0.5, mouseAlvo = 0.5;
    let visivel = true, pedido = 0;
    const inicio = performance.now();

    function montar() {
      const r = canvas!.getBoundingClientRect();
      W = Math.max(320, Math.round(r.width));
      H = Math.max(400, Math.round(r.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas!.width = Math.round(W * dpr);
      canvas!.height = Math.round(H * dpr);
      g!.setTransform(dpr, 0, 0, dpr, 0, 0);
      g!.imageSmoothingEnabled = false;
      const u = Math.max(5, Math.round(Math.min(W, 1700) / 150));
      const pouco = W < 700;
      const rnd = aleatorio(semente);
      camadas = [
        criarCamada(rnd, W, H, Math.max(3, Math.round(u * 0.55)), pouco ? 14 : 28, 0.26, [0.35, 0.75], false, { paralaxe: 0.12, mouse: 6, desfoque: 2.5, atrasoBase: 0 }),
        criarCamada(rnd, W, H, Math.max(4, Math.round(u * 0.8)), pouco ? 8 : 15, 0.42, [0.4, 0.85], false, { paralaxe: 0.25, mouse: 14, desfoque: 0, atrasoBase: 0.25 }),
        criarCamada(rnd, W, H, Math.round(u * 1.15), pouco ? 4 : 7, 0.6, [0.55, 1.0], true, { paralaxe: 0.42, mouse: 26, desfoque: 0, atrasoBase: 0.5 }),
      ];
      // A camada de trás é desenhada uma vez, desfocada (fica mais leve para animar).
      longe = document.createElement("canvas");
      longe.width = canvas!.width;
      longe.height = canvas!.height + 200 * dpr;
      // Desenha nítido numa tela à parte e desfoca de uma vez só (desfocar cada pixel separado trava o navegador).
      const nitida = document.createElement("canvas");
      nitida.width = longe.width;
      nitida.height = longe.height;
      const gn = nitida.getContext("2d")!;
      gn.setTransform(dpr, 0, 0, dpr, 0, 0);
      desenharCamada(gn, camadas[0], W, H, 99, 0, 0, 0);
      const gl = longe.getContext("2d")!;
      gl.filter = `blur(${camadas[0].desfoque * dpr}px)`;
      gl.drawImage(nitida, 0, 0);
      gl.filter = "none";
      const rv = aleatorio(semente + 1);
      vagalumes = Array.from({ length: pouco ? 30 : 70 }, () => ({
        x: rv(), y: rv(), v: 0.012 + rv() * 0.03, fase: rv() * 6.28,
        cor: ["#a78bfa", "#22d3ee", "#ffffff", "#c4b5fd"][Math.floor(rv() * 4)], tam: rv() < 0.2 ? 2 : 1,
      }));
    }

    function quadro(agora: number) {
      pedido = 0;
      if (!visivel) return;
      const t = calmo ? 99 : (agora - inicio) / 1000;
      const rolagem = Math.min(window.scrollY, H * 1.2);
      mouseX += (mouseAlvo - mouseX) * 0.05;
      const mx = (mouseX - 0.5) * 2;
      g!.clearRect(0, 0, W, H);
      // camada de trás (cresce junto, revelando de baixo para cima)
      if (longe) {
        const c = camadas[0];
        const rev = Math.max(0, Math.min(1, t / 2.2));
        const alt = H * (1 - Math.pow(1 - rev, 3));
        const dy = rolagem * c.paralaxe;
        const dx = -mx * c.mouse;
        g!.save();
        g!.beginPath();
        g!.rect(0, H - alt + dy, W, alt);
        g!.clip();
        g!.drawImage(longe, dx, dy, W, longe.height / (canvas!.width / W));
        g!.restore();
      }
      const vento = calmo ? 0 : 1 + 0.35 * Math.sin(t * 0.23);
      for (const c of camadas.slice(1)) desenharCamada(g!, c, W, H, t, -mx * c.mouse, rolagem * c.paralaxe, vento);
      // vagalumes
      const u = camadas[2]?.P ?? 8;
      for (const v of vagalumes) {
        const y = (((v.y - (calmo ? 0 : t * v.v)) % 1) + 1) % 1;
        const x = v.x + Math.sin(t * 0.7 + v.fase) * 0.01;
        const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 1.7 + v.fase));
        g!.globalAlpha = a * (0.4 + 0.6 * y);
        g!.fillStyle = v.cor;
        const s = Math.max(2, Math.round(u * 0.3)) * v.tam;
        g!.fillRect(Math.round(x * W - mx * 10), Math.round(y * H + rolagem * 0.3), s, s);
      }
      g!.globalAlpha = 1;
      if (!calmo) pedido = requestAnimationFrame(quadro);
    }

    montar();
    pedido = requestAnimationFrame(quadro);
    const ro = new ResizeObserver(() => {
      montar();
      if (!pedido) pedido = requestAnimationFrame(quadro);
    });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      if (visivel && !pedido) pedido = requestAnimationFrame(quadro);
    });
    io.observe(canvas);
    const mexer = (e: PointerEvent) => {
      mouseAlvo = e.clientX / window.innerWidth;
    };
    window.addEventListener("pointermove", mexer, { passive: true });
    return () => {
      cancelAnimationFrame(pedido);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", mexer);
    };
  }, [semente]);

  return <canvas ref={ref} className="bambuzal-animado" aria-hidden="true" />;
}
