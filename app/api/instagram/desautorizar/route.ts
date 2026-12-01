import { apagarDadosDoInstagram, lerSignedRequest, signedDoPedido } from "@/lib/servidor/meta";

export const runtime = "nodejs";

/** A Meta chama aqui quando a pessoa remove o Galhos pelo Instagram: a conexão é apagada na hora. */
export async function POST(req: Request) {
  const dados = lerSignedRequest(await signedDoPedido(req));
  if (!dados?.user_id) return Response.json({ erro: "Pedido inválido." }, { status: 400 });
  try {
    await apagarDadosDoInstagram(String(dados.user_id), false);
  } catch (e) {
    console.error("desautorizar instagram:", e);
  }
  return Response.json({ ok: true });
}
