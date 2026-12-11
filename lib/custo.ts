"use client";

import { MODO_NUVEM } from "./nuvem";
import { brl } from "./util";
import { PRECO_PADRAO, nomeIA } from "./catalogoIA";

/** Mostra um custo em dólar como créditos (modo nuvem) ou reais (modo local). */
export function textoCusto(usd: number, cambio: number): string {
  if (MODO_NUVEM) {
    const creditos = (usd * cambio) / 0.1;
    return `${creditos < 10 ? creditos.toFixed(1).replace(".", ",") : Math.round(creditos)} créditos`;
  }
  return brl(usd * cambio);
}

export function formatarCreditos(n: number): string {
  return n.toLocaleString("pt-BR", { maximumFractionDigits: Math.abs(n) < 100 ? 1 : 0 });
}

type InfoPrecos = {
  cambio: number;
  precos: {
    imagem: Record<string, number>;
    veo_por_segundo: Record<string, number>;
    segundos_veo: number;
    seedance_por_segundo: Record<string, number>;
    seedance_flash_por_segundo?: Record<string, number>;
    segundos_seedance: number;
    margem_seguranca?: number;
  };
  recursos: { imagem: string[]; veo: string[]; seedance: boolean; seedance_resolucoes?: string[] };
};



/**
 * Tabela de custos em créditos, pelo plano e pelos preços atuais da plataforma (a mesma conta que o servidor
 * usa para cobrar). Vai para o gerente junto com o perfil, para ele estimar em créditos, nunca em reais.
 */
export function tabelaDeCreditos(n: InfoPrecos | null | undefined): string {
  if (!n) return "";
  const margem = Number(n.precos.margem_seguranca ?? 1);
  const cr = (usd: number) => {
    const v = (usd * n.cambio * margem) / 0.1;
    return v < 10 ? v.toFixed(1).replace(".", ",") : String(Math.round(v));
  };
  const linhas = ["Custos em créditos neste plano (use para estimar; nunca fale em reais):"];
  for (const m of n.recursos.imagem) if ((n.precos.imagem[m] ?? PRECO_PADRAO.imagem[m]) != null) linhas.push(`- Imagem ${nomeIA(m)}: ${cr(n.precos.imagem[m] ?? PRECO_PADRAO.imagem[m])} créditos cada`);
  for (const m of n.recursos.veo) {
    const porSeg = n.precos.veo_por_segundo[m] ?? PRECO_PADRAO.veo_por_segundo[m];
    if (porSeg != null) linhas.push(`- Vídeo ${nomeIA(m)} de ${n.precos.segundos_veo}s (provedor rapido): ${cr(porSeg * n.precos.segundos_veo)} créditos`);
  }
  if (n.recursos.seedance) {
    const flash = { ...PRECO_PADRAO.seedance_flash_por_segundo, ...(n.precos.seedance_flash_por_segundo ?? {}) };
    for (const r of n.recursos.seedance_resolucoes?.length ? n.recursos.seedance_resolucoes : Object.keys(n.precos.seedance_por_segundo)) {
      if (n.precos.seedance_por_segundo[r] != null)
        linhas.push(`- Vídeo Seedance 2.5 ${r} de ${n.precos.segundos_seedance}s: ${cr(n.precos.seedance_por_segundo[r] * n.precos.segundos_seedance)} créditos`);
      if (flash[r] != null) linhas.push(`- Vídeo Seedance 2.5 Flash ${r} de ${n.precos.segundos_seedance}s: ${cr(flash[r] * n.precos.segundos_seedance)} créditos`);
    }
  }
  linhas.push("- Cada resposta sua (gerente): em geral de 1 a 5 créditos, mais em pedidos longos");
  linhas.push(`- Pesquisa na internet: cerca de ${cr(0.01 + (6000 * 4) / 1_000_000)} créditos por busca (some se for pesquisar)`);
  return linhas.join("\n");
}
