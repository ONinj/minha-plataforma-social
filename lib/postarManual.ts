"use client";

import type { Agendamento, Midia } from "./tipos";

/**
 * "Postar em um toque": copia a legenda e abre o compartilhar do celular já com a arte ou o vídeo,
 * para a pessoa escolher o Instagram e colar a legenda. No computador, baixa os arquivos.
 * Os arquivos são preparados antes do toque (o celular só deixa compartilhar logo após o toque).
 */

type StoreMin = { lerBlob: (id: string) => Promise<Blob | undefined>; obter: () => { midias: Midia[] } };

const preparados = new Map<string, Promise<File[]>>();
const chave = (a: Agendamento) => `${a.id}:${a.midias.join(",")}`;

function extensao(mime: string, tipo: Midia["tipo"]) {
  const fim = mime.split("/")[1]?.split(";")[0];
  if (fim === "jpeg") return "jpg";
  if (fim === "quicktime") return "mov";
  return fim || (tipo === "video" ? "mp4" : "png");
}

/** Lê do aparelho (ou da nuvem) os arquivos do post, uma vez só. */
export function prepararArquivos(store: StoreMin, a: Agendamento): Promise<File[]> {
  const k = chave(a);
  let p = preparados.get(k);
  if (!p) {
    p = Promise.all(
      a.midias.map(async (id, i) => {
        const blob = await store.lerBlob(id);
        if (!blob) return null;
        const m = store.obter().midias.find((x) => x.id === id);
        const tipo = m?.tipo ?? (blob.type.startsWith("video") ? "video" : "imagem");
        const mime = blob.type || m?.mime || (tipo === "video" ? "video/mp4" : "image/png");
        // Sem acentos: alguns navegadores trocam o nome inteiro por "download" quando há acento.
        const base = (a.titulo || "post").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "post";
        const nome = `${base}-${i + 1}.${extensao(mime, tipo)}`;
        return new File([blob], nome, { type: mime });
      }),
    ).then((l) => l.filter((f): f is File => !!f));
    p.catch(() => preparados.delete(k));
    preparados.set(k, p);
  }
  return p;
}

export function textoDoPost(a: Agendamento) {
  return [a.legenda, a.hashtags].filter(Boolean).join("\n\n");
}

export type ResultadoPostar = "compartilhado" | "baixado" | "cancelado" | "sem_arquivo";

/** Chamar direto no clique. */
export async function postarNoInstagram(store: StoreMin, a: Agendamento): Promise<ResultadoPostar> {
  const texto = textoDoPost(a);
  const copia = texto ? navigator.clipboard?.writeText(texto).catch(() => {}) : undefined;
  const arquivos = await prepararArquivos(store, a);
  await copia;
  if (!arquivos.length) return "sem_arquivo";

  const dados: ShareData = { files: arquivos, title: a.titulo };
  if (typeof navigator.share === "function" && navigator.canShare?.(dados)) {
    try {
      await navigator.share(dados);
      return "compartilhado";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelado";
      // Sem permissão (o toque "expirou") ou outro problema: cai para o download.
    }
  }
  for (const f of arquivos) {
    const url = URL.createObjectURL(f);
    const link = document.createElement("a");
    link.href = url;
    link.download = f.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return "baixado";
}

/** Posts que já passaram da hora e ainda não foram postados (nem vão sair sozinhos). */
export function horaDePostar(agendamentos: Agendamento[], agora = Date.now()): Agendamento[] {
  const auto = (a: Agendamento) => a.publicarAuto && a.publicacao && a.publicacao.status !== "cancelada" && a.publicacao.status !== "erro";
  return agendamentos
    .filter((a) => (a.status === "a_programar" || a.status === "programado") && !auto(a))
    .filter((a) => {
      const t = new Date(a.data).getTime();
      return t <= agora && t > agora - 3 * 24 * 3600 * 1000;
    })
    .sort((x, y) => x.data.localeCompare(y.data));
}
