import type { MensagemClaude } from "./tipos";
import { PREFIXO_PERFIL } from "./perfil-prefixo";

/** Nome, @ e descrição do perfil ativo, no formato que o Claude recebe. */
export function textoDoPerfil(store: { marca: { nome: string; arroba: string; perfil: string; guia?: string } }): string {
  const { nome, arroba, perfil, guia } = store.marca;
  const base = `Perfil: ${nome}${arroba ? ` (@${arroba})` : ""}\n${perfil.trim() || "(descrição ainda não preenchida)"}`;
  return guia?.trim() ? `${base}\n\nGuia da marca (siga em tudo o que criar):\n${guia.trim()}` : base;
}

const PREFIXO = PREFIXO_PERFIL;

/**
 * O Claude exige que o texto de sistema e o histórico não mudem durante a conversa.
 * Por isso, quando o perfil da marca muda, ele entra como uma nova mensagem de sistema
 * no fim da conversa (em vez de editar o texto de sistema). Devolve a mensagem a
 * acrescentar, ou null se o perfil enviado por último ainda é o atual.
 */
export function mensagemDePerfil(chat: MensagemClaude[], perfil: string): MensagemClaude | null {
  const atual = perfil.trim();
  // O último perfil enviado (ignora as mensagens de ajuste de esforço).
  const ultimo = [...chat].reverse().find((m) => m.role === "system" && typeof m.content === "string" && m.content.startsWith(PREFIXO));
  const enviado =
    ultimo && typeof ultimo.content === "string" && ultimo.content.startsWith(PREFIXO)
      ? ultimo.content.slice(PREFIXO.length)
      : "";
  if (atual === enviado) return null;
  return { role: "system", content: PREFIXO + (atual || "(perfil apagado pelo usuário)") };
}

export function eMensagemDePerfil(m: MensagemClaude): boolean {
  return m.role === "system" && typeof m.content === "string" && m.content.startsWith(PREFIXO);
}
