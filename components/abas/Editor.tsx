"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { planejarEdicao, removerFundo, transcrever } from "@/lib/editor";
import { Reprodutor } from "@/lib/reprodutor";
import { useStore } from "@/lib/store";
import {
  apagar,
  blocosDeLegenda,
  clipeEm,
  dividir,
  duplicar,
  duracaoTotal,
  editarBloco,
  exportarProjeto,
  EFEITOS,
  FIGURINHAS,
  FILTROS,
  FORMAS,
  novaCamada,
  novaFaixa,
  TRANSICOES,
  novoClipe,
  novoProjeto,
  novoTexto,
  normalizarProjeto,
  palavrasNaLinha,
  projetoDoPlano,
  SemSuporte,
  tamanhoDeSaida,
  type Formato,
  type Projeto,
  type Selecao,
  type TextoNaTela,
} from "@/lib/timeline";
import type { Aprovacao, Midia } from "@/lib/tipos";
import { agoraISO, formatarData, novoId } from "@/lib/util";
import type { IdAba } from "../App";
import Icone from "../Icone";
import Inspetor from "../editor/Inspetor";
import LinhaDoTempo, { formatarTempo, ORIGEM, type Miniaturas } from "../editor/LinhaDoTempo";
import { BotaoUpload } from "../SeletorMidias";

type Painel = "midia" | "texto" | "figurinhas" | "efeitos" | "audio" | "legendas" | "claude";

const SUGESTOES = [
  "Reels de até 30 s com legenda e um gancho forte",
  "Só tirar os silêncios e os erros",
  "Story de 15 s com a melhor parte",
];

const MODELOS_TEXTO: { nome: string; d: Partial<TextoNaTela> }[] = [
  { nome: "Título", d: { texto: "TÍTULO", tamanho: 0.09, fonte: "forte", fundo: "contorno", y: 0.15 } },
  { nome: "Caixa", d: { texto: "Texto na caixa", tamanho: 0.06, fonte: "padrao", fundo: "caixa", corFundo: "#000000", y: 0.5 } },
  { nome: "Destaque", d: { texto: "PROMOÇÃO", tamanho: 0.08, fonte: "forte", fundo: "caixa", cor: "#000000", corFundo: "#FFD400", y: 0.3, animacao: "zoom" } },
  { nome: "Chamada", d: { texto: "Link na bio 👆", tamanho: 0.06, fonte: "forte", fundo: "contorno", y: 0.85, animacao: "subir" } },
  { nome: "Elegante", d: { texto: "Elegante", tamanho: 0.08, fonte: "serifa", fundo: "nenhum", y: 0.4 } },
];

/** Duração de um arquivo de vídeo ou áudio. */
async function duracaoDoArquivo(blob: Blob, tipo: "video" | "audio"): Promise<number> {
  const url = URL.createObjectURL(blob);
  try {
    const el = document.createElement(tipo);
    el.preload = "metadata";
    el.src = url;
    await new Promise<void>((ok, erro) => {
      el.onloadedmetadata = () => ok();
      el.onerror = () => erro(new Error("Não consegui abrir o arquivo."));
    });
    if (Number.isFinite(el.duration) && el.duration > 0) return el.duration;
    const mb = await import("mediabunny");
    return await new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS }).computeDuration();
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Miniaturas para mostrar dentro dos clipes na linha do tempo. */
async function gerarMiniaturas(blob: Blob, tipo: "video" | "imagem"): Promise<{ passo: number; urls: string[] }> {
  if (tipo === "imagem") return { passo: 1e9, urls: [URL.createObjectURL(blob)] };
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BlobSource(blob), formats: mb.ALL_FORMATS });
  const vt = await input.getPrimaryVideoTrack();
  if (!vt || !(await vt.canDecode())) return { passo: 1e9, urls: [] };
  const dur = await input.computeDuration();
  const passo = Math.max(0.5, dur / 40);
  const tempos = Array.from({ length: Math.max(1, Math.floor(dur / passo)) }, (_, i) => i * passo);
  const urls: string[] = [];
  for await (const q of new mb.CanvasSink(vt, { width: 72, poolSize: 1 }).canvasesAtTimestamps(tempos)) {
    if (!q) continue;
    const cv = q.canvas;
    urls.push("toDataURL" in cv ? cv.toDataURL("image/jpeg", 0.6) : URL.createObjectURL(await cv.convertToBlob({ type: "image/jpeg", quality: 0.6 })));
  }
  return { passo, urls };
}

/** Editor de vídeo estilo CapCut, com o Claude como assistente de edição. */
export default function Editor({ ir }: { ir: (a: IdAba) => void }) {
  const store = useStore();
  const projetos = useMemo(() => (store.estado.edicoes ?? []).map(normalizarProjeto), [store.estado.edicoes]);
  const [aberto, setAberto] = useState<Projeto | null>(null);
  const [comClaude, setComClaude] = useState(false);

  function abrir(p: Projeto, claude = false) {
    setComClaude(claude);
    setAberto(p);
  }
  function apagarProjeto(id: string) {
    if (!confirm("Apagar este projeto? Os vídeos originais continuam em Mídias.")) return;
    store.atualizar((e) => ({ ...e, edicoes: (e.edicoes ?? []).filter((x) => x.id !== id) }));
  }

  if (aberto) return <EditorAberto inicial={aberto} abrirClaude={comClaude} fechar={() => setAberto(null)} ir={ir} />;

  return (
    <div className="conteudo" style={{ maxWidth: 1000 }}>
      <div className="cartao" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Novo projeto</h3>
        <p className="ajuda" style={{ marginTop: 0 }}>
          Edite como no CapCut: junte vídeos e fotos, corte, divida, mude a velocidade, coloque textos, música e legendas automáticas.
          Ou peça ao Claude para fazer a primeira versão e ajuste depois.
        </p>
        <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
          {(["9:16", "4:5", "1:1", "16:9"] as Formato[]).map((f) => (
            <button key={f} className="botao sec" onClick={() => abrir(novoProjeto("Projeto sem título", f))}>
              <Icone nome="mais" tamanho={15} /> {f} {f === "9:16" ? "(Reels/Story)" : f === "4:5" ? "(Feed)" : f === "1:1" ? "(Quadrado)" : "(YouTube)"}
            </button>
          ))}
          <button className="botao" onClick={() => abrir(novoProjeto("Edição com o Claude"), true)}>✨ Começar com o Claude</button>
        </div>
      </div>
      <h3>Seus projetos</h3>
      {!projetos.length && <p className="vazio">Nenhum projeto ainda.</p>}
      <div className="grade-midias" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
        {projetos.map((p) => (
          <div key={p.id} className="cartao" style={{ padding: 14 }}>
            <b style={{ display: "block", marginBottom: 4 }}>{p.titulo}</b>
            <div className="ajuda" style={{ fontSize: 12 }}>
              {p.formato} · {formatarTempo(duracaoTotal(p))} · {p.clipes.length} clipe(s) · {formatarData(p.atualizadoEm)}
            </div>
            <div className="linha" style={{ gap: 6, marginTop: 10 }}>
              <button className="botao peq" onClick={() => abrir(p)}>Abrir</button>
              <button className="botao sec peq" onClick={() => abrir({ ...p, id: novoId("edi"), titulo: `${p.titulo} (cópia)`, criadoEm: agoraISO() })}>Duplicar</button>
              <button className="botao-icone" onClick={() => apagarProjeto(p.id)} aria-label="Apagar projeto"><Icone nome="lixo" tamanho={15} /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EditorAberto({ inicial, abrirClaude, fechar, ir }: { inicial: Projeto; abrirClaude: boolean; fechar: () => void; ir: (a: IdAba) => void }) {
  const store = useStore();
  const [proj, setProj] = useState<Projeto>(inicial);
  const projRef = useRef(proj);
  const passado = useRef<Projeto[]>([]);
  const futuro = useRef<Projeto[]>([]);
  const antesDoGesto = useRef<Projeto | null>(null);
  const [, setHist] = useState(0);
  const [t, setT] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [sel, setSel] = useState<Selecao>(null);
  const [px, setPx] = useState(60);
  const pxRef = useRef(px);
  pxRef.current = px;
  const [painel, setPainel] = useState<Painel>(abrirClaude ? "claude" : "midia");
  const [miniaturas, setMiniaturas] = useState<Miniaturas>({});
  const [carregando, setCarregando] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [removendoFundo, setRemovendoFundo] = useState(false);
  const rep = useMemo(() => (typeof window === "undefined" ? null : new Reprodutor()), []);
  const palco = useRef<HTMLDivElement>(null);
  const agulha = useRef<HTMLDivElement>(null);
  const relogio = useRef<HTMLSpanElement>(null);
  const pedidos = useRef(new Set<string>());
  const rodinhaFim = useRef<number | undefined>(undefined);
  const miniaturasPedidas = useRef(new Set<string>());
  const midias = store.estado.midias;
  const logoMidia = midias.find((m) => m.pasta === "Identidade visual" && m.tipo === "imagem");

  // ---- Histórico (desfazer/refazer) ----
  const aplicar = useCallback((p: Projeto) => {
    const novo = { ...p, atualizadoEm: agoraISO() };
    projRef.current = novo;
    setProj(novo);
  }, []);
  const mudar = useCallback((p: Projeto) => {
    passado.current.push(antesDoGesto.current ?? projRef.current);
    antesDoGesto.current = null;
    if (passado.current.length > 80) passado.current.shift();
    futuro.current = [];
    aplicar(p);
    setHist((h) => h + 1);
  }, [aplicar]);
  const mudarVivo = useCallback((p: Projeto) => {
    if (!antesDoGesto.current) antesDoGesto.current = projRef.current;
    aplicar(p);
  }, [aplicar]);
  const fimGesto = useCallback(() => {
    if (!antesDoGesto.current) return;
    passado.current.push(antesDoGesto.current);
    antesDoGesto.current = null;
    futuro.current = [];
    setHist((h) => h + 1);
  }, []);
  const desfazer = useCallback(() => {
    const a = passado.current.pop();
    if (!a) return;
    futuro.current.push(projRef.current);
    aplicar(a);
    setHist((h) => h + 1);
  }, [aplicar]);
  const refazer = useCallback(() => {
    const a = futuro.current.pop();
    if (!a) return;
    passado.current.push(projRef.current);
    aplicar(a);
    setHist((h) => h + 1);
  }, [aplicar]);

  // ---- Salvar sozinho ----
  const salvar = useCallback(() => {
    const p = projRef.current;
    if (!p.clipes.length && !p.textos.length && !p.faixas.length) return;
    store.atualizar((e) => ({ ...e, edicoes: [p, ...(e.edicoes ?? []).filter((x) => x.id !== p.id)].slice(0, 30) }));
  }, [store]);
  useEffect(() => {
    const id = setTimeout(salvar, 1200);
    return () => clearTimeout(id);
  }, [proj, salvar]);

  // ---- Prévia ----
  useEffect(() => {
    if (!rep || !palco.current) return;
    rep.canvas.className = "ed-canvas";
    palco.current.appendChild(rep.canvas);
    rep.aoTempo = (x) => {
      const a = agulha.current;
      if (a) {
        a.style.left = `${ORIGEM + x * pxRef.current}px`;
        const tl = a.closest(".tl");
        if (tl && rep.tocando) {
          const pos = ORIGEM + x * pxRef.current;
          if (pos > tl.scrollLeft + tl.clientWidth - 60 || pos < tl.scrollLeft) tl.scrollLeft = pos - 80;
        }
      }
      if (relogio.current) relogio.current.textContent = formatarTempo(x, true);
    };
    rep.aoParar = () => {
      setTocando(false);
      setT(rep.t);
    };
    return () => rep.destruir();
  }, [rep]);
  useEffect(() => {
    rep?.definirProjeto(proj);
  }, [rep, proj]);
  useEffect(() => {
    if (!rep) return;
    rep.selecionado = sel?.tipo === "texto" || sel?.tipo === "camada" ? sel.id : null;
    if (!rep.tocando) rep.desenhar();
  }, [rep, sel]);
  useEffect(() => {
    if (!rep || !logoMidia) return;
    void store.lerBlob(logoMidia.id).then((b) => b && rep.definirLogo(b));
  }, [rep, logoMidia, store]);

  // Carrega os arquivos usados no projeto (e faz as miniaturas).
  useEffect(() => {
    if (!rep) return;
    const fontes = [...proj.clipes.map((c) => ({ id: c.fonte, tipo: c.tipo as "video" | "imagem" })), ...proj.faixas.map((f) => ({ id: f.fonte, tipo: (midias.find((m) => m.id === f.fonte)?.tipo === "video" ? "video" : "audio") as "video" | "audio" })), ...proj.camadas.filter((c) => c.tipo === "video" || c.tipo === "imagem").map((c) => ({ id: c.conteudo, tipo: c.tipo as "video" | "imagem" }))];
    for (const f of fontes) {
      if (pedidos.current.has(f.id)) continue;
      pedidos.current.add(f.id);
      setCarregando((n) => n + 1);
      void store.lerBlob(f.id).then(async (b) => {
        if (b) {
          rep.adicionarFonte(f.id, b, f.tipo);
          rep.definirProjeto(projRef.current);
          if (f.tipo !== "audio" && !miniaturasPedidas.current.has(f.id)) {
            miniaturasPedidas.current.add(f.id);
            const m = await gerarMiniaturas(b, f.tipo).catch(() => ({ passo: 1e9, urls: [] }));
            setMiniaturas((x) => ({ ...x, [f.id]: m }));
          }
        } else store.avisar("Um dos arquivos do projeto não foi encontrado neste aparelho.", "erro");
        setCarregando((n) => n - 1);
      });
    }
  }, [rep, proj.clipes, proj.faixas, proj.camadas, midias, store]);

  const total = duracaoTotal(proj);
  // Seleção de um item que não existe mais (apagado, desfeito ou refeito pelo Claude) vira "nada selecionado".
  const existe = !sel || (sel.tipo === "clipe" ? proj.clipes : sel.tipo === "texto" ? proj.textos : sel.tipo === "camada" ? proj.camadas : proj.faixas).some((x) => x.id === sel.id);
  useEffect(() => {
    if (!existe) setSel(null);
  }, [existe]);
  const irPara = useCallback((x: number) => {
    rep?.irPara(x);
    setT(rep?.t ?? x);
  }, [rep]);
  const alternar = useCallback(() => {
    if (!rep) return;
    if (rep.tocando) rep.pausar();
    else {
      rep.tocar();
      setTocando(true);
    }
  }, [rep]);

  // ---- Ações ----
  const tAtual = () => rep?.t ?? t;
  const acaoDividir = useCallback(() => {
    const r = dividir(projRef.current, rep?.t ?? 0, sel);
    if (!r) return store.avisar("Coloque a agulha no meio do item que quer dividir.", "info");
    mudar(r.projeto);
    setSel(r.novo);
  }, [rep, sel, mudar, store]);
  const acaoApagar = useCallback(() => {
    if (!sel) return;
    mudar(apagar(projRef.current, sel));
    setSel(null);
  }, [sel, mudar]);
  const acaoDuplicar = useCallback(() => {
    const r = duplicar(projRef.current, sel);
    if (!r) return;
    mudar(r.projeto);
    setSel(r.novo);
  }, [sel, mudar]);

  // Atalhos do teclado
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable]")) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (e.code === "Space") {
        e.preventDefault();
        alternar();
      } else if (ctrl && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) refazer();
        else desfazer();
      } else if (ctrl && e.key.toLowerCase() === "y") {
        e.preventDefault();
        refazer();
      } else if (ctrl && e.key.toLowerCase() === "d") {
        e.preventDefault();
        acaoDuplicar();
      } else if ((ctrl && e.key.toLowerCase() === "b") || (!ctrl && e.key.toLowerCase() === "s")) {
        e.preventDefault();
        acaoDividir();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        acaoApagar();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        irPara(tAtual() + (e.key === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30));
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  });

  async function adicionarMidia(m: Midia) {
    const b = await store.lerBlob(m.id);
    if (!b) return store.avisar("Não encontrei este arquivo neste aparelho.", "erro");
    const dur = m.tipo === "video" ? m.duracao || (await duracaoDoArquivo(b, "video").catch(() => 0)) : 3;
    const c = novoClipe(m.id, m.tipo, m.titulo, dur);
    mudar({ ...projRef.current, clipes: [...projRef.current.clipes, c] });
    setSel({ tipo: "clipe", id: c.id });
  }

  function adicionarTexto(d: Partial<TextoNaTela>) {
    const x = { ...novoTexto(Math.min(tAtual(), Math.max(0, total - 0.5))), ...d };
    mudar({ ...projRef.current, textos: [...projRef.current.textos, x] });
    setSel({ tipo: "texto", id: x.id });
  }

  async function adicionarMusica(arquivo: File) {
    if (arquivo.size > 60 * 1024 * 1024) return store.avisar("A música pode ter até 60 MB.", "erro");
    try {
      const dur = await duracaoDoArquivo(arquivo, "audio");
      const ext = arquivo.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp3";
      const id = `${novoId("som")}.${ext}`;
      await store.salvarBlob(id, arquivo);
      const f = novaFaixa(id, arquivo.name.replace(/\.[^.]+$/, ""), dur, Math.min(tAtual(), Math.max(0, total - 0.5)));
      mudar({ ...projRef.current, faixas: [...projRef.current.faixas, f] });
      setSel({ tipo: "faixa", id: f.id });
    } catch (e) {
      store.avisar(e instanceof Error ? e.message : String(e), "erro");
    }
  }

  async function somDeVideo(m: Midia) {
    const b = await store.lerBlob(m.id);
    if (!b) return;
    const dur = m.duracao || (await duracaoDoArquivo(b, "video").catch(() => 0));
    const f = { ...novaFaixa(m.id, `Som de ${m.titulo}`, dur, tAtual()), volume: 1 };
    mudar({ ...projRef.current, faixas: [...projRef.current.faixas, f] });
    setSel({ tipo: "faixa", id: f.id });
  }

  // Texto ou sobreposição arrastada na prévia (a rodinha do mouse muda o tamanho da sobreposição)
  function apertarPrevia(e: React.PointerEvent<HTMLDivElement>) {
    if (!rep || rep.tocando) return;
    const r = rep.canvas.getBoundingClientRect();
    const x0 = (e.clientX - r.left) / r.width, y0 = (e.clientY - r.top) / r.height;
    const item = rep.itemEm(x0, y0);
    if (!item) {
      const n = clipeEm(projRef.current, rep.t);
      setSel(n ? { tipo: "clipe", id: n.clipe.id } : null);
      return;
    }
    e.preventDefault();
    setSel(item);
    const lista = item.tipo === "texto" ? projRef.current.textos : projRef.current.camadas;
    const orig = lista.find((x) => x.id === item.id)!;
    const m = (ev: PointerEvent) => {
      const nx = Math.max(0.02, Math.min(0.98, orig.x + (ev.clientX - e.clientX) / r.width));
      const ny = Math.max(0.02, Math.min(0.98, orig.y + (ev.clientY - e.clientY) / r.height));
      const p = projRef.current;
      mudarVivo(
        item.tipo === "texto"
          ? { ...p, textos: p.textos.map((x) => (x.id === item.id ? { ...x, x: nx, y: ny } : x)) }
          : { ...p, camadas: p.camadas.map((x) => (x.id === item.id ? { ...x, x: nx, y: ny } : x)) },
      );
    };
    const u = () => {
      window.removeEventListener("pointermove", m);
      window.removeEventListener("pointerup", u);
      fimGesto();
    };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", u);
  }
  function rodinhaPrevia(e: React.WheelEvent) {
    if (sel?.tipo !== "camada") return;
    const p = projRef.current;
    const fator = e.deltaY < 0 ? 1.06 : 1 / 1.06;
    mudarVivo({ ...p, camadas: p.camadas.map((x) => (x.id === sel.id ? { ...x, largura: Math.max(0.05, Math.min(1.5, x.largura * fator)) } : x)) });
    clearTimeout(rodinhaFim.current);
    rodinhaFim.current = window.setTimeout(fimGesto, 400);
  }

  async function sobrepor(m: Midia) {
    const b = await store.lerBlob(m.id);
    if (!b) return store.avisar("Não encontrei este arquivo neste aparelho.", "erro");
    const dur = m.tipo === "video" ? m.duracao || (await duracaoDoArquivo(b, "video").catch(() => 3)) : 3;
    const ini = Math.min(tAtual(), Math.max(0, total - 0.5));
    const cm = novaCamada(m.tipo === "video" ? "video" : "imagem", m.id, m.titulo, ini, m.tipo === "video" ? dur : 3);
    mudar({ ...projRef.current, camadas: [...projRef.current.camadas, cm] });
    setSel({ tipo: "camada", id: cm.id });
  }
  function adicionarCamada(tipo: "figurinha" | "forma", conteudo: string, nome: string) {
    const ini = Math.min(tAtual(), Math.max(0, total - 0.5));
    const cm = novaCamada(tipo, conteudo, nome, ini);
    mudar({ ...projRef.current, camadas: [...projRef.current.camadas, cm] });
    setSel({ tipo: "camada", id: cm.id });
  }
  async function tirarFundo(idCamada: string) {
    const cm = projRef.current.camadas.find((x) => x.id === idCamada);
    const midia = cm && midias.find((m) => m.id === cm.conteudo);
    if (!cm || !midia) return store.avisar("Não encontrei o arquivo desta sobreposição.", "erro");
    const blob = await store.lerBlob(midia.id);
    if (!blob) return store.avisar("Não encontrei o arquivo neste aparelho.", "erro");
    setRemovendoFundo(true);
    try {
      const r = await removerFundo(store, midia, blob);
      const id = midia.tipo === "video" ? novoId("vid") : `${novoId("img")}.png`;
      const nova: Midia = {
        id, tipo: midia.tipo, titulo: `${midia.titulo} (sem fundo)`, origem: "upload", status: "pronto",
        mime: r.blob.type || (midia.tipo === "video" ? "video/mp4" : "image/png"), criadoEm: agoraISO(), duracao: midia.duracao,
      };
      await store.salvarBlob(id, r.blob);
      store.atualizar((e) => ({ ...e, midias: [nova, ...e.midias] }));
      const p = projRef.current;
      mudar({
        ...p,
        camadas: p.camadas.map((x) =>
          x.id === idCamada
            ? { ...x, conteudo: id, nome: nova.titulo, chroma: r.fundoVerde ? { ativo: true, cor: "#00FF00", tolerancia: 0.3 } : { ...x.chroma, ativo: false } }
            : x,
        ),
      });
      store.avisar("Fundo removido! O arquivo sem fundo também ficou salvo em Mídias.", "ok");
    } catch (e) {
      store.avisar(`Não consegui tirar o fundo: ${e instanceof Error ? e.message : e}`, "erro");
    } finally {
      setRemovendoFundo(false);
    }
  }

  /** Clipe para os painéis de efeitos: o selecionado ou o que está sob a agulha. */
  const clipeAlvo = sel?.tipo === "clipe" ? proj.clipes.find((c) => c.id === sel.id) ?? null : clipeEm(proj, t)?.clipe ?? null;

  const videosEFotos = midias.filter((m) => (m.tipo === "video" || m.tipo === "imagem") && m.status === "pronto");

  return (
    <div className="ed">
      {/* Barra de cima */}
      <div className="ed-topo">
        <button className="botao sec peq" onClick={() => { salvar(); rep?.pausar(); fechar(); }}>
          <Icone nome="setaEsq" tamanho={14} /> Projetos
        </button>
        <input
          type="text"
          className="ed-titulo"
          value={proj.titulo}
          maxLength={80}
          onChange={(e) => mudarVivo({ ...projRef.current, titulo: e.target.value })}
          onBlur={fimGesto}
          aria-label="Nome do projeto"
        />
        <div className="linha" style={{ gap: 4 }}>
          <button className="botao-icone" onClick={desfazer} disabled={!passado.current.length} title="Desfazer (Ctrl+Z)">↶</button>
          <button className="botao-icone" onClick={refazer} disabled={!futuro.current.length} title="Refazer (Ctrl+Shift+Z)">↷</button>
        </div>
        <button className="botao" disabled={!proj.clipes.length} onClick={() => { rep?.pausar(); setExportando(true); }}>
          <Icone nome="baixar" tamanho={15} /> Exportar
        </button>
      </div>

      <div className="ed-meio">
        {/* Painel da esquerda */}
        <div className="ed-painel">
          <div className="ed-abas">
            {([["midia", "🎬", "Mídia"], ["texto", "T", "Texto"], ["figurinhas", "😀", "Figuras"], ["efeitos", "🪄", "Efeitos"], ["audio", "♪", "Áudio"], ["legendas", "CC", "Legenda"], ["claude", "✨", "Claude"]] as const).map(([id, ic, nome]) => (
              <button key={id} className={painel === id ? "ativa" : ""} onClick={() => setPainel(id)}>
                <span>{ic}</span>
                {nome}
              </button>
            ))}
          </div>
          <div className="ed-painel-corpo">
            {painel === "midia" && (
              <>
                <div className="linha" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                  <span className="ajuda" style={{ fontSize: 12 }}>+ no fim do vídeo · ⧉ por cima</span>
                  <BotaoUpload rotulo="Enviar" aceitar="video/*,image/*" aoEnviar={(novas) => novas.forEach((m) => void adicionarMidia(m))} />
                </div>
                {!videosEFotos.length && <p className="vazio">Envie vídeos e fotos para começar.</p>}
                <div className="ed-midias">
                  {videosEFotos.map((m) => (
                    <div key={m.id} className="ed-midia" title={m.titulo}>
                      <span className="ed-midia-ic">{m.tipo === "video" ? "🎬" : "🖼"}</span>
                      <span className="ed-midia-nome">{m.titulo}</span>
                      <span className="ajuda" style={{ fontSize: 11 }}>{m.tipo === "video" && m.duracao ? formatarTempo(m.duracao) : m.tipo === "imagem" ? "foto" : ""}</span>
                      <button className="ed-midia-mais" onClick={() => void adicionarMidia(m)} title="Pôr no fim do vídeo principal" aria-label={`Adicionar ${m.titulo}`}>+</button>
                      <button className="ed-midia-mais" onClick={() => void sobrepor(m)} title="Pôr por cima do vídeo (sobreposição)" aria-label={`Sobrepor ${m.titulo}`}>⧉</button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {painel === "texto" && (
              <>
                <p className="ajuda" style={{ marginTop: 0, fontSize: 12.5 }}>O texto entra na posição da agulha. Depois, arraste na prévia e na linha do tempo.</p>
                <div className="ed-modelos">
                  {MODELOS_TEXTO.map((m) => (
                    <button key={m.nome} className="ed-modelo" onClick={() => adicionarTexto(m.d)}>
                      <span
                        style={{
                          fontFamily: m.d.fonte === "serifa" ? "Georgia, serif" : m.d.fonte === "forte" ? '"Arial Black", sans-serif' : "inherit",
                          color: m.d.cor ?? "#fff",
                          background: m.d.fundo === "caixa" ? m.d.corFundo : "none",
                          WebkitTextStroke: m.d.fundo === "contorno" ? "1px #000" : undefined,
                          padding: "2px 6px",
                          borderRadius: 4,
                        }}
                      >
                        {m.nome}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {painel === "figurinhas" && (
              <>
                <p className="ajuda" style={{ marginTop: 0, fontSize: 12.5 }}>Entra na agulha. Arraste na prévia; a rodinha do mouse muda o tamanho.</p>
                <div className="ins-titulo">Figurinhas</div>
                <div className="ed-figurinhas">
                  {FIGURINHAS.map((f) => (
                    <button key={f} onClick={() => adicionarCamada("figurinha", f, f)} aria-label={`Figurinha ${f}`}>{f}</button>
                  ))}
                </div>
                <div className="ins-titulo" style={{ marginTop: 14 }}>Formas</div>
                <div className="ed-formas">
                  {FORMAS.map((f) => (
                    <button key={f.id} onClick={() => adicionarCamada("forma", f.id, f.nome)}>
                      <IconeForma id={f.id} />
                      <span>{f.nome}</span>
                    </button>
                  ))}
                </div>
                <p className="ajuda" style={{ fontSize: 12, marginTop: 12 }}>
                  Para pôr uma foto ou outro vídeo por cima (picture-in-picture), use o botão ⧉ no painel Mídia.
                </p>
              </>
            )}
            {painel === "efeitos" && (
              <PainelEfeitos clipe={clipeAlvo} proj={proj} mudar={mudar} primeiro={clipeAlvo ? proj.clipes[0]?.id === clipeAlvo.id : false} />
            )}
            {painel === "audio" && (
              <>
                <label className="botao" style={{ width: "100%", justifyContent: "center", cursor: "pointer" }}>
                  <Icone nome="mais" tamanho={15} /> Enviar música (MP3, M4A, WAV)
                  <input type="file" accept="audio/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void adicionarMusica(f); }} />
                </label>
                <p className="ajuda" style={{ fontSize: 12 }}>
                  Use só músicas que você tem direito de usar (compradas, livres de direitos ou da biblioteca do próprio Instagram, colocada na hora de postar).
                </p>
                {proj.faixas.length > 0 && <div className="ins-titulo" style={{ marginTop: 12 }}>No projeto</div>}
                {proj.faixas.map((f) => (
                  <button key={f.id} className="ed-midia" onClick={() => setSel({ tipo: "faixa", id: f.id })}>
                    <span className="ed-midia-ic">♪</span>
                    <span className="ed-midia-nome">{f.nome}</span>
                  </button>
                ))}
                {videosEFotos.some((m) => m.tipo === "video") && (
                  <>
                    <div className="ins-titulo" style={{ marginTop: 12 }}>Usar o som de um vídeo</div>
                    {videosEFotos.filter((m) => m.tipo === "video").slice(0, 12).map((m) => (
                      <button key={m.id} className="ed-midia" onClick={() => void somDeVideo(m)}>
                        <span className="ed-midia-ic">🔊</span>
                        <span className="ed-midia-nome">{m.titulo}</span>
                        <span className="ed-midia-mais">+</span>
                      </button>
                    ))}
                  </>
                )}
              </>
            )}
            {painel === "legendas" && <PainelLegendas proj={proj} mudar={mudar} mudarVivo={mudarVivo} fimGesto={fimGesto} irPara={irPara} />}
            {painel === "claude" && <PainelClaude proj={proj} mudar={mudar} temLogo={!!logoMidia} midias={videosEFotos.filter((m) => m.tipo === "video")} />}
          </div>
        </div>

        {/* Prévia */}
        <div className="ed-previa">
          <div className="ed-palco" ref={palco} onPointerDown={apertarPrevia} onWheel={rodinhaPrevia}>
            {!proj.clipes.length && (
              <div className="ed-palco-vazio">
                <Icone nome="video" tamanho={28} />
                <span>Adicione um vídeo ou foto pelo painel Mídia</span>
              </div>
            )}
            {carregando > 0 && <div className="ed-carregando"><span className="girando" /> Carregando mídia…</div>}
          </div>
          <div className="ed-controles">
            <span className="ed-tempo"><span ref={relogio}>{formatarTempo(t, true)}</span> / {formatarTempo(total, true)}</span>
            <button className="ed-play" onClick={alternar} aria-label={tocando ? "Pausar" : "Tocar"} title="Tocar/pausar (espaço)">
              {tocando ? "❚❚" : "▶"}
            </button>
            <span style={{ width: 90 }} />
          </div>
        </div>

        {/* Propriedades */}
        <div className="ed-inspetor">
          <Inspetor
            projeto={proj}
            sel={sel}
            temLogo={!!logoMidia}
            aoMudar={mudar}
            aoMudarVivo={mudarVivo}
            aoFimGesto={fimGesto}
            aoDividir={acaoDividir}
            aoDuplicar={acaoDuplicar}
            aoApagar={acaoApagar}
            aoRemoverFundo={(id) => void tirarFundo(id)}
            removendoFundo={removendoFundo}
          />
        </div>
      </div>

      {/* Linha do tempo */}
      <div className="ed-barra-tl">
        <button className="botao-icone" onClick={acaoDividir} title="Dividir na agulha (S)">✂</button>
        <button className="botao-icone" onClick={acaoDuplicar} disabled={!sel} title="Duplicar (Ctrl+D)"><Icone nome="copiar" tamanho={15} /></button>
        <button className="botao-icone" onClick={acaoApagar} disabled={!sel} title="Apagar (Delete)"><Icone nome="lixo" tamanho={15} /></button>
        <span className="ajuda ed-dica">Espaço: tocar · S: dividir · Delete: apagar · Ctrl+Z: desfazer</span>
        <label className="linha" style={{ gap: 6, marginLeft: "auto" }}>
          <span className="ajuda" style={{ fontSize: 12 }}>Zoom</span>
          <input type="range" min={10} max={300} value={px} onChange={(e) => setPx(Number(e.target.value))} style={{ width: 110 }} aria-label="Zoom da linha do tempo" />
        </label>
      </div>
      <LinhaDoTempo
        projeto={proj}
        t={t}
        px={px}
        sel={sel}
        miniaturas={miniaturas}
        agulhaRef={agulha}
        aoSelecionar={setSel}
        aoIrPara={irPara}
        aoMudarVivo={mudarVivo}
        aoFimGesto={fimGesto}
        aoTransicao={(id) => {
          setSel({ tipo: "clipe", id });
          setPainel("efeitos");
        }}
      />

      {exportando && rep && (
        <Exportar
          proj={proj}
          rep={rep}
          logo={logoMidia}
          fechar={() => setExportando(false)}
          mudar={mudar}
          ir={ir}
        />
      )}
    </div>
  );
}

// ---------------- Efeitos ----------------

function IconeForma({ id }: { id: string }) {
  const caminhos: Record<string, React.ReactNode> = {
    seta: <path d="M3 10h11V6l7 6-7 6v-4H3z" fill="currentColor" />,
    circulo: <ellipse cx="12" cy="12" rx="9" ry="6.5" fill="none" stroke="currentColor" strokeWidth="2.2" />,
    caixa: <rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2.2" />,
    sublinhado: <path d="M3 15q9-6 18 0" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />,
    balao: <path d="M4 5h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="currentColor" />,
    estrela: <path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.8-6.2 3.8 1.6-7L2 9.2l7.1-.6z" fill="currentColor" />,
    check: <path d="M4 12l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
    xis: <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />,
    etiqueta: <rect x="2" y="8" width="20" height="8" rx="4" fill="currentColor" />,
    coracao: <path d="M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z" fill="currentColor" />,
  };
  return <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">{caminhos[id]}</svg>;
}

function PainelEfeitos({ clipe, proj, mudar, primeiro }: { clipe: Projeto["clipes"][number] | null; proj: Projeto; mudar: (p: Projeto) => void; primeiro: boolean }) {
  if (!clipe) return <p className="ajuda">Coloque um vídeo ou foto na linha do tempo e clique nele para aplicar filtros, efeitos e transições.</p>;
  const ja = (d: Partial<typeof clipe>) => mudar({ ...proj, clipes: proj.clipes.map((x) => (x.id === clipe.id ? { ...x, ...d } : x)) });
  const todos = (d: Partial<typeof clipe>) => mudar({ ...proj, clipes: proj.clipes.map((x) => ({ ...x, ...d })) });
  return (
    <>
      <p className="ajuda" style={{ marginTop: 0, fontSize: 12.5 }}>Aplicando em: <b>{clipe.nome}</b> ({proj.clipes.findIndex((c) => c.id === clipe.id) + 1}º clipe)</p>
      <div className="ins-titulo">Filtros</div>
      <div className="ed-filtros">
        {FILTROS.map((f) => (
          <button key={f.id} className={clipe.filtro === f.id ? "ativo" : ""} onClick={() => ja({ filtro: f.id })}>
            <span className={`ed-amostra filtro-${f.id}`} />
            {f.nome}
          </button>
        ))}
      </div>
      {clipe.filtro !== "nenhum" && proj.clipes.length > 1 && (
        <button className="botao sec peq" style={{ marginTop: 6 }} onClick={() => todos({ filtro: clipe.filtro })}>Usar este filtro em todos os clipes</button>
      )}
      <div className="ins-titulo" style={{ marginTop: 14 }}>Efeitos (pode juntar vários)</div>
      <div className="ed-efeitos">
        {EFEITOS.map((ef) => {
          const tem = clipe.efeitos.includes(ef.id);
          return (
            <button key={ef.id} className={tem ? "ativo" : ""} onClick={() => ja({ efeitos: tem ? clipe.efeitos.filter((x) => x !== ef.id) : [...clipe.efeitos, ef.id] })}>
              <span>{ef.icone}</span>
              {ef.nome}
            </button>
          );
        })}
      </div>
      <div className="ins-titulo" style={{ marginTop: 14 }}>Transição de entrada</div>
      {primeiro ? (
        <p className="ajuda" style={{ fontSize: 12 }}>O primeiro clipe não tem transição de entrada. Use &quot;Surgir do preto&quot; nas propriedades.</p>
      ) : (
        <>
          <div className="ed-efeitos">
            {TRANSICOES.map((tr) => (
              <button key={tr.id} className={clipe.transicao.tipo === tr.id ? "ativo" : ""} onClick={() => ja({ transicao: { ...clipe.transicao, tipo: tr.id } })}>
                <span>{tr.icone}</span>
                {tr.nome}
              </button>
            ))}
          </div>
          {clipe.transicao.tipo !== "nenhuma" && (
            <>
              <label className="ins-deslizar">
                <span>Duração <b>{clipe.transicao.duracao.toFixed(1)} s</b></span>
                <input type="range" min={0.2} max={1.5} step={0.1} value={clipe.transicao.duracao} onChange={(e) => ja({ transicao: { ...clipe.transicao, duracao: Number(e.target.value) } })} />
              </label>
              {proj.clipes.length > 2 && (
                <button className="botao sec peq" onClick={() => todos({ transicao: clipe.transicao })}>Usar esta transição entre todos os clipes</button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

// ---------------- Legendas ----------------

function PainelLegendas({ proj, mudar, mudarVivo, fimGesto, irPara }: {
  proj: Projeto; mudar: (p: Projeto) => void; mudarVivo: (p: Projeto) => void; fimGesto: () => void; irPara: (t: number) => void;
}) {
  const store = useStore();
  const [gerando, setGerando] = useState("");
  const L = proj.legendas;
  const fontesVideo = [...new Set(proj.clipes.filter((c) => c.tipo === "video").map((c) => c.fonte))];
  const faltam = fontesVideo.filter((f) => !proj.transcricoes[f]);
  const blocos = blocosDeLegenda(palavrasNaLinha(proj));
  const estilo = (d: Partial<Projeto["legendas"]>) => mudar({ ...proj, legendas: { ...L, ...d } });

  async function gerar() {
    let p = proj;
    for (const [i, f] of faltam.entries()) {
      const midia = store.estado.midias.find((m) => m.id === f);
      const blob = await store.lerBlob(f);
      if (!midia || !blob) continue;
      setGerando(`Ouvindo o vídeo ${i + 1} de ${faltam.length}…`);
      try {
        const r = await transcrever(store, midia, blob);
        p = { ...p, transcricoes: { ...p.transcricoes, [f]: r.palavras } };
      } catch (e) {
        store.avisar(`Não consegui transcrever "${midia.titulo}": ${e instanceof Error ? e.message : e}`, "erro");
      }
    }
    setGerando("");
    mudar({ ...p, legendas: { ...p.legendas, ativo: true } });
  }

  return (
    <>
      {!fontesVideo.length ? (
        <p className="ajuda">Coloque um vídeo com fala na linha do tempo para gerar legendas.</p>
      ) : faltam.length ? (
        <>
          <button className="botao" style={{ width: "100%" }} disabled={!!gerando} onClick={gerar}>
            {gerando ? <><span className="girando" /> {gerando}</> : "✨ Gerar legendas automáticas"}
          </button>
          <p className="ajuda" style={{ fontSize: 12 }}>A IA ouve o vídeo e escreve cada palavra no tempo certo. Usa poucos créditos.</p>
        </>
      ) : null}
      <label className="linha" style={{ gap: 6, margin: "10px 0" }}>
        <input type="checkbox" checked={L.ativo} onChange={(e) => estilo({ ativo: e.target.checked })} /> Mostrar legendas no vídeo
      </label>
      {L.ativo && (
        <>
          <div className="filtros" style={{ flexWrap: "wrap", marginBottom: 8 }}>
            {([["baixo", "Embaixo"], ["meio", "No meio"], ["topo", "Em cima"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${L.posicao === id ? "ativo" : ""}`} onClick={() => estilo({ posicao: id })}>{nome}</button>
            ))}
          </div>
          <div className="filtros" style={{ flexWrap: "wrap", marginBottom: 8 }}>
            {([["p", "Pequena"], ["m", "Média"], ["g", "Grande"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${L.tamanho === id ? "ativo" : ""}`} onClick={() => estilo({ tamanho: id })}>{nome}</button>
            ))}
          </div>
          <div className="linha" style={{ gap: 12, flexWrap: "wrap", fontSize: 13 }}>
            <label className="linha" style={{ gap: 4 }}>Cor <input type="color" value={L.cor} onChange={(e) => mudarVivo({ ...proj, legendas: { ...L, cor: e.target.value } })} onBlur={fimGesto} /></label>
            <label className="linha" style={{ gap: 4 }}>Palavra falada <input type="color" value={L.destaque} onChange={(e) => mudarVivo({ ...proj, legendas: { ...L, destaque: e.target.value } })} onBlur={fimGesto} /></label>
            <label className="linha" style={{ gap: 4 }}><input type="checkbox" checked={L.maiusculas} onChange={(e) => estilo({ maiusculas: e.target.checked })} /> MAIÚSCULAS</label>
            <label className="linha" style={{ gap: 4 }}><input type="checkbox" checked={L.fundo} onChange={(e) => estilo({ fundo: e.target.checked })} /> Com fundo</label>
          </div>
        </>
      )}
      {blocos.length > 0 && (
        <>
          <div className="ins-titulo" style={{ marginTop: 14 }}>Corrigir palavras</div>
          <div className="lista" style={{ gap: 4 }}>
            {blocos.map((b, i) => (
              <div key={`${b.palavras[0].fonte}-${b.palavras[0].indice}-${i}`} className="ed-bloco">
                <button className="ed-bloco-tempo" onClick={() => irPara(b.inicio)}>{formatarTempo(b.inicio, true)}</button>
                <input
                  type="text"
                  defaultValue={b.palavras.map((w) => w.texto).join(" ")}
                  onFocus={() => irPara(b.inicio)}
                  onBlur={(e) => {
                    const atual = b.palavras.map((w) => w.texto).join(" ");
                    if (e.target.value.trim() !== atual) mudar(editarBloco(proj, b, e.target.value.trim()));
                  }}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

// ---------------- Claude ----------------

function PainelClaude({ proj, mudar, temLogo, midias }: { proj: Projeto; mudar: (p: Projeto) => void; temLogo: boolean; midias: Midia[] }) {
  const store = useStore();
  const naLinha = proj.clipes.find((c) => c.tipo === "video")?.fonte;
  const [escolha, setFonte] = useState("");
  const fonte = escolha || naLinha || midias[0]?.id || "";
  const [pedido, setPedido] = useState("");
  const [status, setStatus] = useState("");

  async function editar() {
    const midia = midias.find((m) => m.id === fonte);
    if (!midia) return;
    if (proj.clipes.length && !confirm("O Claude vai montar uma nova versão da linha do tempo com este vídeo (você pode desfazer com Ctrl+Z). Continuar?")) return;
    const blob = await store.lerBlob(midia.id);
    if (!blob) return store.avisar("Não encontrei o arquivo deste vídeo neste aparelho.", "erro");
    try {
      setStatus("Ouvindo o vídeo (transcrição com o tempo de cada palavra)…");
      let palavras = proj.transcricoes[midia.id] ?? [];
      if (!palavras.length) {
        try {
          palavras = (await transcrever(store, midia, blob)).palavras;
        } catch (e) {
          store.avisar(`Não consegui transcrever (${e instanceof Error ? e.message : e}). Sigo sem legendas.`, "info");
        }
      }
      setStatus("O Claude está assistindo aos trechos e montando a edição…");
      const plano = await planejarEdicao(store, midia, blob, palavras, pedido, temLogo);
      if (!temLogo) plano.logo.ativo = false;
      const dur = midia.duracao || (await duracaoDoArquivo(blob, "video").catch(() => 0));
      mudar(projetoDoPlano(proj, plano, { id: midia.id, nome: midia.titulo, duracao: dur }, palavras));
      store.avisar("Pronto! Veja a edição do Claude e ajuste o que quiser na linha do tempo.", "ok");
    } catch (e) {
      store.avisar(e instanceof Error ? e.message : String(e), "erro");
    } finally {
      setStatus("");
    }
  }

  return (
    <>
      <p className="ajuda" style={{ marginTop: 0, fontSize: 12.5 }}>
        O Claude ouve o vídeo, olha os trechos, corta silêncios e erros, coloca legendas e textos nas cores da marca e sugere onde o vídeo entra no seu planejamento.
        Depois você ajusta tudo aqui.
      </p>
      {!midias.length ? (
        <p className="vazio">Envie um vídeo pelo painel Mídia primeiro.</p>
      ) : (
        <>
          <label className="ins-titulo">Vídeo</label>
          <select value={fonte} onChange={(e) => setFonte(e.target.value)}>
            {midias.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
          </select>
          <label className="ins-titulo" style={{ marginTop: 10, display: "block" }}>O que você quer?</label>
          <div className="filtros" style={{ flexWrap: "wrap", marginBottom: 6 }}>
            {SUGESTOES.map((s) => <button key={s} className={`filtro ${pedido === s ? "ativo" : ""}`} onClick={() => setPedido(s)}>{s}</button>)}
          </div>
          <textarea rows={3} value={pedido} onChange={(e) => setPedido(e.target.value)} placeholder="Ex.: reels de 30 s para a promoção de sexta, com o logo" />
          <button className="botao" style={{ width: "100%", marginTop: 8 }} disabled={!!status} onClick={editar}>
            {status ? <><span className="girando" /> Trabalhando…</> : "✨ Editar com o Claude"}
          </button>
          {status && <p className="ajuda" style={{ fontSize: 12.5 }}>{status}</p>}
          <p className="ajuda" style={{ fontSize: 12 }}>Usa poucos créditos (transcrição + Claude). Exportar o vídeo não gasta créditos.</p>
          {proj.resumo && (
            <div className="aviso info" style={{ fontSize: 13 }}>
              <b>O que o Claude fez:</b> {proj.resumo}
              {proj.encaixe && <div style={{ marginTop: 6 }}>📅 {proj.encaixe}</div>}
            </div>
          )}
        </>
      )}
    </>
  );
}

// ---------------- Exportar ----------------

function Exportar({ proj, rep, logo, fechar, mudar, ir }: {
  proj: Projeto; rep: Reprodutor; logo?: Midia; fechar: () => void; mudar: (p: Projeto) => void; ir: (a: IdAba) => void;
}) {
  const store = useStore();
  const [qualidade, setQualidade] = useState<"1080" | "720">("1080");
  const [progresso, setProgresso] = useState<number | null>(null);
  const [resultado, setResultado] = useState<{ blob: Blob; mime: string; url: string; duracao: number } | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);
  useEffect(() => () => {
    if (resultado) URL.revokeObjectURL(resultado.url);
  }, [resultado]);

  async function exportar() {
    setProgresso(0);
    try {
      const logoBlob = proj.logo.ativo && logo ? await store.lerBlob(logo.id) : null;
      let r;
      try {
        r = await exportarProjeto(proj, { lerBlob: store.lerBlob, logo: logoBlob, qualidade, aoProgresso: setProgresso });
      } catch (e) {
        if (!(e instanceof SemSuporte)) throw e;
        store.avisar("Este navegador não exporta quadro a quadro. Vou gravar a reprodução (leva o tempo do vídeo).", "info");
        r = await rep.gravar(setProgresso);
      }
      setResultado({ ...r, url: URL.createObjectURL(r.blob) });
    } catch (e) {
      store.avisar(`Não consegui exportar: ${e instanceof Error ? e.message : e}`, "erro");
    } finally {
      setProgresso(null);
    }
  }

  function guardar(paraAprovacao: boolean) {
    if (!resultado) return;
    let id = salvo;
    if (!id) {
      id = novoId("vid");
      const nova: Midia = {
        id, tipo: "video", titulo: proj.titulo, origem: "upload", status: "pronto", mime: resultado.mime,
        criadoEm: agoraISO(), duracao: resultado.duracao, descricao: proj.resumo,
      };
      void store.salvarBlob(id, resultado.blob);
      store.atualizar((e) => ({ ...e, midias: [nova, ...e.midias] }));
      setSalvo(id);
    }
    if (paraAprovacao) {
      const item: Aprovacao = {
        id: novoId("apr"), titulo: proj.titulo, tipo: proj.post.tipo, redes: ["Instagram"], legenda: proj.post.legenda,
        hashtags: proj.post.hashtags, dataPublicacao: proj.post.data ?? undefined, midias: [id],
        observacoes: [proj.resumo, proj.encaixe].filter(Boolean).join(" "), status: "pendente", criadoEm: agoraISO(),
      };
      store.atualizar((e) => ({ ...e, aprovacoes: [item, ...e.aprovacoes] }));
      store.avisar("Vídeo enviado para Aprovações.", "ok");
      ir("aprovacoes");
    } else store.avisar("Vídeo salvo em Mídias e envios.", "ok");
  }
  const post = (d: Partial<Projeto["post"]>) => mudar({ ...proj, post: { ...proj.post, ...d } });
  const [W, H] = tamanhoDeSaida(proj, qualidade);

  return (
    <div className="modal-fundo" onClick={() => progresso === null && fechar()}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ width: "min(760px, 100%)" }}>
        <div className="linha" style={{ justifyContent: "space-between" }}>
          <h3 style={{ margin: 0 }}>Exportar vídeo</h3>
          {progresso === null && <button className="botao-icone" onClick={fechar} aria-label="Fechar"><Icone nome="x" /></button>}
        </div>
        {!resultado ? (
          <>
            <p className="ajuda">{formatarTempo(duracaoTotal(proj), true)} · {proj.formato} · {W}×{H} · MP4</p>
            <div className="filtros" style={{ marginBottom: 12 }}>
              <button className={`filtro ${qualidade === "1080" ? "ativo" : ""}`} onClick={() => setQualidade("1080")}>Alta (1080p)</button>
              <button className={`filtro ${qualidade === "720" ? "ativo" : ""}`} onClick={() => setQualidade("720")}>Mais leve (720p)</button>
            </div>
            {progresso !== null ? (
              <>
                <div className="barra"><div style={{ width: `${Math.round(progresso * 100)}%` }} /></div>
                <p className="ajuda">Montando quadro a quadro ({Math.round(progresso * 100)}%). Não feche esta aba.</p>
              </>
            ) : (
              <button className="botao" onClick={exportar}>Exportar agora</button>
            )}
          </>
        ) : (
          <div className="linha" style={{ gap: 16, alignItems: "flex-start", flexWrap: "wrap", marginTop: 12 }}>
            <video src={resultado.url} controls playsInline style={{ width: 240, maxHeight: 430, borderRadius: 12, background: "#000" }} />
            <div style={{ flex: 1, minWidth: 240 }}>
              <div className="campo">
                <label>Legenda do post</label>
                <textarea rows={4} value={proj.post.legenda} onChange={(e) => post({ legenda: e.target.value })} />
              </div>
              <div className="campo">
                <label>Hashtags</label>
                <input type="text" value={proj.post.hashtags} onChange={(e) => post({ hashtags: e.target.value })} />
              </div>
              <div className="campo">
                <label>Data sugerida</label>
                <input type="datetime-local" value={proj.post.data ?? ""} onChange={(e) => post({ data: e.target.value || null })} />
              </div>
              {resultado.mime.includes("webm") && (
                <p className="ajuda" style={{ fontSize: 12 }}>⚠️ Este navegador gravou em WebM. Para postar no Instagram, use o Chrome ou o Edge atualizados.</p>
              )}
              <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
                <button className="botao ok" onClick={() => guardar(true)}>Enviar para aprovação</button>
                <button className="botao sec" onClick={() => guardar(false)}>{salvo ? "Salvo em Mídias" : "Salvar em Mídias"}</button>
                <a className="botao sec" style={{ textDecoration: "none" }} href={resultado.url} download={`${proj.titulo}.${resultado.mime.includes("mp4") ? "mp4" : "webm"}`}>
                  <Icone nome="baixar" tamanho={15} /> Baixar
                </a>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
