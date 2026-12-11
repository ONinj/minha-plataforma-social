import { PRECO_PADRAO, iaImagem, pedidoDeImagem } from "@/lib/catalogoIA";
import { clienteFal, enviarImagemFal, mensagemErroFal } from "@/lib/fal";
import {
  MODO_NUVEM,
  comSaldo,
  contexto,
  acertar,
  exigirRecurso,
  reservar,
  responderErro,
  usdParaCreditos,
  type Contexto,
} from "@/lib/servidor/contexto";

export const runtime = "nodejs";
export const maxDuration = 300;

type Corpo = {
  modelo: string; // id do catálogo (lib/catalogoIA), ex.: "google/nano-banana-3"
  prompt: string;
  proporcao?: string;
  referencias?: { mimeType: string; base64: string }[];
};

// Gera (ou edita, quando há imagens de referência) uma imagem no fal.ai e devolve os arquivos.
export async function POST(req: Request) {
  let ctx: Contexto | null = null;
  try {
    const c = (await req.json()) as Corpo;
    let custo = 0;
    let usd = 0;
    if (!iaImagem(c.modelo)) return Response.json({ error: "IA de imagem desconhecida." }, { status: 400 });
    if (MODO_NUVEM) {
      ctx = await contexto(req);
      exigirRecurso(ctx.recursos.imagem.includes(c.modelo), "Este modelo de imagem não está no seu plano.");
      usd = ctx.precos.imagem[c.modelo] ?? PRECO_PADRAO.imagem[c.modelo] ?? 0.15;
      custo = usdParaCreditos(ctx, usd);
    }
    const fal = clienteFal(req);
    if (!fal) return Response.json({ error: "Chave do fal.ai não configurada." }, { status: 400 });
    if ((c.referencias?.length ?? 0) > 8) return Response.json({ error: "Use no máximo 8 imagens de referência." }, { status: 400 });
    // Reserva o valor da imagem ANTES de gerar (pedidos ao mesmo tempo não usam o mesmo saldo).
    const reserva = ctx ? await reservar(ctx, { max: custo, minimo: custo, descricao: `Imagem · ${iaImagem(c.modelo)?.nome ?? c.modelo}` }) : null;
    try {

    // Cada IA tem seus campos (proporção ou tamanho, quantidade...): o catálogo monta o pedido certo.
    const urlsReferencia = c.referencias?.length ? await Promise.all(c.referencias.map((r) => enviarImagemFal(fal, r))) : undefined;
    const { endpoint, input } = pedidoDeImagem(c.modelo, { prompt: c.prompt, proporcao: c.proporcao, urlsReferencia })!;

    const resultado = await fal.subscribe(endpoint, { input });
    const dados = resultado.data as { images?: { url: string; content_type?: string }[]; description?: string };

    const imagens = [];
    for (const img of dados.images ?? []) {
      const resp = await fetch(img.url);
      if (!resp.ok) continue;
      imagens.push({
        mimeType: resp.headers.get("content-type") ?? img.content_type ?? "image/png",
        base64: Buffer.from(await resp.arrayBuffer()).toString("base64"),
      });
    }
    if (ctx && reserva) {
      // Cobra só o que foi entregue (num_images = 1; sem imagem, devolve a reserva).
      await acertar(ctx, reserva.ref, custo * Math.min(imagens.length, 1), { custoUsd: usd * Math.min(imagens.length, 1), descricao: reserva.descricao });
    }
    return comSaldo(Response.json({ imagens, texto: dados.description ?? "" }), ctx);
    } catch (erro) {
      if (ctx && reserva) await acertar(ctx, reserva.ref, 0).catch(() => {});
      throw erro;
    }
  } catch (erro) {
    if (erro && typeof erro === "object" && "body" in erro) {
      return Response.json({ error: `Erro do fal.ai: ${mensagemErroFal(erro)}` }, { status: 500 });
    }
    return responderErro(erro);
  }
}
