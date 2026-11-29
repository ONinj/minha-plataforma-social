"use client";

import { api, enviarArquivo, MODO_NUVEM } from "./nuvem";
import { extrairQuadros, urlNoFal } from "./biblioteca";
import { chamarClaude } from "./servicos";
import { textoDoPerfil } from "./perfil";
import type { useStore } from "./store";
import type { Midia } from "./tipos";
import { blobParaBase64, reduzirImagem } from "./util";

type Store = ReturnType<typeof useStore>;

export type Palavra = { inicio: number; fim: number; texto: string };
export type Formato = "9:16" | "1:1" | "4:5" | "original";
export type PlanoEdicao = {
  titulo: string;
  resumo: string;
  encaixe: string;
  formato: Formato;
  cortes: { inicio: number; fim: number }[];
  legendas: { ativo: boolean; posicao: "baixo" | "meio" | "topo"; cor: string; destaque: string; tamanho: "p" | "m" | "g"; maiusculas: boolean };
  textos: { texto: string; inicio: number; fim: number; posicao: "topo" | "meio" | "baixo" }[];
  logo: { ativo: boolean; posicao: "topo-direita" | "topo-esquerda" | "baixo-direita" | "baixo-esquerda" };
  post: { tipo: "reels" | "story"; legenda: string; hashtags: string; data: string | null };
};

// ---------------- 1. Transcrição com o tempo de cada palavra ----------------

/** Transcreve o vídeo. Devolve as palavras com tempo (vazio se não houver fala ou se a transcrição falhar). */
export async function transcrever(store: Store, midia: Midia, blob: Blob): Promise<{ texto: string; palavras: Palavra[] }> {
  let r: { texto: string; trechos: Palavra[] };
  if (MODO_NUVEM) {
    const caminho = await enviarArquivo(midia.id, blob);
    r = await api("/api/transcrever", { corpo: { caminho } });
  } else {
    const url = await urlNoFal(store, midia, blob);
    const resp = await fetch("/api/transcrever", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-fal-key": store.obter().config.chaveFal },
      body: JSON.stringify({ url }),
    });
    r = await resp.json();
    if (!resp.ok) throw new Error((r as unknown as { error?: string }).error ?? "Falha na transcrição.");
  }
  return { texto: r.texto, palavras: emPalavras(r.trechos ?? []) };
}

/** Se vierem frases em vez de palavras, divide o tempo de cada frase entre as palavras dela. */
function emPalavras(trechos: Palavra[]): Palavra[] {
  const saida: Palavra[] = [];
  for (const t of trechos) {
    const partes = t.texto.split(/\s+/).filter(Boolean);
    if (partes.length <= 1) {
      saida.push(t);
      continue;
    }
    const passo = Math.max(0.05, (t.fim - t.inicio) / partes.length);
    partes.forEach((p, i) => saida.push({ texto: p, inicio: t.inicio + i * passo, fim: t.inicio + (i + 1) * passo }));
  }
  return saida;
}

/** Junta as palavras em frases com tempo (para o Claude ler sem gastar muito). */
export function frases(palavras: Palavra[]): Palavra[] {
  const r: Palavra[] = [];
  let atual: Palavra | null = null;
  let n = 0;
  for (const p of palavras) {
    if (atual && (p.inicio - atual.fim > 0.6 || n >= 12)) {
      r.push(atual);
      atual = null;
    }
    if (!atual) {
      atual = { ...p };
      n = 1;
    } else {
      atual.texto += ` ${p.texto}`;
      atual.fim = p.fim;
      n++;
    }
  }
  if (atual) r.push(atual);
  return r;
}

// ---------------- 2. Plano de edição feito pelo Claude ----------------

const SISTEMA_EDITOR = `Você é o editor de vídeo de uma plataforma de social media. Recebe um vídeo bruto gravado pelo usuário (como algumas imagens tiradas do vídeo, em ordem, e a transcrição com o tempo de cada frase), o guia da marca, o calendário do perfil e o pedido do usuário. Você não assiste ao vídeo inteiro: decida pelos quadros e pela transcrição.

Monte um plano de edição para Instagram e responda SOMENTE com um JSON válido, sem texto antes ou depois:
{"titulo": "...", "resumo": "...", "encaixe": "...", "formato": "9:16", "cortes": [{"inicio": 0.0, "fim": 0.0}],
 "legendas": {"ativo": true, "posicao": "baixo", "cor": "#FFFFFF", "destaque": "#FFD400", "tamanho": "m", "maiusculas": false},
 "textos": [{"texto": "...", "inicio": 0.0, "fim": 0.0, "posicao": "topo"}],
 "logo": {"ativo": false, "posicao": "topo-direita"},
 "post": {"tipo": "reels", "legenda": "...", "hashtags": "...", "data": "YYYY-MM-DDTHH:mm"}}

Regras:
- "cortes": os trechos do vídeo ORIGINAL que ficam, em ordem, em segundos. Tire silêncios longos (mais de 0,7 s), gaguejadas, frases repetidas, "ééé", começos falsos e o que não interessa. Não corte uma palavra no meio: use os tempos da transcrição. Sem fala, corte pelo que os quadros mostram.
- Os 2 primeiros segundos precisam prender: comece pela frase mais forte, se fizer sentido.
- Respeite a duração pedida; sem pedido, reels de 15 a 45 s e story de até 15 s.
- "textos": no máximo 3, curtos (até 6 palavras), com tempo no vídeo FINAL (já cortado). Use para o gancho e a chamada para ação.
- Cores das legendas e dos textos: as da marca, se o guia tiver; senão branco com destaque amarelo.
- "logo": ative só se o perfil tiver logo (o pedido diz) e combinar com o vídeo.
- "formato": 9:16 para reels/stories, salvo pedido diferente.
- "encaixe": em uma ou duas frases, onde este vídeo entra no planejamento/calendário do perfil (data ou lacuna sugerida e por quê).
- "post": legenda pronta no tom da marca, hashtags e a data sugerida (ou null).
- "resumo": em 2 ou 3 frases simples, o que você cortou e fez, para o usuário entender.`;

/** Pede ao Claude o plano de edição. */
export async function planejarEdicao(
  store: Store,
  midia: Midia,
  blob: Blob,
  palavras: Palavra[],
  pedido: string,
  temLogo: boolean,
): Promise<PlanoEdicao> {
  const { duracao, quadros } = await extrairQuadros(blob);
  const dur = duracao ?? 0;
  const imagens = await Promise.all(
    quadros.slice(0, 8).map(async (q) => {
      const r = await reduzirImagem(q, 640);
      return { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: await blobParaBase64(r) } };
    }),
  );
  const { agendamentos } = store.obter();
  const hoje = new Date().toISOString().slice(0, 10);
  const calendario = agendamentos
    .filter((a) => a.status !== "cancelado" && a.data.slice(0, 10) >= hoje)
    .slice(0, 30)
    .map((a) => `- ${a.data.replace("T", " ")} · ${a.tipo} · ${a.titulo} (${a.status})`)
    .join("\n");
  const transcricao = frases(palavras)
    .map((f) => `[${f.inicio.toFixed(1)}–${f.fim.toFixed(1)}] ${f.texto}`)
    .join("\n");
  const texto = `${textoDoPerfil(store)}

Hoje: ${hoje}. Duração do vídeo: ${dur.toFixed(1)} s. ${quadros.length} quadros acima, em ordem, espalhados pelo vídeo. Perfil ${temLogo ? "TEM" : "não tem"} logo salvo.

Calendário do perfil (próximos):
${calendario || "(vazio)"}

Transcrição (segundos):
${transcricao || "(sem fala detectada)"}

Pedido do usuário: ${pedido.trim() || "Faça a melhor edição para um reels deste perfil."}`;
  const resposta = await chamarClaude(store, {
    system: SISTEMA_EDITOR,
    uso: "Editor de vídeo",
    messages: [{ role: "user", content: [...imagens, { type: "text", text: texto }] }],
  });
  const bruto = resposta.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const json = JSON.parse(bruto.slice(bruto.indexOf("{"), bruto.lastIndexOf("}") + 1)) as Partial<PlanoEdicao>;
  return normalizarPlano(json, dur);
}

/** Garante que o plano faz sentido (tempos dentro do vídeo, sem sobreposição, valores conhecidos). */
export function normalizarPlano(p: Partial<PlanoEdicao>, duracao: number): PlanoEdicao {
  const max = duracao > 0 ? duracao : 3600;
  let cortes = (p.cortes ?? [])
    .map((c) => ({ inicio: Math.max(0, Number(c.inicio) || 0), fim: Math.min(max, Number(c.fim) || 0) }))
    .filter((c) => c.fim - c.inicio >= 0.3)
    .sort((a, b) => a.inicio - b.inicio);
  const juntos: { inicio: number; fim: number }[] = [];
  for (const c of cortes) {
    const ult = juntos[juntos.length - 1];
    if (ult && c.inicio <= ult.fim + 0.05) ult.fim = Math.max(ult.fim, c.fim);
    else juntos.push({ ...c });
  }
  cortes = juntos.length ? juntos : [{ inicio: 0, fim: max }];
  const formatos: Formato[] = ["9:16", "1:1", "4:5", "original"];
  const cor = (c: unknown, padrao: string) => (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : padrao);
  const l = p.legendas ?? ({} as PlanoEdicao["legendas"]);
  return {
    titulo: String(p.titulo ?? "Vídeo editado").slice(0, 80),
    resumo: String(p.resumo ?? ""),
    encaixe: String(p.encaixe ?? ""),
    formato: formatos.includes(p.formato as Formato) ? (p.formato as Formato) : "9:16",
    cortes,
    legendas: {
      ativo: l.ativo !== false,
      posicao: ["baixo", "meio", "topo"].includes(l.posicao) ? l.posicao : "baixo",
      cor: cor(l.cor, "#FFFFFF"),
      destaque: cor(l.destaque, "#FFD400"),
      tamanho: ["p", "m", "g"].includes(l.tamanho) ? l.tamanho : "m",
      maiusculas: !!l.maiusculas,
    },
    textos: (p.textos ?? [])
      .slice(0, 5)
      .map((t) => ({ texto: String(t.texto ?? "").slice(0, 60), inicio: Math.max(0, Number(t.inicio) || 0), fim: Math.max(0, Number(t.fim) || 0), posicao: (["topo", "meio", "baixo"].includes(t.posicao) ? t.posicao : "topo") as "topo" }))
      .filter((t) => t.texto && t.fim > t.inicio),
    logo: { ativo: !!p.logo?.ativo, posicao: (["topo-direita", "topo-esquerda", "baixo-direita", "baixo-esquerda"].includes(p.logo?.posicao ?? "") ? p.logo!.posicao : "topo-direita") },
    post: {
      tipo: p.post?.tipo === "story" ? "story" : "reels",
      legenda: String(p.post?.legenda ?? ""),
      hashtags: String(p.post?.hashtags ?? ""),
      data: typeof p.post?.data === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(p.post.data) ? p.post.data.slice(0, 16) : null,
    },
  };
}

export function duracaoFinal(plano: PlanoEdicao) {
  return plano.cortes.reduce((s, c) => s + (c.fim - c.inicio), 0);
}

// ---------------- Remover fundo (foto ou vídeo curto) ----------------

/** Tira o fundo com IA. Devolve o arquivo novo (PNG transparente, ou vídeo com fundo verde para o chroma key). */
export async function removerFundo(store: Store, midia: Midia, blob: Blob): Promise<{ blob: Blob; fundoVerde: boolean }> {
  const tipo = midia.tipo;
  let r: { url: string; fundoVerde: boolean };
  if (MODO_NUVEM) {
    const caminho = await enviarArquivo(midia.id, blob);
    r = await api("/api/fal/remover-fundo", { corpo: { tipo, caminho } });
  } else {
    const url = await urlNoFal(store, midia, blob);
    const resp = await fetch("/api/fal/remover-fundo", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-fal-key": store.obter().config.chaveFal },
      body: JSON.stringify({ tipo, url }),
    });
    r = await resp.json();
    if (!resp.ok) throw new Error((r as unknown as { error?: string }).error ?? "Falha ao remover o fundo.");
  }
  const arq = await fetch(r.url);
  if (!arq.ok) throw new Error("Não consegui baixar o arquivo sem fundo.");
  return { blob: await arq.blob(), fundoVerde: r.fundoVerde };
}
