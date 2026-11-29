"use client";

import { useRef, useState, type RefObject } from "react";
import {
  blocosDeLegenda,
  duracaoClipe,
  duracaoFaixa,
  duracaoTotal,
  emLinhas,
  inicios,
  palavrasNaLinha,
  TRANSICOES,
  type Camada,
  type Clipe,
  type Faixa,
  type Projeto,
  type Selecao,
  type TextoNaTela,
} from "@/lib/timeline";

export const ORIGEM = 16;
const LARG_MINI = 44;

export type Miniaturas = Record<string, { passo: number; urls: string[] }>;

type Props = {
  projeto: Projeto;
  t: number;
  px: number;
  sel: Selecao;
  miniaturas: Miniaturas;
  agulhaRef: RefObject<HTMLDivElement | null>;
  aoSelecionar: (s: Selecao) => void;
  aoIrPara: (t: number) => void;
  /** Mudança durante o gesto (sem histórico). */
  aoMudarVivo: (p: Projeto) => void;
  /** Fim do gesto (entra no desfazer). */
  aoFimGesto: () => void;
  /** Clique no marcador de transição entre dois clipes. */
  aoTransicao: (idClipe: string) => void;
};

export function formatarTempo(t: number, decimos = false) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${String(m).padStart(2, "0")}:${decimos ? s.toFixed(1).padStart(4, "0") : String(Math.floor(s)).padStart(2, "0")}`;
}

/** Acompanha o arraste do ponteiro e devolve o deslocamento em segundos. */
function arrastar(e: React.PointerEvent, px: number, mover: (dt: number, dxPx: number) => void, soltar: (moveu: boolean) => void) {
  e.stopPropagation();
  e.preventDefault();
  const x0 = e.clientX;
  let moveu = false;
  const m = (ev: PointerEvent) => {
    const dx = ev.clientX - x0;
    if (Math.abs(dx) > 3) moveu = true;
    if (moveu) mover(dx / px, dx);
  };
  const u = () => {
    window.removeEventListener("pointermove", m);
    window.removeEventListener("pointerup", u);
    window.removeEventListener("pointercancel", u);
    soltar(moveu);
  };
  window.addEventListener("pointermove", m);
  window.addEventListener("pointerup", u);
  window.addEventListener("pointercancel", u);
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Linha do tempo estilo CapCut: textos em cima, vídeo principal no meio, legendas e músicas embaixo. */
export default function LinhaDoTempo({ projeto: p, t, px, sel, miniaturas, agulhaRef, aoSelecionar, aoIrPara, aoMudarVivo, aoFimGesto, aoTransicao }: Props) {
  const conteudo = useRef<HTMLDivElement>(null);
  const [arrasto, setArrastoEstado] = useState<{ id: string; dx: number; destino: number } | null>(null);
  const arrastoRef = useRef<typeof arrasto>(null);
  const setArrasto = (a: typeof arrasto) => {
    arrastoRef.current = a;
    setArrastoEstado(a);
  };
  const total = duracaoTotal(p);
  const ini = inicios(p);
  const largura = ORIGEM + Math.max(total, 10) * px + 320;

  const passo = [0.5, 1, 2, 5, 10, 15, 30, 60, 120].find((s) => s * px >= 64) ?? 300;
  const marcas = Array.from({ length: Math.ceil((largura - ORIGEM) / px / passo) + 1 }, (_, i) => i * passo);

  function tempoDoPonteiro(clientX: number) {
    const r = conteudo.current!.getBoundingClientRect();
    return Math.max(0, (clientX - r.left - ORIGEM) / px);
  }
  function buscar(e: React.PointerEvent) {
    if (e.button !== 0) return;
    aoIrPara(Math.min(total, tempoDoPonteiro(e.clientX)));
    const m = (ev: PointerEvent) => aoIrPara(Math.min(total, tempoDoPonteiro(ev.clientX)));
    const u = () => {
      window.removeEventListener("pointermove", m);
      window.removeEventListener("pointerup", u);
    };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", u);
  }

  // ---- Clipes da trilha principal ----
  function moverClipe(e: React.PointerEvent, c: Clipe, i: number) {
    const x0 = e.clientX;
    aoSelecionar({ tipo: "clipe", id: c.id });
    const meio = ini[i] + duracaoClipe(c) / 2;
    arrastar(
      e,
      px,
      (dt, dx) => {
        const alvo = meio + dt;
        let destino = 0;
        p.clipes.forEach((o, k) => {
          if (k !== i && alvo > ini[k] + duracaoClipe(o) / 2) destino++;
        });
        setArrasto({ id: c.id, dx, destino });
      },
      (moveu) => {
        const a = arrastoRef.current;
        setArrasto(null);
        if (moveu && a) {
          const clipes = p.clipes.filter((o) => o.id !== c.id);
          clipes.splice(a.destino, 0, c);
          if (clipes.some((o, k) => o.id !== p.clipes[k].id)) {
            aoMudarVivo({ ...p, clipes });
            aoFimGesto();
          }
        } else if (!moveu) aoIrPara(Math.min(total, tempoDoPonteiro(x0)));
      },
    );
  }
  function aparar(e: React.PointerEvent, c: Clipe, lado: "ini" | "fim") {
    aoSelecionar({ tipo: "clipe", id: c.id });
    const c0 = { ...c };
    arrastar(
      e,
      px,
      (dt) => {
        let novo: Clipe;
        if (c.tipo === "imagem") {
          const d = (c0.fim - c0.inicio) + (lado === "fim" ? dt : -dt);
          novo = { ...c0, fim: c0.inicio + limitar(d, 0.3, 60) };
        } else if (lado === "ini") novo = { ...c0, inicio: limitar(c0.inicio + dt * c0.velocidade, 0, c0.fim - 0.1) };
        else novo = { ...c0, fim: limitar(c0.fim + dt * c0.velocidade, c0.inicio + 0.1, c0.duracaoFonte || c0.fim + 600) };
        aoMudarVivo({ ...p, clipes: p.clipes.map((o) => (o.id === c.id ? novo : o)) });
      },
      (moveu) => moveu && aoFimGesto(),
    );
  }

  // ---- Textos e músicas (posição livre) ----
  function moverTexto(e: React.PointerEvent, x: TextoNaTela, modo: "mover" | "ini" | "fim") {
    aoSelecionar({ tipo: "texto", id: x.id });
    const x0 = { ...x };
    arrastar(
      e,
      px,
      (dt) => {
        let n: TextoNaTela;
        if (modo === "mover") {
          const ini2 = Math.max(0, x0.inicio + dt);
          n = { ...x0, inicio: ini2, fim: ini2 + (x0.fim - x0.inicio) };
        } else if (modo === "ini") n = { ...x0, inicio: limitar(x0.inicio + dt, 0, x0.fim - 0.2) };
        else n = { ...x0, fim: Math.max(x0.inicio + 0.2, x0.fim + dt) };
        aoMudarVivo({ ...p, textos: p.textos.map((o) => (o.id === x.id ? n : o)) });
      },
      (moveu) => (moveu ? aoFimGesto() : aoIrPara(Math.min(total, tempoDoPonteiro(e.clientX)))),
    );
  }
  function moverFaixa(e: React.PointerEvent, f: Faixa, modo: "mover" | "ini" | "fim") {
    aoSelecionar({ tipo: "faixa", id: f.id });
    const f0 = { ...f };
    arrastar(
      e,
      px,
      (dt) => {
        let n: Faixa;
        if (modo === "mover") n = { ...f0, naLinha: Math.max(0, f0.naLinha + dt) };
        else if (modo === "ini") {
          const d = limitar(dt, Math.max(-f0.inicio, -f0.naLinha), f0.fim - f0.inicio - 0.2);
          n = { ...f0, naLinha: f0.naLinha + d, inicio: f0.inicio + d };
        } else n = { ...f0, fim: limitar(f0.fim + dt, f0.inicio + 0.2, f0.duracaoFonte || f0.fim + 600) };
        aoMudarVivo({ ...p, faixas: p.faixas.map((o) => (o.id === f.id ? n : o)) });
      },
      (moveu) => (moveu ? aoFimGesto() : aoIrPara(Math.min(total, tempoDoPonteiro(e.clientX)))),
    );
  }

  function moverCamada(e: React.PointerEvent, x: Camada, modo: "mover" | "ini" | "fim") {
    aoSelecionar({ tipo: "camada", id: x.id });
    const x0 = { ...x };
    arrastar(
      e,
      px,
      (dt) => {
        let n: Camada;
        const limiteFonte = x0.tipo === "video" && x0.duracaoFonte ? x0.duracaoFonte : Infinity;
        if (modo === "mover") {
          const ini2 = Math.max(0, x0.inicio + dt);
          n = { ...x0, inicio: ini2, fim: ini2 + (x0.fim - x0.inicio) };
        } else if (modo === "ini") {
          const d = limitar(dt, x0.tipo === "video" ? Math.max(-x0.inicio, -x0.inicioFonte) : -x0.inicio, x0.fim - x0.inicio - 0.2);
          n = { ...x0, inicio: x0.inicio + d, inicioFonte: x0.tipo === "video" ? x0.inicioFonte + d : x0.inicioFonte };
        } else n = { ...x0, fim: limitar(x0.fim + dt, x0.inicio + 0.2, x0.inicio + (limiteFonte - x0.inicioFonte)) };
        aoMudarVivo({ ...p, camadas: p.camadas.map((o) => (o.id === x.id ? n : o)) });
      },
      (moveu) => (moveu ? aoFimGesto() : aoIrPara(Math.min(total, tempoDoPonteiro(e.clientX)))),
    );
  }

  const linhasCamadas = emLinhas(p.camadas ?? [], (x) => x.inicio, (x) => x.fim);
  const linhasTexto = emLinhas(p.textos, (x) => x.inicio, (x) => x.fim);
  const linhasAudio = emLinhas(p.faixas, (x) => x.naLinha, (x) => x.naLinha + duracaoFaixa(x));
  const blocos = p.legendas.ativo ? blocosDeLegenda(palavrasNaLinha(p)) : [];
  const ehSel = (tipo: string, id: string) => sel?.tipo === tipo && sel.id === id;
  const alcas = (aoIni: (e: React.PointerEvent) => void, aoFim: (e: React.PointerEvent) => void) => (
    <>
      <span className="tl-alca esq" onPointerDown={aoIni} />
      <span className="tl-alca dir" onPointerDown={aoFim} />
    </>
  );

  // Posição de cada clipe enquanto um deles é arrastado (os outros abrem espaço).
  const posicoes = (() => {
    if (!arrasto) return ini;
    const i = p.clipes.findIndex((c) => c.id === arrasto.id);
    const ordem = p.clipes.filter((c) => c.id !== arrasto.id);
    ordem.splice(arrasto.destino, 0, p.clipes[i]);
    const pos: Record<string, number> = {};
    let acc = 0;
    for (const c of ordem) {
      pos[c.id] = acc;
      acc += duracaoClipe(c);
    }
    return p.clipes.map((c) => (c.id === arrasto.id ? ini[i] : pos[c.id]));
  })();

  return (
    <div className="tl" onPointerDown={(e) => e.target === e.currentTarget && aoSelecionar(null)}>
      <div className="tl-conteudo" ref={conteudo} style={{ width: largura }}>
        <div className="tl-regua" onPointerDown={buscar}>
          {marcas.map((m) => (
            <span key={m} className="tl-marca" style={{ left: ORIGEM + m * px }}>
              {formatarTempo(m)}
            </span>
          ))}
        </div>

        {/* Sobreposições: figurinhas, formas, fotos e vídeos por cima */}
        {linhasCamadas.map((linha, li) => (
          <div key={`c${li}`} className="tl-trilha tl-camadas" onPointerDown={(e) => e.target === e.currentTarget && aoSelecionar(null)}>
            {linha.map((x) => (
              <div
                key={x.id}
                className={`tl-item camada ${ehSel("camada", x.id) ? "sel" : ""}`}
                style={{ left: ORIGEM + x.inicio * px, width: Math.max(8, (x.fim - x.inicio) * px) }}
                onPointerDown={(e) => moverCamada(e, x, "mover")}
                title={x.nome}
              >
                <span className="tl-rotulo">
                  {x.tipo === "figurinha" ? x.conteudo : x.tipo === "forma" ? "◆" : x.tipo === "video" ? "🎬" : "🖼"} {x.tipo === "figurinha" ? "" : x.nome}
                  {x.chroma.ativo ? " · sem fundo" : ""}
                </span>
                {alcas((e) => moverCamada(e, x, "ini"), (e) => moverCamada(e, x, "fim"))}
              </div>
            ))}
          </div>
        ))}

        {/* Textos */}
        {(linhasTexto.length ? linhasTexto : [[]]).map((linha, li) => (
          <div key={`t${li}`} className="tl-trilha tl-textos" onPointerDown={(e) => e.target === e.currentTarget && aoSelecionar(null)}>
            {li === 0 && !p.textos.length && <span className="tl-vazio">Textos aparecem aqui</span>}
            {linha.map((x) => (
              <div
                key={x.id}
                className={`tl-item texto ${ehSel("texto", x.id) ? "sel" : ""}`}
                style={{ left: ORIGEM + x.inicio * px, width: Math.max(8, (x.fim - x.inicio) * px) }}
                onPointerDown={(e) => moverTexto(e, x, "mover")}
                title={x.texto}
              >
                <span className="tl-rotulo">T {x.texto}</span>
                {alcas((e) => moverTexto(e, x, "ini"), (e) => moverTexto(e, x, "fim"))}
              </div>
            ))}
          </div>
        ))}

        {/* Trilha principal */}
        <div className="tl-trilha tl-principal" onPointerDown={(e) => e.target === e.currentTarget && aoSelecionar(null)}>
          {!p.clipes.length && <span className="tl-vazio">Adicione vídeos e fotos (painel Mídia)</span>}
          {p.clipes.map((c, i) => {
            const w = Math.max(6, duracaoClipe(c) * px);
            const mini = miniaturas[c.fonte];
            const n = Math.max(1, Math.ceil(w / LARG_MINI));
            const arrastando = arrasto?.id === c.id;
            return (
              <div
                key={c.id}
                className={`tl-item clipe ${ehSel("clipe", c.id) ? "sel" : ""} ${arrastando ? "arrastando" : ""}`}
                style={{ left: ORIGEM + posicoes[i] * px, width: w, transform: arrastando ? `translateX(${arrasto.dx}px)` : undefined }}
                onPointerDown={(e) => moverClipe(e, c, i)}
                title={c.nome}
              >
                <div className="tl-minis">
                  {mini?.urls.length
                    ? Array.from({ length: n }, (_, k) => {
                        const tf = c.tipo === "imagem" ? 0 : c.inicio + ((k + 0.5) * LARG_MINI * c.velocidade) / px;
                        const u = mini.urls[Math.min(mini.urls.length - 1, Math.max(0, Math.round(tf / mini.passo)))];
                        return <span key={k} style={{ backgroundImage: `url(${u})` }} />;
                      })
                    : null}
                </div>
                <span className="tl-rotulo">
                  {c.velocidade !== 1 && `${c.velocidade}x · `}
                  {c.volume === 0 && c.tipo === "video" && "🔇 "}
                  {duracaoClipe(c).toFixed(1)} s
                </span>
                {(c.entrada === "fade" || c.saida === "fade") && <span className="tl-fade">◐</span>}
                {alcas((e) => aparar(e, c, "ini"), (e) => aparar(e, c, "fim"))}
              </div>
            );
          })}
        </div>

        {/* Marcadores de transição entre os clipes */}
        {p.clipes.length > 1 && !arrasto && (
          <div className="tl-juncoes">
            {p.clipes.slice(1).map((c, k) => {
              // Some quando um dos dois clipes vizinhos está selecionado (para não cobrir as alças de corte).
              if (sel?.tipo === "clipe" && (sel.id === c.id || sel.id === p.clipes[k].id)) return null;
              const tr = TRANSICOES.find((x) => x.id === c.transicao?.tipo);
              const tem = c.transicao && c.transicao.tipo !== "nenhuma";
              return (
                <button
                  key={c.id}
                  className={`tl-juncao ${tem ? "com" : ""}`}
                  style={{ left: ORIGEM + ini[k + 1] * px }}
                  title={tem ? `Transição: ${tr?.nome}` : "Pôr uma transição"}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => aoTransicao(c.id)}
                >
                  {tem ? tr?.icone : "+"}
                </button>
              );
            })}
          </div>
        )}

        {/* Legendas automáticas */}
        {blocos.length > 0 && (
          <div className="tl-trilha tl-legendas">
            {blocos.map((b, i) => (
              <div
                key={i}
                className="tl-item legenda"
                style={{ left: ORIGEM + b.inicio * px, width: Math.max(4, (b.fim - b.inicio) * px - 1) }}
                title={b.palavras.map((w) => w.texto).join(" ")}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  aoIrPara(b.inicio);
                }}
              >
                <span className="tl-rotulo">{b.palavras.map((w) => w.texto).join(" ")}</span>
              </div>
            ))}
          </div>
        )}

        {/* Músicas e sons */}
        {(linhasAudio.length ? linhasAudio : [[]]).map((linha, li) => (
          <div key={`a${li}`} className="tl-trilha tl-audio" onPointerDown={(e) => e.target === e.currentTarget && aoSelecionar(null)}>
            {li === 0 && !p.faixas.length && <span className="tl-vazio">Músicas aparecem aqui</span>}
            {linha.map((f) => (
              <div
                key={f.id}
                className={`tl-item faixa ${ehSel("faixa", f.id) ? "sel" : ""}`}
                style={{ left: ORIGEM + f.naLinha * px, width: Math.max(8, duracaoFaixa(f) * px) }}
                onPointerDown={(e) => moverFaixa(e, f, "mover")}
                title={f.nome}
              >
                <span className="tl-onda" />
                <span className="tl-rotulo">♪ {f.nome}</span>
                {alcas((e) => moverFaixa(e, f, "ini"), (e) => moverFaixa(e, f, "fim"))}
              </div>
            ))}
          </div>
        ))}

        {total > 0 && <div className="tl-fim" style={{ left: ORIGEM + total * px }} title="Fim do vídeo" />}
        <div className="tl-agulha" ref={agulhaRef} style={{ left: ORIGEM + t * px }} onPointerDown={buscar} />
      </div>
    </div>
  );
}
