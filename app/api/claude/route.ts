import Anthropic from "@anthropic-ai/sdk";
import { PRECO_BUSCA_USD, consumoDaResposta, custoEmDolar } from "@/lib/custoClaude";
import { PREFIXO_PERFIL } from "@/lib/perfil-prefixo";
import { sistemaDo } from "@/lib/prompts";
import {
  ErroHttp,
  MODO_NUVEM,
  acertar,
  chaveAnthropic,
  comSaldo,
  contexto,
  exigirRecurso,
  reservar,
  responderErro,
  sql,
  usdParaCreditos,
  type Contexto,
} from "@/lib/servidor/contexto";

export const runtime = "nodejs";
export const maxDuration = 300;

type Corpo = {
  model: string;
  effort?: "low" | "medium" | "high" | "xhigh" | "max";
  /** Qual das instruções do servidor usar ("gerente", "chat", "editor", "manual"). O texto nunca vem do navegador. */
  prompt?: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  tools?: Anthropic.Beta.BetaTool[];
  maxTokens?: number;
  /** Para o extrato: o que foi feito (ex.: "Gerente", "Descrição da biblioteca"). */
  uso?: string;
  /** Conversas longas (gerente, chat): cache de 1 hora, para pausas entre mensagens não custarem a conversa inteira de novo. */
  cacheLongo?: boolean;
  /** Resume sozinho as partes antigas quando a conversa fica grande. */
  compactar?: boolean;
};

// Quando a conversa passa deste tamanho, a parte antiga vira um resumo (as imagens antigas saem da memória).
const LIMITE_PARA_RESUMIR = 60_000;
const INSTRUCOES_DO_RESUMO = `Resuma a conversa até aqui para o trabalho continuar sem perder nada importante. Escreva em português, em tópicos curtos:
- Pedidos e decisões do usuário (o que aprovou, recusou ou pediu para ajustar, e por quê).
- Preferências de estilo, tom, cores e formatos que ele mostrou.
- Briefing e planejamento combinados (datas, formatos, temas, publicação automática ou manual).
- Toda mídia e aprovação citada, com o id exato ([midia:...] e ids de aprovação) e o que é cada uma.
- Vídeos ainda em produção e tarefas pendentes, e qual é o próximo passo.
Não inclua cumprimentos nem explicações já superadas. Nunca invente ou altere ids.`;

const ORDEM_ESFORCO = ["low", "medium", "high", "xhigh", "max"];
const MAX_TOKENS = 16000; // acima disso a biblioteca da Anthropic exige streaming

/** Pesquisa na internet do gerente: poucas buscas por pedido e páginas cortadas, para o custo ficar sob controle. */
const BUSCAS_POR_PEDIDO = 3;
const PAGINAS_POR_PEDIDO = 2;
const TOKENS_POR_PAGINA = 6000;
const TOKENS_POR_BUSCA = 6000; // estimativa (pessimista) do que uma busca devolve, para a reserva de créditos

function ferramentasDaWeb(modelo: string) {
  // As versões com filtro dinâmico (mais econômicas) não existem no Haiku.
  const nova = !modelo.includes("haiku");
  const local = { type: "approximate" as const, country: "BR", timezone: "America/Sao_Paulo" };
  return [
    { type: nova ? "web_search_20260209" : "web_search_20250305", name: "web_search", max_uses: BUSCAS_POR_PEDIDO, user_location: local },
    { type: nova ? "web_fetch_20260209" : "web_fetch_20250910", name: "web_fetch", max_uses: PAGINAS_POR_PEDIDO, max_content_tokens: TOKENS_POR_PAGINA },
  ];
}

/**
 * Estimativa pessimista do custo (sem contar o desconto do cache), usada para reservar créditos antes da chamada.
 * Texto ~3,5 caracteres por token; imagem ~1.600 tokens; PDF ~1 token a cada 3 bytes (no máximo 200 mil).
 */
function tokensDeEntrada(corpo: Corpo): number {
  let tokens = sistemaDo(corpo.prompt).length / 3.5 + JSON.stringify(corpo.tools ?? []).length / 3.5;
  // Depois de um resumo automático, a API só lê dali em diante.
  const ultimoResumo = corpo.messages.findLastIndex((m) => Array.isArray(m.content) && m.content.some((b) => (b as { type?: string }).type === "compaction"));
  const visitar = (v: unknown): void => {
    if (typeof v === "string") tokens += v.length / 3.5;
    else if (Array.isArray(v)) v.forEach(visitar);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      if (o.type === "image") tokens += 1600;
      else if (o.type === "document") {
        const dados = (o.source as { data?: string } | undefined)?.data ?? "";
        tokens += Math.min(200_000, (dados.length * 0.75) / 3);
      } else Object.entries(o).forEach(([k, x]) => k !== "signature" && visitar(x));
    }
  };
  visitar(ultimoResumo >= 0 ? corpo.messages.slice(ultimoResumo) : corpo.messages);
  return Math.ceil(tokens);
}

/** Ids de arquivos (imagens/documentos guardados na Anthropic) usados na conversa. */
function idsDeArquivos(mensagens: unknown): string[] {
  const ids = new Set<string>();
  const visitar = (v: unknown): void => {
    if (Array.isArray(v)) v.forEach(visitar);
    else if (v && typeof v === "object") {
      const o = v as Record<string, unknown>;
      const fonte = o.source as { type?: string; file_id?: string } | undefined;
      if ((o.type === "image" || o.type === "document") && fonte?.type === "file" && fonte.file_id) ids.add(String(fonte.file_id));
      else Object.values(o).forEach(visitar);
    }
  };
  visitar(mensagens);
  return [...ids];
}

export async function POST(req: Request) {
  let ctx: Contexto | null = null;
  try {
    const corpo = (await req.json()) as Corpo;
    // Mensagens de sistema no meio da conversa têm autoridade de instrução: só aceita as que a própria
    // plataforma cria (perfil da marca e ajuste de esforço). Qualquer outra é recusada.
    for (const m of (corpo.messages ?? []) as { role: string; content: unknown }[]) {
      if (m.role !== "system") continue;
      const soEsforco = Array.isArray(m.content) && m.content.length === 0;
      const perfil = typeof m.content === "string" && m.content.startsWith(PREFIXO_PERFIL);
      if (!soEsforco && !perfil) throw new ErroHttp(400, "Mensagem de sistema não permitida.");
    }
    if (MODO_NUVEM) {
      ctx = await contexto(req);
      exigirRecurso(ctx.recursos.claude.includes(corpo.model), `O modelo ${corpo.model} não está no seu plano.`);
      const teto = ORDEM_ESFORCO.indexOf(ctx.recursos.esforco_max);
      if (corpo.effort && ORDEM_ESFORCO.indexOf(corpo.effort) > teto) corpo.effort = ctx.recursos.esforco_max;
      // O esforço também pode mudar no meio da conversa (mensagem de sistema só com o esforço): respeita o limite do plano.
      for (const m of corpo.messages as { role: string; output_config?: { effort?: string } }[]) {
        const ef = m.role === "system" ? m.output_config?.effort : undefined;
        if (ef && (ORDEM_ESFORCO.indexOf(ef) < 0 || ORDEM_ESFORCO.indexOf(ef) > teto)) m.output_config!.effort = ctx.recursos.esforco_max;
      }
    }
    const apiKey = chaveAnthropic(req);
    if (!apiKey) return Response.json({ error: "Chave da Anthropic não configurada." }, { status: 400 });
    // Imagens guardadas nos arquivos da Anthropic: só pode usar as da própria conta.
    if (ctx) {
      const ids = idsDeArquivos(corpo.messages);
      if (ids.length) {
        // Sem a tabela (atualização 011 não rodada), nenhuma imagem foi guardada por aqui: recusa.
        const n = await sql()`select count(*)::int as n from claude_arquivos where conta_id = ${ctx.conta.id}::uuid and file_id = any(${ids})`
          .then((r) => r[0].n as number)
          .catch(() => -1);
        if (n !== ids.length) throw new ErroHttp(403, "Uma das imagens da conversa não pertence a esta conta.");
      }
    }
    const maxTokens = Math.min(MAX_TOKENS, Math.max(256, Math.round(Number(corpo.maxTokens) || 16000)));
    // Ferramentas: o navegador só manda as ferramentas da plataforma (as da Anthropic são decididas aqui,
    // com limites), e a pesquisa na internet só existe para o gerente.
    const ferramentas = [
      ...(corpo.tools ?? []).filter((t) => !(t as { type?: string }).type || (t as { type?: string }).type === "custom"),
      ...(corpo.prompt === "gerente" ? ferramentasDaWeb(corpo.model) : []),
    ];
    let reserva: { ref: string; reservado: number } | null = null;
    if (ctx) {
      // Reserva o custo máximo provável ANTES de chamar (ou o saldo que houver, com no mínimo 1 crédito).
      const [entrada, saida] = ctx.precos.claude[corpo.model] ?? [4, 20];
      // Com pesquisa: até BUSCAS_POR_PEDIDO buscas e as páginas lidas entram no custo máximo reservado.
      const extraWeb = corpo.prompt === "gerente" ? BUSCAS_POR_PEDIDO * (PRECO_BUSCA_USD + (TOKENS_POR_BUSCA * entrada) / 1_000_000) : 0;
      const usdMax = (tokensDeEntrada(corpo) * entrada + maxTokens * saida) / 1_000_000 + extraWeb;
      reserva = await reservar(ctx, { max: usdParaCreditos(ctx, usdMax), minimo: 1, descricao: `${corpo.uso ?? "Claude"} · em andamento` });
    }
    const client = new Anthropic({ apiKey });
    let resposta: Anthropic.Beta.BetaMessage;
    try {
      const ttl = corpo.cacheLongo ? ({ type: "ephemeral", ttl: "1h" } as const) : ({ type: "ephemeral" } as const);
      resposta = await client.beta.messages.create({
        model: corpo.model,
        max_tokens: maxTokens,
        // Instruções fixas + ferramentas: guardadas no cache (são iguais em todas as chamadas).
        // Sempre as instruções do servidor, com a regra de "só marketing" na frente.
        system: [{ type: "text", text: sistemaDo(corpo.prompt), cache_control: ttl }],
        messages: corpo.messages,
        tools: ferramentas.length > 0 ? (ferramentas as typeof corpo.tools) : undefined,
        output_config: corpo.effort ? { effort: corpo.effort } : undefined,
        // Se algum trecho antigo da conversa não bater com o raciocínio salvo, a API
        // descarta esse raciocínio e segue, em vez de travar a conversa com erro 400.
        thinking: { type: "adaptive", block_binding: { prefix_mismatch_behavior: "drop_block" } },
        betas: [
          "server-side-fallback-2026-07-01", // se o modelo recusar por política, outro modelo continua
          "thinking-binding-controls-2026-08-01",
          "mid-conversation-output-config-2026-07-01", // esforço por mensagem sem perder o cache
          ...(corpo.compactar ? ["compact-2026-01-12" as const] : []),
        ],
        fallbacks: "default",
        ...(corpo.compactar
          ? { context_management: { edits: [{ type: "compact_20260112" as const, trigger: { type: "input_tokens" as const, value: LIMITE_PARA_RESUMIR }, instructions: INSTRUCOES_DO_RESUMO }] } }
          : {}),
        // Cache automático do histórico: deixa as conversas longas bem mais baratas.
        cache_control: ttl,
      });
    } catch (erro) {
      if (ctx && reserva) await acertar(ctx, reserva.ref, 0).catch(() => {});
      throw erro;
    }

    if (ctx && reserva) {
      // Acerta pelo uso real de tokens do modelo que respondeu (somando o resumo automático, se houve).
      const preco = (ctx.precos.claude[resposta.model] ?? ctx.precos.claude[corpo.model] ?? [4, 20]) as [number, number];
      const c = consumoDaResposta(resposta.usage);
      const usd = custoEmDolar(c, preco);
      await acertar(ctx, reserva.ref, usdParaCreditos(ctx, usd), {
        custoUsd: usd,
        descricao: `${corpo.uso ?? "Claude"} · ${resposta.model}${c.compactou ? " · conversa resumida" : ""}`,
        // Para o painel de consumo (só números, nada do conteúdo da conversa).
        meta: { claude: { uso: corpo.uso ?? "Claude", modelo: resposta.model, esforco: corpo.effort ?? null, ent: c.entrada, sai: c.saida, lido: c.cacheLido, gravado: c.cache5m + c.cache1h, resumo: c.compactou, buscas: c.buscas } },
      });
    }
    return comSaldo(Response.json(resposta), ctx);
  } catch (erro) {
    if (erro instanceof Anthropic.AuthenticationError) {
      return Response.json({ error: "Chave da Anthropic inválida." }, { status: 401 });
    }
    if (erro instanceof Anthropic.RateLimitError) {
      return Response.json({ error: "Limite de uso atingido. Tente de novo em instantes." }, { status: 429 });
    }
    if (erro instanceof Anthropic.APIError) {
      return Response.json(
        { error: `Erro da API do Claude (${erro.status}): ${erro.message}` },
        { status: erro.status ?? 500 },
      );
    }
    return responderErro(erro);
  }
}
