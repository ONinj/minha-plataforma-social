/**
 * Catálogo das IAs de imagem e vídeo (todas pelo fal.ai). É o único lugar que sabe o nome de cada uma,
 * o endereço no fal.ai e quais campos ela aceita. Usado pelo servidor (montar o pedido, conferir o que é
 * permitido) e pelas telas (nomes e opções). Preços ficam na tabela de preços da plataforma (banco),
 * com os valores de PRECO_PADRAO como reserva.
 *
 * Fontes (dez/2026): ranking Artificial Analysis (votos às cegas) e preços das páginas do fal.ai.
 */

export type IAImagem = {
  id: string;
  nome: string;
  descricao: string;
  /** Endereço para criar do zero e para editar com imagens de referência. */
  criar: string;
  editar: string;
  formato: "proporcao" | "tamanho"; // aspect_ratio ("4:5") ou image_size ("portrait_4_3")
  extra?: Record<string, unknown>;
  /** Não aceita num_images. */
  semQuantidade?: boolean;
  /** Fora de linha: aceito para quem ainda usa, mas não aparece para escolher. */
  antiga?: boolean;
};

export const IMAGENS: IAImagem[] = [
  {
    id: "google/nano-banana-3",
    nome: "Nano Banana 3",
    descricao: "Recomendado: ótima qualidade e barato",
    criar: "google/nano-banana-3",
    editar: "google/nano-banana-3/edit",
    formato: "proporcao",
    extra: { resolution: "1K", limit_generations: true },
  },
  {
    id: "microsoft/mai-image-2.7/flash",
    nome: "MAI-Image 2.7 Flash",
    descricao: "Econômico: muito barato e rápido",
    criar: "microsoft/mai-image-2.7/flash/text-to-image",
    editar: "microsoft/mai-image-2.7/flash/edit",
    formato: "tamanho",
    extra: { resolution: "1K" },
    semQuantidade: true,
  },
  {
    id: "microsoft/mai-image-2.7",
    nome: "MAI-Image 2.7",
    descricao: "O melhor para usar fotos de referência",
    criar: "microsoft/mai-image-2.7/text-to-image",
    editar: "microsoft/mai-image-2.7/edit",
    formato: "tamanho",
    extra: { resolution: "1K" },
    semQuantidade: true,
  },
  {
    id: "openai/gpt-image-2.6",
    nome: "GPT Image 2.6",
    descricao: "Qualidade máxima (bem mais caro)",
    criar: "openai/gpt-image-2.6/sunburst/text-to-image",
    editar: "openai/gpt-image-2.6/sunburst/edit",
    formato: "tamanho",
    extra: { quality: "high" },
  },
  // Antigas (seguem funcionando para quem já usa).
  { id: "fal-ai/nano-banana-2", nome: "Nano Banana 2", descricao: "Antigo", criar: "fal-ai/nano-banana-2", editar: "fal-ai/nano-banana-2/edit", formato: "proporcao", antiga: true },
  { id: "fal-ai/nano-banana-pro", nome: "Nano Banana Pro", descricao: "Antigo", criar: "fal-ai/nano-banana-pro", editar: "fal-ai/nano-banana-pro/edit", formato: "proporcao", antiga: true },
  { id: "fal-ai/nano-banana", nome: "Nano Banana", descricao: "Antigo", criar: "fal-ai/nano-banana", editar: "fal-ai/nano-banana/edit", formato: "proporcao", antiga: true },
];

export type IAVideo = {
  id: string;
  nome: string;
  descricao: string;
  /** "rapido" = aba Vídeo (o antigo Veo); "seedance" = aba Seedance (aceita vídeo de referência). */
  grupo: "rapido" | "seedance";
  resolucao?: string; // resolução fixa usada nesta IA (as do grupo "rapido")
  duracoes: { min: number; max: number; padrao: number };
  antiga?: boolean;
};

export const VIDEOS: IAVideo[] = [
  { id: "minimax/h3", nome: "MiniMax H3", descricao: "Recomendado: ótimo e barato (768p)", grupo: "rapido", resolucao: "768P", duracoes: { min: 5, max: 10, padrao: 8 } },
  { id: "sand-ai/magi-2", nome: "MAGI-2", descricao: "O melhor para animar uma foto (1080p)", grupo: "rapido", duracoes: { min: 4, max: 10, padrao: 8 } },
  { id: "alibaba/wan-3.0", nome: "Wan 3.0", descricao: "Ótimo a partir de texto (720p)", grupo: "rapido", resolucao: "720p", duracoes: { min: 2, max: 10, padrao: 8 } },
  { id: "bytedance/seedance-2.5", nome: "Seedance 2.5", descricao: "Cinematográfico, aceita vídeo de referência", grupo: "seedance", duracoes: { min: 3, max: 12, padrao: 5 } },
  { id: "bytedance/seedance-2.5/flash", nome: "Seedance 2.5 Flash", descricao: "Seedance mais rápido e barato (até 720p)", grupo: "seedance", duracoes: { min: 4, max: 12, padrao: 5 } },
  // Antigas.
  { id: "fal-ai/veo3.1/lite", nome: "Veo 3.1 Lite", descricao: "Antigo", grupo: "rapido", duracoes: { min: 4, max: 8, padrao: 8 }, antiga: true },
  { id: "fal-ai/veo3.1/fast", nome: "Veo 3.1 Fast", descricao: "Antigo", grupo: "rapido", duracoes: { min: 4, max: 8, padrao: 8 }, antiga: true },
  { id: "fal-ai/veo3.1", nome: "Veo 3.1", descricao: "Antigo", grupo: "rapido", duracoes: { min: 4, max: 8, padrao: 8 }, antiga: true },
];

/** Preços de referência em US$ (iguais aos do fal.ai em dez/2026, um pouco acima nos cobrados por token). */
export const PRECO_PADRAO = {
  imagem: {
    "google/nano-banana-3": 0.045,
    "microsoft/mai-image-2.7/flash": 0.013,
    "microsoft/mai-image-2.7": 0.04,
    "openai/gpt-image-2.6": 0.22,
    "fal-ai/nano-banana-2": 0.08,
    "fal-ai/nano-banana-pro": 0.15,
    "fal-ai/nano-banana": 0.04,
  } as Record<string, number>,
  /** Vídeos do grupo "rapido": US$ por segundo na resolução fixa do catálogo. */
  veo_por_segundo: {
    "minimax/h3": 0.06,
    "sand-ai/magi-2": 0.1,
    "alibaba/wan-3.0": 0.1,
    "fal-ai/veo3.1/lite": 0.05,
    "fal-ai/veo3.1/fast": 0.15,
    "fal-ai/veo3.1": 0.4,
  } as Record<string, number>,
  seedance_por_segundo: { "480p": 0.2205, "720p": 0.473, "1080p": 1.164 } as Record<string, number>,
  seedance_flash_por_segundo: { "480p": 0.1345, "720p": 0.3024 } as Record<string, number>,
};

export const IMAGEM_PADRAO = "google/nano-banana-3";
export const VIDEO_PADRAO = "minimax/h3";
export const SEEDANCE_PADRAO = "bytedance/seedance-2.5";

export function iaImagem(id: string): IAImagem | undefined {
  return IMAGENS.find((m) => m.id === id);
}
export function iaVideo(id: string): IAVideo | undefined {
  return VIDEOS.find((m) => m.id === id);
}
export function nomeIA(id: string): string {
  return iaImagem(id)?.nome ?? iaVideo(id)?.nome ?? id.split("/").slice(-2).join(" ");
}

/** "4:5" → nome de tamanho das IAs que usam image_size (a mais próxima). */
export function tamanhoDaProporcao(proporcao?: string): string | undefined {
  if (!proporcao) return undefined;
  const [a, b] = proporcao.split(":").map(Number);
  if (!a || !b) return undefined;
  const r = a / b;
  const opcoes: [string, number][] = [
    ["square_hd", 1],
    ["portrait_4_3", 3 / 4],
    ["portrait_16_9", 9 / 16],
    ["landscape_4_3", 4 / 3],
    ["landscape_16_9", 16 / 9],
  ];
  return opcoes.reduce((m, o) => (Math.abs(Math.log(o[1] / r)) < Math.abs(Math.log(m[1] / r)) ? o : m))[0];
}

/** Monta o pedido de imagem para o fal.ai (endereço + campos) conforme a IA escolhida. */
export function pedidoDeImagem(
  id: string,
  p: { prompt: string; proporcao?: string; urlsReferencia?: string[] },
): { endpoint: string; input: Record<string, unknown> } | null {
  const ia = iaImagem(id);
  if (!ia) return null;
  const input: Record<string, unknown> = { prompt: p.prompt, output_format: "png", ...(ia.extra ?? {}) };
  if (!ia.semQuantidade) input.num_images = 1;
  if (ia.formato === "proporcao") {
    if (p.proporcao) input.aspect_ratio = p.proporcao;
  } else {
    const t = tamanhoDaProporcao(p.proporcao);
    if (t) input.image_size = t;
  }
  if (p.urlsReferencia?.length) {
    input.image_urls = p.urlsReferencia;
    return { endpoint: ia.editar, input };
  }
  return { endpoint: ia.criar, input };
}

/** Monta o pedido de vídeo para o fal.ai conforme a IA (sem vídeo de referência; esse é só do Seedance). */
export function pedidoDeVideo(
  id: string,
  p: { prompt: string; imagemUrl?: string; proporcao?: string; segundos?: number; resolucao?: string },
): { endpoint: string; input: Record<string, unknown> } | null {
  const ia = iaVideo(id);
  if (!ia) return null;
  const seg = Math.min(ia.duracoes.max, Math.max(ia.duracoes.min, Math.round(p.segundos ?? ia.duracoes.padrao)));
  const input: Record<string, unknown> = { prompt: p.prompt };
  const comImagem = !!p.imagemUrl;
  if (id.startsWith("fal-ai/veo")) {
    input.duration = `${[4, 6, 8].reduce((m, d) => (Math.abs(d - seg) < Math.abs(m - seg) ? d : m))}s`;
    if (p.proporcao) input.aspect_ratio = p.proporcao;
    if (comImagem) input.image_url = p.imagemUrl;
    return { endpoint: comImagem ? `${id}/image-to-video` : id, input };
  }
  if (id === "minimax/h3") {
    input.duration = seg;
    input.resolution = ia.resolucao;
    if (comImagem) input.image_url = p.imagemUrl;
    else if (p.proporcao) input.aspect_ratio = p.proporcao;
  } else if (id === "sand-ai/magi-2") {
    input.duration = seg;
    input.generate_audio = true;
    if (p.proporcao) input.aspect_ratio = p.proporcao;
    if (comImagem) input.image_url = p.imagemUrl;
  } else if (id === "alibaba/wan-3.0") {
    input.duration = seg;
    input.resolution = ia.resolucao;
    input.audio = true;
    if (p.proporcao) input.aspect_ratio = p.proporcao;
    if (comImagem) input.start_image_url = p.imagemUrl;
  } else {
    // Seedance 2.5 e 2.5 Flash.
    input.duration = String(seg);
    if (p.resolucao) input.resolution = p.resolucao;
    if (comImagem) input.image_url = p.imagemUrl;
    else if (p.proporcao) input.aspect_ratio = p.proporcao;
  }
  return { endpoint: `${id}/${comImagem ? "image-to-video" : "text-to-video"}`, input };
}

/** Segundos que serão cobrados (o mesmo arredondamento do pedido). */
export function segundosCobrados(id: string, segundos?: number): number {
  const ia = iaVideo(id);
  if (!ia) return segundos ?? 8;
  const seg = Math.min(ia.duracoes.max, Math.max(ia.duracoes.min, Math.round(segundos ?? ia.duracoes.padrao)));
  return id.startsWith("fal-ai/veo") ? [4, 6, 8].reduce((m, d) => (Math.abs(d - seg) < Math.abs(m - seg) ? d : m)) : seg;
}
