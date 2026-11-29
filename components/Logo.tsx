"use client";

import { useState } from "react";
import imagemLogo from "@/public/logo-galhos.png";

/**
 * Logo da Galhos: bambu roxo em pixel art, com uma folhinha na ponta.
 * A imagem vai junto com o código do site (endereço próprio em /_next/static), e se mesmo assim
 * não carregar, aparece uma versão desenhada em SVG — nunca fica o ícone de imagem quebrada.
 */
export default function Logo({ tamanho = 30 }: { tamanho?: number }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return <LogoDesenhada tamanho={tamanho} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={imagemLogo.src}
      width={tamanho}
      height={tamanho}
      alt="Galhos"
      draggable={false}
      onError={() => setFalhou(true)}
      style={{ flexShrink: 0, display: "block", borderRadius: tamanho * 0.17 }}
    />
  );
}

/** Versão em pixels desenhada no próprio código (plano B). */
function LogoDesenhada({ tamanho }: { tamanho: number }) {
  // Caule inclinado em blocos (de baixo para cima) e a folhinha no topo, numa grade de 16x16.
  const caule = [
    [4, 12], [5, 11], [5, 10], [6, 9], [6, 8], [7, 7], [7, 6], [8, 5], [8, 4],
  ];
  const nos = [[5, 10], [7, 6]];
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 16 16" role="img" aria-label="Galhos" shapeRendering="crispEdges" style={{ flexShrink: 0, display: "block" }}>
      <rect width="16" height="16" rx="3" fill="#141414" />
      <rect x="0.25" y="0.25" width="15.5" height="15.5" rx="2.8" fill="none" stroke="#2c2d33" strokeWidth="0.5" />
      {caule.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="2" height="1" fill="#9565fc" />
          <rect x={x + 2} y={y} width="1" height="1" fill="#350e72" />
        </g>
      ))}
      {nos.map(([x, y]) => (
        <rect key={`n${x}-${y}`} x={x - 1} y={y} width="4" height="1" fill="#350e72" />
      ))}
      <rect x="10" y="4" width="3" height="1" fill="#9565fc" />
      <rect x="11" y="3" width="2" height="1" fill="#9565fc" />
      <rect x="10" y="5" width="2" height="1" fill="#9565fc" />
      <rect x="11" y="4" width="1" height="1" fill="#5a26b0" />
    </svg>
  );
}
