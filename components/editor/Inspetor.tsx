"use client";

import type { ReactNode } from "react";
import { duracaoClipe, duracaoFaixa, TAMANHOS, type Camada, type Clipe, type Faixa, type Formato, type Projeto, type Selecao, type TextoNaTela } from "@/lib/timeline";
import Icone from "../Icone";

type Props = {
  projeto: Projeto;
  sel: Selecao;
  temLogo: boolean;
  aoMudar: (p: Projeto) => void; // com histórico
  aoMudarVivo: (p: Projeto) => void; // durante o arraste do controle
  aoFimGesto: () => void;
  aoDividir: () => void;
  aoDuplicar: () => void;
  aoApagar: () => void;
  aoRemoverFundo: (idCamada: string) => void;
  removendoFundo: boolean;
};

/** Controle deslizante que só entra no "desfazer" quando a pessoa solta. */
function Deslizar({ rotulo, valor, min, max, passo = 1, sufixo = "", aoMudar, aoSoltar }: {
  rotulo: string; valor: number; min: number; max: number; passo?: number; sufixo?: string;
  aoMudar: (v: number) => void; aoSoltar: () => void;
}) {
  return (
    <label className="ins-deslizar">
      <span>
        {rotulo} <b>{Number.isInteger(passo) ? Math.round(valor) : valor.toFixed(passo < 0.1 ? 2 : 1)}{sufixo}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={passo}
        value={valor}
        onChange={(e) => aoMudar(Number(e.target.value))}
        onPointerUp={aoSoltar}
        onKeyUp={aoSoltar}
        onBlur={aoSoltar}
      />
    </label>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="ins-grupo">
      <div className="ins-titulo">{titulo}</div>
      {children}
    </div>
  );
}

const VELOCIDADES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3];
const CORES = ["#FFFFFF", "#000000", "#FFD400", "#FF3B5C", "#22C55E", "#3B82F6", "#A78BFA", "#F97316"];

export default function Inspetor({ projeto: p, sel, temLogo, aoMudar, aoMudarVivo, aoFimGesto, aoDividir, aoDuplicar, aoApagar, aoRemoverFundo, removendoFundo }: Props) {
  const acoes = (
    <div className="linha" style={{ gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
      <button className="botao sec peq" onClick={aoDividir} title="Dividir na agulha (S)">✂ Dividir</button>
      <button className="botao sec peq" onClick={aoDuplicar} title="Duplicar (Ctrl+D)"><Icone nome="copiar" tamanho={13} /> Duplicar</button>
      <button className="botao sec peq perigo" onClick={aoApagar} title="Apagar (Delete)"><Icone nome="lixo" tamanho={13} /> Apagar</button>
    </div>
  );

  if (sel?.tipo === "clipe") {
    const c = p.clipes.find((x) => x.id === sel.id);
    if (!c) return null;
    const vivo = (d: Partial<Clipe>) => aoMudarVivo({ ...p, clipes: p.clipes.map((x) => (x.id === c.id ? { ...x, ...d } : x)) });
    const ja = (d: Partial<Clipe>) => aoMudar({ ...p, clipes: p.clipes.map((x) => (x.id === c.id ? { ...x, ...d } : x)) });
    return (
      <div className="inspetor">
        <h4>{c.tipo === "video" ? "🎬 Clipe de vídeo" : "🖼 Foto"}</h4>
        <p className="ajuda" style={{ marginTop: -6 }}>{c.nome} · {duracaoClipe(c).toFixed(1)} s</p>
        {acoes}
        {c.tipo === "video" ? (
          <Grupo titulo="Velocidade">
            <div className="filtros" style={{ flexWrap: "wrap" }}>
              {VELOCIDADES.map((v) => (
                <button key={v} className={`filtro ${c.velocidade === v ? "ativo" : ""}`} onClick={() => ja({ velocidade: v })}>{v}x</button>
              ))}
            </div>
          </Grupo>
        ) : (
          <Grupo titulo="Duração">
            <Deslizar rotulo="Segundos" valor={c.fim - c.inicio} min={0.5} max={15} passo={0.1} sufixo=" s" aoMudar={(v) => vivo({ inicio: 0, fim: v })} aoSoltar={aoFimGesto} />
          </Grupo>
        )}
        {c.tipo === "video" && (
          <Grupo titulo="Som">
            <Deslizar rotulo="Volume" valor={c.volume * 100} min={0} max={200} sufixo="%" aoMudar={(v) => vivo({ volume: v / 100 })} aoSoltar={aoFimGesto} />
            <button className="botao sec peq" onClick={() => ja({ volume: c.volume ? 0 : 1 })}>{c.volume ? "🔇 Tirar o som" : "🔊 Ligar o som"}</button>
          </Grupo>
        )}
        <Grupo titulo="Enquadramento">
          <div className="filtros">
            <button className={`filtro ${c.encaixe === "preencher" ? "ativo" : ""}`} onClick={() => ja({ encaixe: "preencher" })}>Preencher</button>
            <button className={`filtro ${c.encaixe === "caber" ? "ativo" : ""}`} onClick={() => ja({ encaixe: "caber" })}>Mostrar inteiro</button>
          </div>
          <Deslizar rotulo="Zoom" valor={c.zoom} min={0.5} max={3} passo={0.05} sufixo="x" aoMudar={(v) => vivo({ zoom: v })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Mover na horizontal" valor={c.posX * 100} min={-100} max={100} aoMudar={(v) => vivo({ posX: v / 100 })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Mover na vertical" valor={c.posY * 100} min={-100} max={100} aoMudar={(v) => vivo({ posY: v / 100 })} aoSoltar={aoFimGesto} />
        </Grupo>
        <Grupo titulo="Ajustes de cor">
          <Deslizar rotulo="Brilho" valor={c.brilho} min={40} max={160} sufixo="%" aoMudar={(v) => vivo({ brilho: v })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Contraste" valor={c.contraste} min={40} max={160} sufixo="%" aoMudar={(v) => vivo({ contraste: v })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Saturação" valor={c.saturacao} min={0} max={200} sufixo="%" aoMudar={(v) => vivo({ saturacao: v })} aoSoltar={aoFimGesto} />
          {(c.brilho !== 100 || c.contraste !== 100 || c.saturacao !== 100) && (
            <button className="botao sec peq" onClick={() => ja({ brilho: 100, contraste: 100, saturacao: 100 })}>Voltar ao normal</button>
          )}
        </Grupo>
        <Grupo titulo="Transição">
          <label className="linha" style={{ gap: 6, margin: "4px 0" }}>
            <input type="checkbox" checked={c.entrada === "fade"} onChange={(e) => ja({ entrada: e.target.checked ? "fade" : "nenhuma" })} /> Surgir do preto no começo
          </label>
          <label className="linha" style={{ gap: 6, margin: "4px 0" }}>
            <input type="checkbox" checked={c.saida === "fade"} onChange={(e) => ja({ saida: e.target.checked ? "fade" : "nenhuma" })} /> Escurecer no final
          </label>
        </Grupo>
      </div>
    );
  }

  if (sel?.tipo === "texto") {
    const x = p.textos.find((y) => y.id === sel.id);
    if (!x) return null;
    const vivo = (d: Partial<TextoNaTela>) => aoMudarVivo({ ...p, textos: p.textos.map((y) => (y.id === x.id ? { ...y, ...d } : y)) });
    const ja = (d: Partial<TextoNaTela>) => aoMudar({ ...p, textos: p.textos.map((y) => (y.id === x.id ? { ...y, ...d } : y)) });
    return (
      <div className="inspetor">
        <h4>T Texto</h4>
        {acoes}
        <textarea rows={3} value={x.texto} maxLength={200} onChange={(e) => vivo({ texto: e.target.value })} onBlur={aoFimGesto} placeholder="Escreva o texto" />
        <p className="ajuda" style={{ fontSize: 12, marginTop: 4 }}>Dica: arraste o texto na prévia para mudar de lugar.</p>
        <Grupo titulo="Estilo">
          <div className="filtros" style={{ flexWrap: "wrap" }}>
            {([["forte", "Forte"], ["padrao", "Normal"], ["serifa", "Elegante"], ["mono", "Máquina"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${x.fonte === id ? "ativo" : ""}`} onClick={() => ja({ fonte: id })}>{nome}</button>
            ))}
          </div>
          <Deslizar rotulo="Tamanho" valor={x.tamanho * 100} min={3} max={16} passo={0.5} aoMudar={(v) => vivo({ tamanho: v / 100 })} aoSoltar={aoFimGesto} />
          <div className="ins-cores">
            <span>Cor</span>
            {CORES.map((cor) => <button key={cor} style={{ background: cor }} className={x.cor.toUpperCase() === cor ? "ativa" : ""} onClick={() => ja({ cor })} aria-label={cor} />)}
            <input type="color" value={x.cor} onChange={(e) => vivo({ cor: e.target.value })} onBlur={aoFimGesto} />
          </div>
          <div className="filtros" style={{ marginTop: 8 }}>
            {([["nenhum", "Sem fundo"], ["contorno", "Contorno"], ["caixa", "Caixa"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${x.fundo === id ? "ativo" : ""}`} onClick={() => ja({ fundo: id })}>{nome}</button>
            ))}
          </div>
          {x.fundo !== "nenhum" && (
            <div className="ins-cores">
              <span>{x.fundo === "caixa" ? "Cor da caixa" : "Cor do contorno"}</span>
              {CORES.map((cor) => <button key={cor} style={{ background: cor }} className={x.corFundo.toUpperCase() === cor ? "ativa" : ""} onClick={() => ja({ corFundo: cor })} aria-label={cor} />)}
            </div>
          )}
        </Grupo>
        <Grupo titulo="Posição">
          <div className="filtros">
            {([["Em cima", 0.12], ["No meio", 0.45], ["Embaixo", 0.85]] as const).map(([nome, y]) => (
              <button key={nome} className="filtro" onClick={() => ja({ x: 0.5, y })}>{nome}</button>
            ))}
          </div>
        </Grupo>
        <Grupo titulo="Animação">
          <div className="filtros" style={{ flexWrap: "wrap" }}>
            {([["nenhuma", "Nenhuma"], ["aparecer", "Aparecer"], ["subir", "Subir"], ["zoom", "Zoom"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${x.animacao === id ? "ativo" : ""}`} onClick={() => ja({ animacao: id })}>{nome}</button>
            ))}
          </div>
        </Grupo>
        <Grupo titulo="Tempo na tela">
          <div className="linha" style={{ gap: 8 }}>
            <label style={{ flex: 1 }}>De <input type="number" step="0.1" min={0} value={Number(x.inicio.toFixed(1))} onChange={(e) => ja({ inicio: Math.max(0, Math.min(x.fim - 0.2, Number(e.target.value))) })} /></label>
            <label style={{ flex: 1 }}>Até <input type="number" step="0.1" value={Number(x.fim.toFixed(1))} onChange={(e) => ja({ fim: Math.max(x.inicio + 0.2, Number(e.target.value)) })} /></label>
          </div>
        </Grupo>
      </div>
    );
  }

  if (sel?.tipo === "camada") {
    const x = p.camadas.find((y) => y.id === sel.id);
    if (!x) return null;
    const vivo = (d: Partial<Camada>) => aoMudarVivo({ ...p, camadas: p.camadas.map((y) => (y.id === x.id ? { ...y, ...d } : y)) });
    const ja = (d: Partial<Camada>) => aoMudar({ ...p, camadas: p.camadas.map((y) => (y.id === x.id ? { ...y, ...d } : y)) });
    const midia = x.tipo === "imagem" || x.tipo === "video";
    const titulo = { figurinha: `${x.conteudo} Figurinha`, forma: "◆ Forma", imagem: "🖼 Foto por cima", video: "🎬 Vídeo por cima" }[x.tipo];
    const i = p.camadas.findIndex((y) => y.id === x.id);
    const mover = (para: number) => {
      const lista = p.camadas.filter((y) => y.id !== x.id);
      lista.splice(Math.max(0, Math.min(lista.length, para)), 0, x);
      aoMudar({ ...p, camadas: lista });
    };
    return (
      <div className="inspetor">
        <h4>{titulo}</h4>
        {midia && <p className="ajuda" style={{ marginTop: -6 }}>{x.nome}</p>}
        {acoes}
        <p className="ajuda" style={{ fontSize: 12, marginTop: 0 }}>Arraste na prévia para mudar de lugar; a rodinha do mouse muda o tamanho.</p>
        <Grupo titulo="Tamanho e posição">
          <Deslizar rotulo="Tamanho" valor={x.largura * 100} min={5} max={120} sufixo="%" aoMudar={(v) => vivo({ largura: v / 100 })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Girar" valor={x.rotacao} min={-180} max={180} sufixo="°" aoMudar={(v) => vivo({ rotacao: v })} aoSoltar={aoFimGesto} />
          <Deslizar rotulo="Transparência" valor={(1 - x.opacidade) * 100} min={0} max={90} sufixo="%" aoMudar={(v) => vivo({ opacidade: 1 - v / 100 })} aoSoltar={aoFimGesto} />
          <div className="filtros" style={{ flexWrap: "wrap" }}>
            {([["↖", 0.25, 0.2], ["↑", 0.5, 0.2], ["↗", 0.75, 0.2], ["•", 0.5, 0.5], ["↙", 0.25, 0.8], ["↓", 0.5, 0.8], ["↘", 0.75, 0.8]] as const).map(([r, xx, yy]) => (
              <button key={r} className="filtro" onClick={() => ja({ x: xx, y: yy })} title="Posição rápida">{r}</button>
            ))}
          </div>
          <div className="linha" style={{ gap: 6, marginTop: 8 }}>
            <button className="botao sec peq" disabled={i === p.camadas.length - 1} onClick={() => mover(i + 1)}>Trazer para frente</button>
            <button className="botao sec peq" disabled={i === 0} onClick={() => mover(i - 1)}>Mandar para trás</button>
          </div>
        </Grupo>
        {x.tipo === "forma" && (
          <Grupo titulo="Cor">
            <div className="ins-cores">
              {CORES.map((cor) => <button key={cor} style={{ background: cor }} className={x.cor.toUpperCase() === cor ? "ativa" : ""} onClick={() => ja({ cor })} aria-label={cor} />)}
              <input type="color" value={x.cor} onChange={(e) => vivo({ cor: e.target.value })} onBlur={aoFimGesto} />
            </div>
          </Grupo>
        )}
        {midia && (
          <Grupo titulo="Formato">
            <div className="filtros" style={{ flexWrap: "wrap" }}>
              {([["nenhuma", "Retângulo"], ["arredondado", "Arredondado"], ["circulo", "Círculo"]] as const).map(([id, nome]) => (
                <button key={id} className={`filtro ${x.mascara === id ? "ativo" : ""}`} onClick={() => ja({ mascara: id })}>{nome}</button>
              ))}
            </div>
            <label className="linha" style={{ gap: 6, marginTop: 8 }}>
              <input type="checkbox" checked={x.borda} onChange={(e) => ja({ borda: e.target.checked })} /> Borda branca com sombra
            </label>
          </Grupo>
        )}
        {midia && (
          <Grupo titulo="Tirar o fundo">
            <button className="botao peq" style={{ width: "100%" }} disabled={removendoFundo} onClick={() => aoRemoverFundo(x.id)}>
              {removendoFundo ? <><span className="girando" /> Tirando o fundo…</> : `✨ Remover fundo com IA${x.tipo === "video" ? " (até 60 s)" : ""}`}
            </button>
            <p className="ajuda" style={{ fontSize: 11.5, margin: "4px 0 10px" }}>
              Usa créditos. {x.tipo === "video" ? "Melhor com uma pessoa em destaque. Pode levar alguns minutos." : "Funciona com pessoas, produtos e objetos."}
            </p>
            <label className="linha" style={{ gap: 6 }}>
              <input type="checkbox" checked={x.chroma.ativo} onChange={(e) => ja({ chroma: { ...x.chroma, ativo: e.target.checked } })} /> Tirar fundo de uma cor (tela verde)
            </label>
            {x.chroma.ativo && (
              <>
                <div className="ins-cores">
                  <span>Cor do fundo</span>
                  {(["#00FF00", "#00B140", "#0047BB", "#FFFFFF", "#000000"] as const).map((cor) => (
                    <button key={cor} style={{ background: cor }} className={x.chroma.cor.toUpperCase() === cor ? "ativa" : ""} onClick={() => ja({ chroma: { ...x.chroma, cor } })} aria-label={cor} />
                  ))}
                  <input type="color" value={x.chroma.cor} onChange={(e) => vivo({ chroma: { ...x.chroma, cor: e.target.value } })} onBlur={aoFimGesto} />
                </div>
                <Deslizar rotulo="Intensidade" valor={x.chroma.tolerancia * 100} min={5} max={90} sufixo="%" aoMudar={(v) => vivo({ chroma: { ...x.chroma, tolerancia: v / 100 } })} aoSoltar={aoFimGesto} />
              </>
            )}
          </Grupo>
        )}
        {x.tipo === "video" && (
          <Grupo titulo="Som">
            <Deslizar rotulo="Volume" valor={x.volume * 100} min={0} max={200} sufixo="%" aoMudar={(v) => vivo({ volume: v / 100 })} aoSoltar={aoFimGesto} />
          </Grupo>
        )}
        <Grupo titulo="Animação">
          <div className="filtros" style={{ flexWrap: "wrap" }}>
            {([["nenhuma", "Nenhuma"], ["aparecer", "Aparecer"], ["zoom", "Zoom"], ["pular", "Pular"], ["girar", "Girar"]] as const).map(([id, nome]) => (
              <button key={id} className={`filtro ${x.animacao === id ? "ativo" : ""}`} onClick={() => ja({ animacao: id })}>{nome}</button>
            ))}
          </div>
        </Grupo>
      </div>
    );
  }

  if (sel?.tipo === "faixa") {
    const f = p.faixas.find((y) => y.id === sel.id);
    if (!f) return null;
    const vivo = (d: Partial<Faixa>) => aoMudarVivo({ ...p, faixas: p.faixas.map((y) => (y.id === f.id ? { ...y, ...d } : y)) });
    return (
      <div className="inspetor">
        <h4>♪ Música / som</h4>
        <p className="ajuda" style={{ marginTop: -6 }}>{f.nome} · {duracaoFaixa(f).toFixed(1)} s</p>
        {acoes}
        <Deslizar rotulo="Volume" valor={f.volume * 100} min={0} max={200} sufixo="%" aoMudar={(v) => vivo({ volume: v / 100 })} aoSoltar={aoFimGesto} />
        <Deslizar rotulo="Aumentar aos poucos no começo" valor={f.fadeIn} min={0} max={5} passo={0.5} sufixo=" s" aoMudar={(v) => vivo({ fadeIn: v })} aoSoltar={aoFimGesto} />
        <Deslizar rotulo="Abaixar aos poucos no final" valor={f.fadeOut} min={0} max={5} passo={0.5} sufixo=" s" aoMudar={(v) => vivo({ fadeOut: v })} aoSoltar={aoFimGesto} />
        <p className="ajuda" style={{ fontSize: 12 }}>Arraste a faixa na linha do tempo para mudar onde ela começa, e as pontas para cortar.</p>
      </div>
    );
  }

  // Nada selecionado: ajustes do projeto
  const L = p.legendas;
  return (
    <div className="inspetor">
      <h4>Projeto</h4>
      <Grupo titulo="Formato">
        <div className="filtros" style={{ flexWrap: "wrap" }}>
          {(Object.keys(TAMANHOS) as Formato[]).map((f) => (
            <button key={f} className={`filtro ${p.formato === f ? "ativo" : ""}`} onClick={() => aoMudar({ ...p, formato: f })}>
              {f} {f === "9:16" ? "Reels" : f === "4:5" ? "Feed" : f === "1:1" ? "Quadrado" : "YouTube"}
            </button>
          ))}
        </div>
      </Grupo>
      <Grupo titulo="Cor do fundo (aparece nas bordas)">
        <div className="ins-cores">
          {CORES.map((cor) => <button key={cor} style={{ background: cor }} className={p.fundo.toUpperCase() === cor ? "ativa" : ""} onClick={() => aoMudar({ ...p, fundo: cor })} aria-label={cor} />)}
        </div>
      </Grupo>
      <Grupo titulo="Logo da marca">
        <label className="linha" style={{ gap: 6 }} title={temLogo ? "" : "Envie o logo na pasta Identidade visual da Biblioteca"}>
          <input type="checkbox" disabled={!temLogo} checked={p.logo.ativo} onChange={(e) => aoMudar({ ...p, logo: { ...p.logo, ativo: e.target.checked } })} />
          Mostrar o logo {temLogo ? "" : "(nenhum logo salvo)"}
        </label>
        {p.logo.ativo && (
          <select value={p.logo.posicao} onChange={(e) => aoMudar({ ...p, logo: { ...p.logo, posicao: e.target.value as Projeto["logo"]["posicao"] } })} style={{ marginTop: 6 }}>
            <option value="topo-direita">Em cima, à direita</option>
            <option value="topo-esquerda">Em cima, à esquerda</option>
            <option value="baixo-direita">Embaixo, à direita</option>
            <option value="baixo-esquerda">Embaixo, à esquerda</option>
          </select>
        )}
      </Grupo>
      <Grupo titulo="Legendas">
        <p className="ajuda" style={{ fontSize: 12.5, margin: 0 }}>
          {L.ativo ? "Ligadas." : "Desligadas."} Ajuste o estilo e corrija palavras no painel <b>Legendas</b>.
        </p>
      </Grupo>
      <p className="ajuda" style={{ fontSize: 12 }}>Clique num item da linha do tempo para editar só ele.</p>
    </div>
  );
}
