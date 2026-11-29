"use client";

import { useEffect, useRef } from "react";

/** Último momento em que a pessoa mexeu na página (mouse, teclado, toque, rolagem). */
let ultimoUso = Date.now();
if (typeof window !== "undefined") {
  const marcar = () => (ultimoUso = Date.now());
  for (const ev of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) window.addEventListener(ev, marcar, { passive: true, capture: true });
}

const PARADO_APOS = 5 * 60_000;

/**
 * Repete uma consulta ao servidor de forma econômica:
 * - aba escondida: pausa (ou usa `escondido` ms, se informado) e consulta na hora em que a aba volta;
 * - pessoa parada há mais de 5 min: espaça 4 vezes;
 * - nunca roda duas vezes ao mesmo tempo.
 */
export function useIntervalo(
  fn: () => unknown,
  ms: number,
  opcoes: { ativo?: boolean; escondido?: number | "pausar"; imediato?: boolean } = {},
) {
  const { ativo = true, escondido = "pausar", imediato = true } = opcoes;
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!ativo) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let rodando = false;
    let parado = false;
    const proximo = () => {
      if (parado) return;
      clearTimeout(timer);
      let espera = ms;
      if (document.hidden) {
        if (escondido === "pausar") return; // volta pelo visibilitychange
        espera = escondido;
      } else if (Date.now() - ultimoUso > PARADO_APOS) espera = ms * 4;
      timer = setTimeout(rodar, espera);
    };
    const rodar = async () => {
      if (rodando || parado) return;
      rodando = true;
      try {
        await ref.current();
      } catch {
        /* a próxima tentativa resolve */
      } finally {
        rodando = false;
        proximo();
      }
    };
    const aoMudarVisibilidade = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        void rodar();
      } else proximo();
    };
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    if (imediato) void rodar();
    else proximo();
    return () => {
      parado = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    };
  }, [ativo, ms, escondido, imediato]);
}
