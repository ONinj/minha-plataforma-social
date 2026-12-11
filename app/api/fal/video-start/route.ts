import { PRECO_PADRAO, VIDEOS, iaVideo, pedidoDeVideo, segundosCobrados } from "@/lib/catalogoIA";
import { clienteFal, enviarImagemFal, mensagemErroFal, statusErroFal } from "@/lib/fal";
import { conferirCaminho, duracaoDoVideo, linkDeLeitura } from "@/lib/servidor/arquivos";
import {
  MODO_NUVEM,
  ErroHttp,
  acertar,
  comSaldo,
  contexto,
  exigirRecurso,
  reservar,
  responderErro,
  usdParaCreditos,
  type Contexto,
} from "@/lib/servidor/contexto";

/** Só IAs do catálogo (o navegador não escolhe outro modelo do fal.ai). */
const MODELOS_SEEDANCE = VIDEOS.filter((v) => v.grupo === "seedance").map((v) => v.id);
const RESOLUCOES = ["480p", "720p", "1080p"];
const PROPORCOES = ["9:16", "16:9", "1:1", "4:5", "3:4", "4:3", "21:9", "auto"];
/** "8s", "8" ou 8 → 8. */
const segundosDe = (d: unknown) => (d == null || d === "" ? undefined : Math.round(parseFloat(String(d))) || undefined);

export const runtime = "nodejs";
export const maxDuration = 60;

type Corpo = {
  familia: "seedance" | "veo";
  modelo: string; // ex.: "bytedance/seedance-2.5" ou "fal-ai/veo3.1/fast"
  prompt: string;
  titulo?: string;
  imagem?: { mimeType: string; base64: string };
  resolucao?: string;
  duracao?: string;
  proporcao?: string;
  /** Modo local: vídeo de referência já enviado ao fal.ai (só Seedance). */
  videoReferenciaUrl?: string;
  /** Modo nuvem: vídeo de referência no armazenamento da conta. */
  videoReferenciaCaminho?: string;
  segundosReferencia?: number;
};

/** Custo estimado do vídeo em dólares (cobrado ao enviar; devolvido se falhar). */
function custoVideo(ctx: Contexto, c: Corpo): number {
  const p = ctx.precos;
  if (c.familia === "veo") {
    const porSeg = p.veo_por_segundo[c.modelo] ?? PRECO_PADRAO.veo_por_segundo[c.modelo] ?? 0.4;
    return porSeg * segundosCobrados(c.modelo, segundosDe(c.duracao) ?? p.segundos_veo);
  }
  const flash = c.modelo.endsWith("/flash");
  const tabela = flash ? { ...PRECO_PADRAO.seedance_flash_por_segundo, ...(p.seedance_flash_por_segundo ?? {}) } : p.seedance_por_segundo;
  const porSeg = tabela[c.resolucao ?? "720p"] ?? (flash ? 0.31 : 0.47);
  const seg = Number(c.duracao) || p.segundos_seedance;
  const ref = c.videoReferenciaCaminho ? (c.segundosReferencia ?? 15) * porSeg * p.seedance_referencia_fator : 0;
  return porSeg * seg + ref;
}

// Envia um pedido de vídeo (Seedance ou Veo) para a fila do fal.ai e devolve o id do pedido.
export async function POST(req: Request) {
  let ctx: Contexto | null = null;
  try {
    const c = (await req.json()) as Corpo;
    let usd = 0;
    if (MODO_NUVEM) {
      ctx = await contexto(req);
      // Nada do que vem do navegador decide o preço sem ser conferido aqui.
      if (c.familia !== "veo" && c.familia !== "seedance") throw new ErroHttp(400, "Tipo de vídeo inválido.");
      if (c.familia === "seedance") {
        if (!MODELOS_SEEDANCE.includes(c.modelo)) c.modelo = MODELOS_SEEDANCE[0];
        if (!RESOLUCOES.includes(c.resolucao ?? "")) c.resolucao = "720p";
        if (c.modelo.endsWith("/flash") && c.resolucao === "1080p") c.resolucao = "720p"; // o Flash vai até 720p
        const d = segundosDe(c.duracao);
        c.duracao = d && d >= 3 && d <= 12 ? String(d) : undefined;
      } else {
        const ia = iaVideo(c.modelo);
        if (!ia || ia.grupo !== "rapido") throw new ErroHttp(400, "IA de vídeo desconhecida.");
        const d = segundosDe(c.duracao);
        c.duracao = d ? String(segundosCobrados(c.modelo, d)) : undefined;
      }
      if (c.proporcao && !PROPORCOES.includes(c.proporcao)) c.proporcao = undefined;
      if (c.familia === "veo") exigirRecurso(ctx.recursos.veo.includes(c.modelo), `O ${iaVideo(c.modelo)?.nome ?? "modelo de vídeo"} não está no seu plano.`);
      else {
        exigirRecurso(ctx.recursos.seedance, "O Seedance não está no seu plano.");
        const res = ctx.recursos.seedance_resolucoes;
        exigirRecurso(!res || res.includes(c.resolucao ?? "720p"), `O Seedance em ${c.resolucao ?? "720p"} não está no seu plano. Escolha outra resolução em Configurações.`);
      }
      if (c.videoReferenciaCaminho) {
        exigirRecurso(ctx.recursos.biblioteca, "Vídeo de referência da biblioteca não está no seu plano.");
        conferirCaminho(ctx, c.videoReferenciaCaminho);
        // A duração do vídeo de referência é medida no arquivo; se não der para ler, cobra pelo máximo usual (15 s).
        const medida = await duracaoDoVideo(c.videoReferenciaCaminho);
        c.segundosReferencia = Math.min(60, Math.max(1, Math.ceil(medida ?? Math.max(15, Number(c.segundosReferencia) || 0))));
      }
      c.videoReferenciaUrl = undefined; // no modo nuvem, só vídeos do armazenamento da própria conta
      usd = custoVideo(ctx, c);
    }
    const fal = clienteFal(req);
    if (!fal) return Response.json({ error: "Chave do fal.ai não configurada." }, { status: 400 });

    // Reserva o valor do vídeo ANTES de enviar (pedidos ao mesmo tempo não usam o mesmo saldo).
    const creditos = ctx ? usdParaCreditos(ctx, usd) : 0;
    const nome = `Vídeo ${iaVideo(c.modelo)?.nome ?? (c.familia === "veo" ? "Veo" : "Seedance")}`;
    const reserva = ctx ? await reservar(ctx, { max: creditos, minimo: creditos, descricao: `${nome}${c.titulo ? ` · ${c.titulo}` : ""}` }) : null;

    let requestId: string;
    let endpoint: string;
    try {
    let input: Record<string, unknown>;
    const referencia = c.videoReferenciaCaminho ? await linkDeLeitura(c.videoReferenciaCaminho, 6 * 3600) : c.videoReferenciaUrl;
    if (referencia && c.familia === "seedance") {
      // Seedance "reference-to-video": anima a partir de um vídeo (e opcionalmente uma imagem).
      endpoint = `${c.modelo}/reference-to-video`;
      input = { prompt: c.prompt, video_urls: [referencia] };
      if (c.resolucao) input.resolution = c.resolucao;
      if (c.duracao) input.duration = c.duracao;
      if (c.imagem) input.image_urls = [await enviarImagemFal(fal, c.imagem)];
      if (c.proporcao) input.aspect_ratio = c.proporcao;
    } else {
      const imagemUrl = c.imagem ? await enviarImagemFal(fal, c.imagem) : undefined;
      const pedido = pedidoDeVideo(c.modelo, {
        prompt: c.prompt,
        imagemUrl,
        proporcao: c.proporcao,
        segundos: segundosDe(c.duracao),
        resolucao: c.familia === "seedance" ? c.resolucao : undefined,
      });
      if (!pedido) throw new ErroHttp(400, "IA de vídeo desconhecida.");
      ({ endpoint, input } = pedido);
    }

      try {
        requestId = (await fal.queue.submit(endpoint, { input })).request_id;
      } catch (erro) {
        // Se o modelo recusar a proporção, tenta de novo deixando no automático.
        if (statusErroFal(erro) !== 422 || !("aspect_ratio" in input)) throw erro;
        delete input.aspect_ratio;
        requestId = (await fal.queue.submit(endpoint, { input })).request_id;
      }
    } catch (erro) {
      if (ctx && reserva) await acertar(ctx, reserva.ref, 0).catch(() => {});
      throw erro;
    }

    if (ctx && reserva) {
      // Guarda qual modelo gerou o vídeo: a devolução de créditos confere com o fal.ai por este endereço.
      await acertar(ctx, reserva.ref, creditos, { custoUsd: usd, novoRef: requestId, meta: { endpoint }, descricao: reserva.descricao });
    }
    return comSaldo(Response.json({ endpoint, requestId }), ctx);
  } catch (erro) {
    if (erro && typeof erro === "object" && "body" in erro) {
      return Response.json({ error: `Erro do fal.ai: ${mensagemErroFal(erro)}` }, { status: 500 });
    }
    return responderErro(erro);
  }
}
