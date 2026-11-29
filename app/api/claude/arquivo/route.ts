import Anthropic, { toFile } from "@anthropic-ai/sdk";
import { MODO_NUVEM, ErroHttp, chaveAnthropic, contexto, responderErro, sql } from "@/lib/servidor/contexto";

export const runtime = "nodejs";

const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 3 * 1024 * 1024;

/**
 * Guarda uma imagem nos arquivos da Anthropic e devolve o id.
 * A conversa passa a carregar só esse id (em vez da imagem inteira), então fica leve para salvar e enviar.
 */
export async function POST(req: Request) {
  try {
    const ctx = MODO_NUVEM ? await contexto(req) : null;
    const c = (await req.json()) as { base64?: string; tipo?: string };
    const tipo = TIPOS.includes(c.tipo ?? "") ? c.tipo! : "image/jpeg";
    const bytes = Buffer.from(String(c.base64 ?? ""), "base64");
    if (!bytes.length || bytes.length > MAX_BYTES) throw new ErroHttp(400, "Imagem vazia ou grande demais.");
    const apiKey = chaveAnthropic(req);
    if (!apiKey) throw new ErroHttp(400, "Chave da Anthropic não configurada.");
    if (ctx) {
      // Confere antes se a tabela existe (sem ela, o navegador manda a imagem do jeito antigo).
      await sql()`select 1 from claude_arquivos limit 1`;
    }
    const client = new Anthropic({ apiKey });
    const arquivo = await client.files.upload({ file: await toFile(bytes, `imagem.${tipo.split("/")[1]}`, { type: tipo }) });
    if (ctx) await sql()`insert into claude_arquivos (file_id, conta_id) values (${arquivo.id}, ${ctx.conta.id}::uuid) on conflict do nothing`;
    return Response.json({ file_id: arquivo.id });
  } catch (e) {
    if (String((e as { code?: string }).code) === "42P01") {
      return responderErro(new ErroHttp(503, "Falta rodar a atualização 011 do banco; usando o envio antigo."));
    }
    return responderErro(e);
  }
}
