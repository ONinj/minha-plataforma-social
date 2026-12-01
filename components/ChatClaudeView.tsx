"use client";

import { useEffect, useRef, useState } from "react";
import type { MensagemClaude } from "@/lib/tipos";
import Markdown from "./Markdown";
import { formatarTempo, useAgora } from "@/lib/progresso";
import ControlesIA from "./ControlesIA";
import Icone from "./Icone";
import { PREFIXO_RESUMO_ANTERIOR, eResumoAnterior } from "@/lib/resumo";
import Microfone from "./Microfone";
import { MidiaPorId } from "./MidiaView";
import SeletorMidias, { useUpload } from "./SeletorMidias";

const NOMES_FERRAMENTAS: Record<string, string> = {
  gerar_imagem: "Pediu uma imagem (Nano Banana)",
  gerar_video: "Pediu um vídeo",
  enviar_para_aprovacao: "Enviou para aprovação",
  listar_agendamentos: "Consultou o calendário",
  listar_midias: "Consultou as mídias",
  buscar_biblioteca: "Procurou na biblioteca",
  ver_biblioteca: "Olhou vídeos da biblioteca",
  gerenciar_agendamentos: "Mexeu no calendário",
};

function idsDeMidia(texto: string): string[] {
  return [...texto.matchAll(/\[midia:([\w]+)\]/g)].map((m) => m[1]);
}

const semData = (t: string) => t.replace(/^\[Agora: [^\]]*\]\n/, "");

/** Um pedido do usuário começa um turno; o que vem depois (ferramentas, resultados, avisos) pertence a ele. */
function iniciaTurno(m: MensagemClaude) {
  if (m.role !== "user") return false;
  return typeof m.content === "string" || m.content.some((b) => b.type === "text" || b.type === "image");
}
function turnos(mensagens: MensagemClaude[]) {
  const lista: { itens: number[] }[] = [];
  mensagens.forEach((m, i) => {
    if (iniciaTurno(m) || !lista.length) lista.push({ itens: [i] });
    else lista[lista.length - 1].itens.push(i);
  });
  return lista;
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** Pedido já respondido: mostra o pedido, uma linha pequena com o que foi feito (abre se clicar) e a resposta final. */
function TurnoConcluido({ mensagens, itens }: { mensagens: MensagemClaude[]; itens: number[] }) {
  const [aberto, setAberto] = useState(false);
  const [primeiro, ...resto] = itens;
  const inicio = mensagens[primeiro];
  const pedido = iniciaTurno(inicio) ? primeiro : null;
  const etapas = pedido === null ? itens : resto;
  // A resposta final é o texto da última mensagem do Claude neste turno.
  const ultimaIa = [...etapas].reverse().find((i) => mensagens[i].role === "assistant");
  let ferramentas = 0, imagens = 0, videos = 0, aprovacoes = 0, avisos = 0, pesquisas = 0, resumida = false;
  for (const i of etapas) {
    const m = mensagens[i];
    if (typeof m.content === "string") continue;
    for (const b of m.content as { type: string; name?: string; is_error?: boolean }[]) {
      if (b.type === "tool_use") {
        ferramentas++;
        if (b.name === "gerar_imagem") imagens++;
        if (b.name === "gerar_video") videos++;
        if (b.name === "enviar_para_aprovacao") aprovacoes++;
      }
      if (b.type === "server_tool_use" && (b.name === "web_search" || b.name === "web_fetch")) {
        ferramentas++;
        pesquisas++;
      }
      if (b.type === "tool_result" && b.is_error) avisos++;
      if (b.type === "compaction") resumida = true;
    }
  }
  const partes = [
    imagens && plural(imagens, "imagem", "imagens"),
    videos && plural(videos, "vídeo", "vídeos"),
    aprovacoes && `${plural(aprovacoes, "item", "itens")} para aprovação`,
    pesquisas && `${plural(pesquisas, "pesquisa", "pesquisas")} na internet`,
    avisos && `⚠️ ${plural(avisos, "aviso", "avisos")}`,
    resumida && "conversa resumida",
  ].filter(Boolean);
  const temEtapas = ferramentas > 0 || resumida;
  return (
    <>
      {pedido !== null && <Mensagem msg={inicio} />}
      {temEtapas && (
        <button type="button" className={`etapas-resumo ${aberto ? "aberto" : ""}`} onClick={() => setAberto((a) => !a)} aria-expanded={aberto}>
          <Icone nome="check" tamanho={13} />
          <span>
            {ferramentas ? `${plural(ferramentas, "etapa", "etapas")} concluída${ferramentas === 1 ? "" : "s"}` : "Concluído"}
            {partes.length ? ` · ${partes.join(" · ")}` : ""}
          </span>
          <Icone nome="seta" tamanho={13} />
        </button>
      )}
      {aberto && (
        <div className="etapas-lista">
          {etapas.map((i) => (
            <Mensagem key={i} msg={mensagens[i]} parte={i === ultimaIa ? "etapas" : undefined} />
          ))}
        </div>
      )}
      {!aberto && !temEtapas && etapas.filter((i) => i !== ultimaIa).map((i) => <Mensagem key={i} msg={mensagens[i]} />)}
      {ultimaIa !== undefined && <Mensagem msg={mensagens[ultimaIa]} parte="texto" />}
    </>
  );
}

function Mensagem({ msg, parte }: { msg: MensagemClaude; parte?: "texto" | "etapas" }) {
  if (msg.role === "system") {
    // Mensagens só de ajuste interno (ex.: esforço automático) não aparecem.
    if (Array.isArray(msg.content) && msg.content.length === 0) return null;
    return <div className="ferramenta">📋 Perfil da marca atualizado para o Claude</div>;
  }
  if (msg.role === "user") {
    if (typeof msg.content === "string") {
      return <div className="msg usuario">{semData(msg.content)}</div>;
    }
    const textos = msg.content.filter((b) => b.type === "text");
    const anexos = textos.filter((b) => b.text.startsWith("[midia:")).flatMap((b) => idsDeMidia(b.text));
    const resumoAnterior = textos.find((b) => eResumoAnterior(b.text));
    const falas = textos.filter((b) => !b.text.startsWith("[midia:") && !b.text.startsWith("[Aprendizados") && !eResumoAnterior(b.text));
    if (resumoAnterior && !falas.length && !anexos.length)
      return (
        <details className="ferramenta resumo-anterior">
          <summary>🌱 Conversa nova · o gerente recebeu um resumo da anterior</summary>
          <div style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>{resumoAnterior.text.slice(PREFIXO_RESUMO_ANTERIOR.length).trim()}</div>
        </details>
      );
    return (
      <>
        {anexos.length > 0 && (
          <div className="linha" style={{ alignSelf: "flex-end" }}>
            {anexos.map((id) => (
              <MidiaPorId key={id} id={id} />
            ))}
          </div>
        )}
        {falas.map((b, i) => (
          <div key={`t${i}`} className="msg usuario">
            {semData(b.text)}
          </div>
        ))}
        {msg.content.map((bloco, i) => {
          if (bloco.type !== "tool_result") return null;
          const texto =
            typeof bloco.content === "string"
              ? bloco.content
              : (bloco.content ?? []).map((c) => (c.type === "text" ? c.text : "")).join("\n");
          const ids = idsDeMidia(texto);
          const curto = texto.length > 220 ? `${texto.slice(0, 220)}…` : texto;
          return (
            <div key={i} className={`ferramenta ${bloco.is_error ? "erro" : ""}`}>
              {ids.length > 0 && !bloco.is_error ? (
                <div className="linha">
                  {ids.slice(0, 8).map((id) => (
                    <MidiaPorId key={id} id={id} />
                  ))}
                  {ids.length > 8 && <span className="etiqueta">+{ids.length - 8}</span>}
                </div>
              ) : (
                <span>{bloco.is_error ? `⚠️ ${curto}` : `✓ ${curto}`}</span>
              )}
            </div>
          );
        })}
      </>
    );
  }

  const blocos = typeof msg.content === "string" ? [{ type: "text" as const, text: msg.content }] : msg.content;
  return (
    <>
      {(blocos ?? []).map((b, i) => {
        if (parte === "texto" && b.type !== "text") return null;
        if (parte === "etapas" && b.type === "text") return null;
        if (b.type === "text" && b.text.trim()) {
          return (
            <div key={i} className="msg ia">
              <Markdown texto={b.text} />
            </div>
          );
        }
        if (b.type === "compaction") {
          return <div key={i} className="ferramenta">🗜 Conversa resumida automaticamente para economizar (o gerente continua lembrando do que importa)</div>;
        }
        if ((b.type as string) === "server_tool_use") {
          const st = b as unknown as { name: string; input?: { query?: string; url?: string } };
          if (st.name === "web_search") return <div key={i} className="ferramenta">🔎 Pesquisou na internet: {st.input?.query ?? ""}</div>;
          if (st.name === "web_fetch") return <div key={i} className="ferramenta">🌐 Leu a página: {st.input?.url ?? ""}</div>;
          return null;
        }
        if (b.type === "tool_use") {
          const entrada = b.input as { titulo?: string };
          return (
            <div key={i} className="ferramenta">
              🛠 {NOMES_FERRAMENTAS[b.name] ?? b.name}
              {entrada?.titulo ? `: ${entrada.titulo}` : ""}
            </div>
          );
        }
        return null;
      })}
    </>
  );
}

export default function ChatClaudeView({
  mensagens,
  ocupado,
  etapa,
  erro,
  placeholder,
  boasVindas,
  aoEnviar,
  permitirAnexos = false,
  anexosIniciais,
  aoNovaConversa,
  fila,
  aoTirarDaFila,
}: {
  mensagens: MensagemClaude[];
  ocupado: boolean;
  etapa?: string;
  erro?: string;
  placeholder: string;
  boasVindas: React.ReactNode;
  aoEnviar: (texto: string, anexos: string[]) => void;
  permitirAnexos?: boolean;
  anexosIniciais?: string[];
  /** Começa uma conversa do zero (mais barato que continuar uma conversa muito longa). */
  aoNovaConversa?: () => void;
  /** Com fila: dá para escrever e anexar enquanto ele trabalha; a mensagem vai quando ele terminar. */
  fila?: { id: string; texto: string; anexos: string[] }[];
  aoTirarDaFila?: (id: string) => void;
}) {
  const aceitaFila = !!fila;
  const travado = ocupado && !aceitaFila;
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<string[]>([]);
  const [seletor, setSeletor] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const fim = useRef<HTMLDivElement>(null);
  const upload = useUpload();

  // Colar (Ctrl+V) ou arrastar fotos/vídeos direto no chat.
  async function anexarArquivos(arquivos: FileList | null) {
    if (!permitirAnexos || !arquivos?.length) return;
    const novas = await upload(arquivos);
    if (novas.length) setAnexos((a) => [...new Set([...a, ...novas.map((m) => m.id)])]);
  }

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensagens.length, etapa, erro]);

  useEffect(() => {
    if (anexosIniciais?.length) setAnexos((a) => [...new Set([...a, ...anexosIniciais])]);
  }, [anexosIniciais]);

  // Texto que já estava na caixa quando você começou a falar.
  const baseFala = useRef<string | null>(null);
  const juntar = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");

  function enviar(textoFalado?: string) {
    const t = (textoFalado ?? texto).trim();
    if ((!t && !anexos.length) || travado) return;
    setTexto("");
    setAnexos([]);
    aoEnviar(t, anexos);
  }

  return (
    <div
      className={`chat ${arrastando ? "arrastando" : ""}`}
      onDragOver={(e) => {
        if (!permitirAnexos || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setArrastando(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setArrastando(false);
      }}
      onDrop={(e) => {
        if (!permitirAnexos) return;
        e.preventDefault();
        setArrastando(false);
        anexarArquivos(e.dataTransfer.files);
      }}
    >
      <div className="mensagens">
        {(mensagens.length === 0 || (mensagens.length === 1 && soResumoAnterior(mensagens[0]))) && boasVindas}
        {turnos(mensagens).map((t, k, todos) =>
          // O pedido em andamento mostra cada etapa ao vivo; os já concluídos recolhem as etapas numa linha.
          ocupado && k === todos.length - 1 ? (
            t.itens.map((i) => <Mensagem key={i} msg={mensagens[i]} />)
          ) : (
            <TurnoConcluido key={t.itens[0]} mensagens={mensagens} itens={t.itens} />
          ),
        )}
        {ocupado && <Etapa texto={etapa ?? "Pensando..."} />}
        {erro && <div className="erro-msg">{erro}</div>}
        <div ref={fim} />
      </div>
      {!!fila?.length && (
        <div className="fila-chat">
          <span className="ajuda">Na fila: vai assim que o gerente terminar o trabalho atual</span>
          {fila.map((f) => (
            <div key={f.id} className="fila-item">
              <span>{f.texto || "(arquivos)"}{f.anexos.length > 0 && ` · ${f.anexos.length} anexo${f.anexos.length > 1 ? "s" : ""}`}</span>
              {aoTirarDaFila && (
                <button className="botao-icone" onClick={() => aoTirarDaFila(f.id)} aria-label="Tirar da fila" title="Tirar da fila">
                  <Icone nome="x" tamanho={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      {anexos.length > 0 && (
        <div className="anexos">
          {anexos.map((id) => (
            <MidiaPorId key={id} id={id} />
          ))}
          <button className="botao sec peq" onClick={() => setAnexos([])}>
            Remover anexos
          </button>
        </div>
      )}
      {aoNovaConversa && mensagens.length > 0 && !ocupado && (
        <div className="chat-nova">
          {mensagens.length > 60 && <span className="ajuda">Esta conversa está longa. Para um assunto novo, comece outra: sai mais barato e o gerente fica mais focado.</span>}
          <button className="botao sec peq" onClick={aoNovaConversa} title="O perfil, o guia da marca e tudo o que foi criado continuam valendo">
            <Icone nome="mais" tamanho={13} /> Nova conversa
          </button>
        </div>
      )}
      <div className="composer">
        <div className="entrada">
          {permitirAnexos && (
            <button className="entrada-icone" onClick={() => setSeletor(true)} title="Anexar fotos ou vídeos (ou cole/arraste aqui)" aria-label="Anexar fotos ou vídeos" disabled={travado}>
              <Icone nome="mais" tamanho={20} />
            </button>
          )}
          <textarea
            value={texto}
            placeholder={placeholder}
            rows={1}
            onChange={(e) => setTexto(e.target.value)}
            onPaste={(e) => {
              if (permitirAnexos && e.clipboardData.files.length) {
                e.preventDefault();
                anexarArquivos(e.clipboardData.files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                enviar();
              }
            }}
          />
          <button className="entrada-icone entrada-enviar" onClick={() => enviar()} disabled={travado || (!texto.trim() && !anexos.length)} aria-label={ocupado ? "Colocar na fila" : "Enviar"} title={ocupado ? "Ele termina o que está fazendo e depois faz isto" : "Enviar (Enter)"}>
            <Icone nome="enviar" tamanho={17} />
          </button>
          <Microfone
            desativado={travado}
            aoParcial={(fala) => {
              if (baseFala.current === null) baseFala.current = texto;
              setTexto(juntar(baseFala.current, fala));
            }}
            aoFinal={(fala) => {
              const final = juntar(baseFala.current ?? texto, fala);
              baseFala.current = null;
              setTexto(final);
              enviar(final);
            }}
          />
        </div>
        <ControlesIA ocupado={ocupado} />
      </div>
      {seletor && (
        <SeletorMidias
          titulo="Anexar fotos ou vídeos"
          tipos={["imagem", "video"]}
          selecionadas={anexos}
          aoConfirmar={setAnexos}
          aoFechar={() => setSeletor(false)}
        />
      )}
    </div>
  );
}

/** Linha "trabalhando" com o tempo correndo ao vivo. */
export function Etapa({ texto, tipico }: { texto: string; tipico?: string }) {
  const [inicio] = useState(() => Date.now());
  const agora = useAgora(1000);
  return (
    <div className="etapa">
      <div className="girando" /> {texto}
      <span className="tempo-vivo">
        {formatarTempo((agora - inicio) / 1000)}
        {tipico ? ` · normalmente ${tipico}` : ""}
      </span>
    </div>
  );
}

/** A conversa só tem o resumo da anterior (ainda mostra as boas-vindas). */
function soResumoAnterior(m: MensagemClaude) {
  return m.role === "user" && Array.isArray(m.content) && m.content.length === 1 && m.content[0].type === "text" && eResumoAnterior(m.content[0].text);
}
