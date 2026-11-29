import { createFalClient } from "@fal-ai/client";
import { mensagemErroFal } from "@/lib/fal";
import { conferirCaminho, duracaoDoVideo, linkDeLeitura, tamanhoDoArquivo } from "@/lib/servidor/arquivos";
import { MODO_NUVEM, ErroHttp, acertar, comSaldo, contexto, reservar, responderErro, usdParaCreditos, type Contexto } from "@/lib/servidor/contexto";

export const runtime = "nodejs";
export const maxDuration = 300;

// Modelos do fal.ai: foto → PNG transparente; vídeo → pessoa sobre fundo verde (o editor tira o verde depois).
const MODELO_IMAGEM = "fal-ai/birefnet/v2";
const MODELO_VIDEO = "veed/video-background-removal/green-screen";
// Custo estimado em dólares (com margem); confira no painel do fal.ai.
const USD_IMAGEM = 0.02;
const USD_VIDEO_SEGUNDO = 0.03;
const MAX_SEGUNDOS = 60;

type Corpo = { tipo: "imagem" | "video"; caminho?: string; url?: string };

/** Procura o link do arquivo pronto na resposta (os modelos usam nomes de campo diferentes). */
function linkDoResultado(d: Record<string, unknown>, tipo: Corpo["tipo"]): string | null {
  const campos = tipo === "imagem" ? ["image", "images", "output", "result"] : ["video", "videos", "output", "result"];
  for (const k of campos) {
    const v = d[k] as unknown;
    if (typeof v === "string" && v.startsWith("http")) return v;
    if (Array.isArray(v) && v[0] && typeof v[0] === "object" && typeof (v[0] as { url?: string }).url === "string") return (v[0] as { url: string }).url;
    if (v && typeof v === "object" && typeof (v as { url?: string }).url === "string") return (v as { url: string }).url;
  }
  for (const k of ["video_url", "image_url", "url"]) if (typeof d[k] === "string") return d[k] as string;
  return null;
}

/** Tira o fundo de uma foto ou de um vídeo curto (para usar como sobreposição no editor). */
export async function POST(req: Request) {
  let ctx: Contexto | null = null;
  let reserva: { ref: string; descricao: string } | null = null;
  let creditos = 0, usd = 0;
  try {
    const c = (await req.json()) as Corpo;
    if (c.tipo !== "imagem" && c.tipo !== "video") throw new ErroHttp(400, "Tipo inválido.");
    const chave = MODO_NUVEM ? process.env.FAL_KEY : req.headers.get("x-fal-key");
    if (!chave) throw new ErroHttp(400, "Chave do fal.ai não configurada.");
    let url: string;
    if (MODO_NUVEM) {
      ctx = await contexto(req);
      if (!c.caminho) throw new ErroHttp(400, "Arquivo não informado.");
      conferirCaminho(ctx, c.caminho);
      const bytes = await tamanhoDoArquivo(c.caminho);
      if (bytes && bytes > 200 * 1024 * 1024) throw new ErroHttp(400, "Arquivo grande demais (máximo 200 MB).");
      if (c.tipo === "video") {
        const seg = (await duracaoDoVideo(c.caminho)) ?? (bytes ? bytes / 500_000 : MAX_SEGUNDOS);
        if (seg > MAX_SEGUNDOS + 0.5) throw new ErroHttp(400, `Para tirar o fundo, use um vídeo de até ${MAX_SEGUNDOS} segundos (corte antes).`);
        usd = Math.max(1, Math.ceil(seg)) * USD_VIDEO_SEGUNDO;
      } else usd = USD_IMAGEM;
      creditos = usdParaCreditos(ctx, usd);
      reserva = await reservar(ctx, { max: creditos, minimo: creditos, descricao: c.tipo === "video" ? "Remover fundo do vídeo" : "Remover fundo da foto" });
      url = await linkDeLeitura(c.caminho, 3600);
    } else {
      if (!c.url?.startsWith("https://")) throw new ErroHttp(400, "Arquivo não informado.");
      url = c.url;
    }
    const fal = createFalClient({ credentials: chave });
    const r = await fal.subscribe(c.tipo === "video" ? MODELO_VIDEO : MODELO_IMAGEM, {
      input: c.tipo === "video" ? { video_url: url } : { image_url: url },
    });
    const link = linkDoResultado((r.data ?? {}) as Record<string, unknown>, c.tipo);
    if (!link) throw new ErroHttp(502, "A IA não devolveu o arquivo sem fundo. Tente de novo.");
    if (ctx && reserva) await acertar(ctx, reserva.ref, creditos, { custoUsd: usd, descricao: reserva.descricao });
    return comSaldo(Response.json({ url: link, fundoVerde: c.tipo === "video" }), ctx);
  } catch (erro) {
    if (ctx && reserva) await acertar(ctx, reserva.ref, 0).catch(() => {});
    if (erro && typeof erro === "object" && "body" in erro) {
      return Response.json({ error: `Erro do fal.ai: ${mensagemErroFal(erro)}` }, { status: 500 });
    }
    return responderErro(erro);
  }
}
