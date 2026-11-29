import type Anthropic from "@anthropic-ai/sdk";

/** Tokens de uma resposta, já somando as etapas internas (ex.: o resumo automático da conversa). */
export type Consumo = { entrada: number; saida: number; cacheLido: number; cache5m: number; cache1h: number; compactou: boolean };

type Etapa = {
  input_tokens?: number | null;
  output_tokens?: number | null;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_1h_input_tokens?: number | null; ephemeral_5m_input_tokens?: number | null } | null;
  type?: string;
};

export function consumoDaResposta(u: Anthropic.Beta.BetaUsage): Consumo {
  const etapas = ((u as unknown as { iterations?: Etapa[] | null }).iterations ?? []).filter(Boolean);
  const lista: Etapa[] = etapas.length ? etapas : [u as unknown as Etapa];
  const c: Consumo = { entrada: 0, saida: 0, cacheLido: 0, cache5m: 0, cache1h: 0, compactou: etapas.some((e) => e.type === "compaction") };
  for (const e of lista) {
    c.entrada += e.input_tokens ?? 0;
    c.saida += e.output_tokens ?? 0;
    c.cacheLido += e.cache_read_input_tokens ?? 0;
    const h1 = e.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    const total = e.cache_creation_input_tokens ?? 0;
    c.cache1h += h1;
    c.cache5m += Math.max(0, total - h1);
  }
  return c;
}

/** Custo em dólares: gravar no cache custa 1,25x (5 min) ou 2x (1 h); ler do cache, 0,1x. */
export function custoEmDolar(c: Consumo, [precoEntrada, precoSaida]: [number, number]) {
  const entradaEquivalente = c.entrada + c.cache5m * 1.25 + c.cache1h * 2 + c.cacheLido * 0.1;
  return (entradaEquivalente * precoEntrada + c.saida * precoSaida) / 1_000_000;
}
