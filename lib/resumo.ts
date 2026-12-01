import type { MensagemClaude } from "./tipos";

/**
 * Depois de um resumo automático (bloco "compaction"), a API ignora tudo o que veio antes dele.
 * Então o site manda só do resumo em diante, e as decisões do site (perfil, esforço, aprendizados)
 * olham só esse trecho: o que ficou antes do resumo a IA já não vê.
 */
export function inicioDoResumo(chat: MensagemClaude[]): number {
  for (let i = chat.length - 1; i >= 0; i--) {
    const c = chat[i].content;
    if (
      chat[i].role === "assistant" &&
      Array.isArray(c) &&
      c.some((b) => (b as { type?: string; content?: unknown }).type === "compaction" && (b as { content?: unknown }).content != null)
    )
      return i;
  }
  return -1;
}

export function desdeOResumo(chat: MensagemClaude[]): MensagemClaude[] {
  const i = inicioDoResumo(chat);
  return i > 0 ? chat.slice(i) : chat;
}

/** Começo da mensagem que leva o resumo da conversa anterior para uma conversa nova. */
export const PREFIXO_RESUMO_ANTERIOR = "[Resumo da conversa anterior com o gerente]";

export function eResumoAnterior(texto: string) {
  return texto.startsWith(PREFIXO_RESUMO_ANTERIOR);
}

/** Conversa em texto simples (para a IA resumir sem precisar das ferramentas). */
export function transcricao(chat: MensagemClaude[], limite = 120_000): string {
  const linhas: string[] = [];
  const curto = (s: string, n = 600) => (s.length > n ? `${s.slice(0, n)}…` : s);
  for (const m of desdeOResumo(chat)) {
    if (m.role === "system") continue;
    const blocos = typeof m.content === "string" ? [{ type: "text", text: m.content }] : (m.content as unknown as Record<string, unknown>[]);
    for (const b of blocos) {
      const tipo = b.type as string;
      if (tipo === "text") {
        const t = String(b.text ?? "");
        if (t.startsWith("[Aprendizados")) continue;
        linhas.push(`${m.role === "user" ? "Usuário" : "Gerente"}: ${m.role === "user" ? t : curto(t, 2000)}`);
      } else if (tipo === "compaction" && b.content) linhas.push(`(Resumo anterior) ${String(b.content)}`);
      else if (tipo === "tool_use") linhas.push(`Gerente usou ${String(b.name)}: ${curto(JSON.stringify(b.input ?? {}), 400)}`);
      else if (tipo === "tool_result") {
        const c = b.content;
        const texto = typeof c === "string" ? c : Array.isArray(c) ? c.filter((x) => x?.type === "text").map((x) => x.text).join(" ") : "";
        if (texto) linhas.push(`Resultado: ${curto(texto)}`);
      }
    }
  }
  const tudo = linhas.join("\n");
  // Se for enorme, fica com o final (o mais recente importa mais).
  return tudo.length > limite ? `…${tudo.slice(-limite)}` : tudo;
}
