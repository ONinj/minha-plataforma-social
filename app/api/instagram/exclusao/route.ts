import { apagarDadosDoInstagram, codigoDeConfirmacao, lerSignedRequest, signedDoPedido } from "@/lib/servidor/meta";

export const runtime = "nodejs";

/**
 * A Meta chama aqui quando a pessoa pede para apagar os dados dela.
 * Apagamos tudo o que veio do Instagram e devolvemos um código e o endereço onde ela vê a confirmação.
 */
export async function POST(req: Request) {
  const dados = lerSignedRequest(await signedDoPedido(req));
  if (!dados?.user_id) return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  const codigo = codigoDeConfirmacao();
  try {
    await apagarDadosDoInstagram(String(dados.user_id), true);
  } catch (e) {
    console.error("exclusao instagram:", e);
  }
  const base = process.env.SITE_URL?.trim().replace(/\/+$/, "") || new URL(req.url).origin;
  return Response.json({ url: `${base}/exclusao-de-dados?codigo=${codigo}`, confirmation_code: codigo });
}
