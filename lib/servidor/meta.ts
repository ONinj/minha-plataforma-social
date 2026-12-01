import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { sql } from "./contexto";

/**
 * Avisos que a Meta manda sozinha (exigidos na análise do app):
 * - quando a pessoa remove o Galhos pelo Instagram (desautorizar);
 * - quando a pessoa pede para apagar os dados (exclusão).
 * Os dois chegam como "signed_request", assinado com a chave secreta do app.
 */

function base64url(s: string) {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

/** Confere a assinatura e devolve o conteúdo (ou null se for falso). */
export function lerSignedRequest(signed: string | null | undefined): { user_id?: string; algorithm?: string } | null {
  const segredo = process.env.INSTAGRAM_APP_SECRET;
  if (!signed || !segredo || !signed.includes(".")) return null;
  const [assinatura, conteudo] = signed.split(".", 2);
  const esperada = createHmac("sha256", segredo).update(conteudo).digest();
  const recebida = base64url(assinatura);
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;
  try {
    const dados = JSON.parse(base64url(conteudo).toString("utf8"));
    if (dados.algorithm && String(dados.algorithm).toUpperCase() !== "HMAC-SHA256") return null;
    return dados;
  } catch {
    return null;
  }
}

/** Lê o signed_request do corpo (formulário ou JSON). */
export async function signedDoPedido(req: Request): Promise<string | null> {
  const tipo = req.headers.get("content-type") ?? "";
  const texto = await req.text();
  if (tipo.includes("application/json")) {
    try {
      return JSON.parse(texto).signed_request ?? null;
    } catch {
      return null;
    }
  }
  return new URLSearchParams(texto).get("signed_request");
}

/**
 * Apaga a conexão com o Instagram dessa pessoa (token, @ e id) e cancela o que ia sair por ela.
 * Com `tudo`, também apaga os links e ids dos posts publicados (dados vindos do Instagram).
 */
export async function apagarDadosDoInstagram(igUserId: string, tudo: boolean) {
  const db = sql();
  const perfis = await db`delete from conexoes_instagram where ig_user_id = ${igUserId} returning perfil_id, conta_id`;
  for (const p of perfis) {
    await db`update publicacoes set status = 'cancelada', erro = 'Instagram desconectado', atualizado_em = now()
      where perfil_id = ${p.perfil_id} and conta_id = ${p.conta_id} and status in ('agendada', 'erro')`;
    if (tudo)
      await db`update publicacoes set ig_media_id = null, permalink = null, containers = null, atualizado_em = now()
        where perfil_id = ${p.perfil_id} and conta_id = ${p.conta_id}`;
  }
  return perfis.length;
}

export function codigoDeConfirmacao() {
  return `GLH-${randomBytes(5).toString("hex").toUpperCase()}`;
}
