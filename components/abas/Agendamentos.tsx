"use client";

import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { REDES, type Agendamento, type StatusAgendamento, type TipoConteudo } from "@/lib/tipos";
import { agoraISO, formatarData, novoId, linkSeguro } from "@/lib/util";
import { agendarNoInstagram, cancelarNoInstagram, sincronizarPublicacoes, useInstagram } from "@/lib/instagram";
import { horaDePostar, postarNoInstagram, prepararArquivos } from "@/lib/postarManual";
import { useAgora } from "@/lib/progresso";
import Icone from "../Icone";
import { BotaoBaixar, CartaoMidia } from "../MidiaView";

export const NOMES_STATUS_AGD: Record<StatusAgendamento, string> = {
  a_programar: "A programar",
  programado: "Programado",
  postado: "Postado",
  cancelado: "Cancelado",
};

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function chaveDia(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Agendamentos() {
  const store = useStore();
  const { estado } = store;

  // Ao abrir o calendário, traz na hora a situação das publicações automáticas.
  useEffect(() => {
    if (store.nuvem && estado.agendamentos.some((a) => a.publicarAuto)) sincronizarPublicacoes(store).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [mes, setMes] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [filtro, setFiltro] = useState<StatusAgendamento | "todos">("todos");
  const [aberto, setAberto] = useState<Agendamento | "novo" | null>(null);
  const agora = useAgora(60000);
  const paraPostar = horaDePostar(estado.agendamentos, agora);

  const doMes = estado.agendamentos
    .filter((a) => {
      const d = new Date(a.data);
      return d.getFullYear() === mes.getFullYear() && d.getMonth() === mes.getMonth();
    })
    .sort((a, b) => a.data.localeCompare(b.data));

  const porDia = useMemo(() => {
    const mapa = new Map<string, Agendamento[]>();
    for (const a of doMes) {
      const k = a.data.slice(0, 10);
      mapa.set(k, [...(mapa.get(k) ?? []), a]);
    }
    return mapa;
  }, [doMes]);

  const inicio = new Date(mes);
  inicio.setDate(1 - inicio.getDay());
  const dias = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return d;
  });
  const hoje = chaveDia(new Date());
  const contagem = (s: StatusAgendamento) => doMes.filter((a) => a.status === s).length;
  const lista = doMes.filter((a) => filtro === "todos" || a.status === filtro);

  function mudarStatus(id: string, status: StatusAgendamento) {
    store.atualizar((e) => ({
      ...e,
      agendamentos: e.agendamentos.map((x) => (x.id === id ? { ...x, status, atualizadoEm: agoraISO() } : x)),
    }));
    store.avisar(`Marcado como ${NOMES_STATUS_AGD[status].toLowerCase()}.`, "ok");
  }

  async function copiar(a: Agendamento) {
    await navigator.clipboard.writeText([a.legenda, a.hashtags].filter(Boolean).join("\n\n"));
    store.avisar("Legenda copiada.", "ok");
  }

  function duplicar(a: Agendamento) {
    const d = new Date(a.data);
    d.setDate(d.getDate() + 7);
    const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}T${a.data.slice(11, 16)}`;
    store.atualizar((e) => ({
      ...e,
      agendamentos: [...e.agendamentos, { ...a, id: novoId("agd"), aprovacaoId: undefined, data, status: "a_programar", criadoEm: agoraISO(), atualizadoEm: agoraISO() }],
    }));
    store.avisar("Duplicado para a semana seguinte.", "ok");
  }

  return (
    <div className="conteudo">
      <div className="linha" style={{ justifyContent: "space-between", marginBottom: 16 }}>
        <div className="linha">
          <button className="botao-icone" aria-label="Mês anterior" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() - 1, 1))}>
            <Icone nome="setaEsq" />
          </button>
          <h2 style={{ margin: 0, fontSize: 18, minWidth: 170, textAlign: "center" }}>
            {(() => {
              const t = mes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
              return t.charAt(0).toUpperCase() + t.slice(1);
            })()}
          </h2>
          <button className="botao-icone" aria-label="Próximo mês" onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))}>
            <Icone nome="setaDir" />
          </button>
        </div>
        <button className="botao" onClick={() => setAberto("novo")}>
          <Icone nome="mais" /> Agendamento manual
        </button>
      </div>

      {paraPostar.length > 0 && (
        <div className="cartao hora-postar" style={{ marginBottom: 18 }}>
          <h3 style={{ marginTop: 0 }}>
            <Icone nome="instagram" /> Hora de postar ({paraPostar.length})
          </h3>
          <p className="ajuda" style={{ marginTop: -4 }}>
            No celular, toque em <b>Postar no Instagram</b>: a legenda é copiada e a arte já vai para o Instagram. É só colar a legenda e publicar.
          </p>
          <div className="lista">
            {paraPostar.map((a) => (
              <div key={a.id} className="linha hora-postar-item">
                <span>
                  <b>{a.titulo}</b>
                  <span className="ajuda"> · {formatarData(a.data)} · {a.tipo}</span>
                </span>
                <span className="linha" style={{ gap: 6 }}>
                  <BotaoPostar a={a} preparar aoPostar={() => mudarStatus(a.id, "postado")} />
                  <button className="botao sec peq" onClick={() => mudarStatus(a.id, "postado")}>
                    <Icone nome="check" tamanho={14} /> Já postei
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="resumo">
        {(Object.keys(NOMES_STATUS_AGD) as StatusAgendamento[]).map((s) => (
          <div key={s} className="cartao">
            <span className={`status-${s}`}>{NOMES_STATUS_AGD[s]}</span>
            <strong>{contagem(s)}</strong>
          </div>
        ))}
      </div>

      <div className="calendario" style={{ marginBottom: 24 }}>
        {DIAS.map((d) => (
          <div key={d} className="cal-cab">
            {d}
          </div>
        ))}
        {dias.map((d) => {
          const k = chaveDia(d);
          return (
            <div key={k} className={`dia ${d.getMonth() !== mes.getMonth() ? "fora" : ""} ${k === hoje ? "hoje" : ""}`}>
              <div className="num">{d.getDate()}</div>
              {(porDia.get(k) ?? []).map((a) => (
                <button key={a.id} className={`evento ${a.status}`} onClick={() => setAberto(a)} title={a.titulo}>
                  {a.data.slice(11, 16)} {a.titulo}
                </button>
              ))}
            </div>
          );
        })}
      </div>

      <div className="filtros">
        {(["todos", "a_programar", "programado", "postado", "cancelado"] as const).map((s) => (
          <button key={s} className={`filtro ${filtro === s ? "ativo" : ""}`} onClick={() => setFiltro(s)}>
            {s === "todos" ? "Todos" : NOMES_STATUS_AGD[s]}
          </button>
        ))}
      </div>
      {lista.length === 0 ? (
        <p className="vazio">Nenhum agendamento neste mês.</p>
      ) : (
        <div className="lista">
          {lista.map((a) => (
            <div key={a.id} className="cartao" style={{ padding: 14 }}>
              <div className="linha" style={{ justifyContent: "space-between", cursor: "pointer" }} onClick={() => setAberto(a)}>
                <b>{a.titulo}</b>
                <span className="linha" style={{ gap: 8 }}>
                  <SeloInstagram a={a} />
                  <span className={`status-${a.status}`}>{NOMES_STATUS_AGD[a.status]}</span>
                </span>
              </div>
              <div className="linha" style={{ justifyContent: "space-between", marginTop: 6 }}>
                <span className="ajuda">
                  {formatarData(a.data)} · {a.tipo} · {a.redes.join(", ") || "sem rede"}
                </span>
                <div className="linha" style={{ gap: 6 }}>
                  {a.status !== "postado" && (
                    <button className="botao sec peq" onClick={() => mudarStatus(a.id, a.status === "a_programar" ? "programado" : "postado")}>
                      <Icone nome="check" tamanho={14} /> {a.status === "a_programar" ? "Programado" : "Postado"}
                    </button>
                  )}
                  {a.status !== "postado" && a.status !== "cancelado" && a.midias.length > 0 && (
                    <BotaoPostar a={a} secundario aoPostar={() => mudarStatus(a.id, "postado")} />
                  )}
                  <button className="botao sec peq" onClick={() => copiar(a)}>
                    <Icone nome="copiar" tamanho={14} /> Legenda
                  </button>
                  <button className="botao sec peq" onClick={() => duplicar(a)} title="Duplicar para a semana seguinte">
                    Duplicar
                  </button>
                  <button className="botao sec peq" onClick={() => setAberto(a)}>
                    Abrir
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {aberto && <ModalAgendamento item={aberto === "novo" ? null : aberto} aoFechar={() => setAberto(null)} />}
    </div>
  );
}

function ModalAgendamento({ item, aoFechar }: { item: Agendamento | null; aoFechar: () => void }) {
  const store = useStore();
  const [titulo, setTitulo] = useState(item?.titulo ?? "");
  const [tipo, setTipo] = useState<TipoConteudo>(item?.tipo ?? "post");
  const [data, setData] = useState(item?.data ?? "");
  const [legenda, setLegenda] = useState(item?.legenda ?? "");
  const [hashtags, setHashtags] = useState(item?.hashtags ?? "");
  const [redes, setRedes] = useState<string[]>(item?.redes ?? ["Instagram"]);
  const [status, setStatus] = useState<StatusAgendamento>(item?.status ?? "a_programar");
  const [copiado, setCopiado] = useState(false);
  const midias = (item?.midias ?? []).map((id) => store.estado.midias.find((m) => m.id === id)).filter(Boolean);

  function salvar() {
    if (!titulo.trim() || !data) {
      window.alert("Preencha título e data.");
      return;
    }
    const dados = { titulo, tipo, data, legenda, hashtags, redes, status, atualizadoEm: agoraISO() };
    store.atualizar((e) => ({
      ...e,
      agendamentos: item
        ? e.agendamentos.map((a) => (a.id === item.id ? { ...a, ...dados } : a))
        : [...e.agendamentos, { ...dados, id: novoId("agd"), midias: [], criadoEm: agoraISO() }],
    }));
    aoFechar();
    if (item?.publicarAuto && item.publicacao?.status !== "publicada" && item.publicacao?.status !== "cancelada") {
      const novo = { ...item, ...dados };
      agendarNoInstagram(store, novo)
        .then(() => store.avisar("Publicação automática atualizada.", "ok"))
        .catch((e) => store.avisar(`Publicação automática: ${e instanceof Error ? e.message : e}`, "erro"));
    }
  }

  function excluir() {
    if (!item || !window.confirm("Excluir este agendamento?")) return;
    store.atualizar((e) => ({ ...e, agendamentos: e.agendamentos.filter((a) => a.id !== item.id) }));
    aoFechar();
  }

  async function copiarLegenda() {
    await navigator.clipboard.writeText([legenda, hashtags].filter(Boolean).join("\n\n"));
    setCopiado(true);
    setTimeout(() => setCopiado(false), 1500);
  }

  return (
    <div className="modal-fundo" onClick={aoFechar}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3 style={{ marginTop: 0 }}>{item ? "Agendamento" : "Novo agendamento"}</h3>

        <div className="campo">
          <label>Status</label>
          <div className="linha">
            {(Object.keys(NOMES_STATUS_AGD) as StatusAgendamento[]).map((s) => (
              <button key={s} className={`filtro ${status === s ? "ativo" : ""}`} onClick={() => setStatus(s)}>
                {NOMES_STATUS_AGD[s]}
              </button>
            ))}
          </div>
        </div>

        {item && <PainelInstagram item={item} aoFechar={aoFechar} />}

        {midias.length > 0 && (
          <div className="grade-midias" style={{ marginBottom: 14 }}>
            {midias.map((m) => (
              <CartaoMidia key={m!.id} midia={m!} acoes={<BotaoBaixar midia={m!} />} />
            ))}
          </div>
        )}

        <div className="grade-2">
          <div className="campo">
            <label>Título</label>
            <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          </div>
          <div className="campo">
            <label>Formato</label>
            <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoConteudo)}>
              {["post", "carrossel", "reels", "story", "outro"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="campo">
          <label>Data e hora</label>
          <input type="datetime-local" value={data} onChange={(e) => setData(e.target.value)} />
        </div>
        <div className="campo">
          <label>Redes</label>
          <div className="linha">
            {REDES.map((r) => (
              <label key={r} className="linha" style={{ margin: 0, gap: 4 }}>
                <input
                  type="checkbox"
                  checked={redes.includes(r)}
                  onChange={(e) => setRedes((s) => (e.target.checked ? [...s, r] : s.filter((x) => x !== r)))}
                />
                {r}
              </label>
            ))}
          </div>
        </div>
        <div className="campo">
          <label>Legenda</label>
          <textarea rows={5} value={legenda} onChange={(e) => setLegenda(e.target.value)} />
        </div>
        <div className="campo">
          <label>Hashtags</label>
          <input type="text" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
        </div>

        <div className="linha" style={{ justifyContent: "space-between" }}>
          <div className="linha">
            <button className="botao sec" onClick={copiarLegenda}>
              {copiado ? "Copiado!" : "Copiar legenda"}
            </button>
            {item && (
              <button className="botao perigo" onClick={excluir}>
                Excluir
              </button>
            )}
          </div>
          <div className="linha">
            <button className="botao sec" onClick={aoFechar}>
              Fechar
            </button>
            <button className="botao" onClick={salvar}>
              Salvar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SeloInstagram({ a }: { a: Agendamento }) {
  const p = a.publicacao;
  if (!a.publicarAuto || !p || p.status === "cancelada") return null;
  if (p.status === "publicada")
    return p.permalink ? (
      <a className="etiqueta" href={linkSeguro(p.permalink)} target="_blank" rel="noreferrer" style={{ color: "var(--ok)" }}>
        📸 Publicado ↗
      </a>
    ) : (
      <span className="etiqueta" style={{ color: "var(--ok)" }}>📸 Publicado</span>
    );
  if (p.status === "erro") return <span className="etiqueta" style={{ color: "var(--erro)" }} title={p.erro ?? ""}>📸 Erro</span>;
  if (p.status === "publicando") return <span className="etiqueta">📸 Publicando…</span>;
  return <span className="etiqueta" style={{ color: "var(--gemini)" }}>📸 Automático</span>;
}

function PainelInstagram({ item, aoFechar }: { item: Agendamento; aoFechar: () => void }) {
  const store = useStore();
  const ig = useInstagram(store);
  const [trabalhando, setTrabalhando] = useState(false);
  if (!store.nuvem) return null;
  const p = item.publicacao;
  const ativo = item.publicarAuto && p && p.status !== "cancelada";

  async function fazer(fn: () => Promise<unknown>, ok: string) {
    setTrabalhando(true);
    try {
      await fn();
      store.avisar(ok, "ok");
      aoFechar();
    } catch (e) {
      store.avisar(`Publicação automática: ${e instanceof Error ? e.message : e}`, "erro");
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <div className="cartao" style={{ marginBottom: 14, padding: 14 }}>
      <div className="linha" style={{ justifyContent: "space-between" }}>
        <b className="linha" style={{ gap: 6 }}>
          <Icone nome="instagram" tamanho={16} /> Instagram
        </b>
        <SeloInstagram a={item} />
      </div>
      {p?.status === "publicada" ? (
        <p className="ajuda" style={{ marginBottom: 0 }}>
          Publicado{ig.destino ? ` (${ig.destino.nome})` : ""}.{" "}
          {p.permalink && (
            <a href={linkSeguro(p.permalink)} target="_blank" rel="noreferrer">
              Ver a publicação
            </a>
          )}
        </p>
      ) : !ig.destino ? (
        <p className="ajuda" style={{ marginBottom: 0 }}>
          {ig.noPlano || ig.metricool?.propria
            ? "Este perfil ainda não está pronto para publicar sozinho (veja Perfis e redes)."
            : "🔒 Publicação automática a partir do plano Essencial (ou com o seu próprio Metricool, em Configurações)."}
        </p>
      ) : (
        <>
          {p?.status === "erro" && <div className="erro-msg">{p.erro}</div>}
          <p className="ajuda">
            {ativo
              ? `Vai sair sozinho na data e hora marcadas (${ig.destino.nome}).`
              : `Publique sozinho na data marcada (${ig.destino.nome}). As imagens viram JPEG automaticamente.`}
          </p>
          <div className="linha" style={{ gap: 8 }}>
            {!ativo || p?.status === "erro" ? (
              <button className="botao peq" disabled={trabalhando || !item.midias.length} onClick={() => fazer(() => agendarNoInstagram(store, item), "Publicação automática agendada.")}>
                {trabalhando ? "Preparando..." : p?.status === "erro" ? "Tentar de novo" : "Publicar automaticamente na data"}
              </button>
            ) : (
              <button className="botao sec peq" disabled={trabalhando} onClick={() => fazer(() => cancelarNoInstagram(store, item.id), "Publicação automática cancelada.")}>
                Cancelar publicação automática
              </button>
            )}
            <button
              className="botao sec peq"
              disabled={trabalhando || !item.midias.length}
              onClick={() => {
                if (window.confirm(`Publicar agora (${ig.destino!.nome})?`)) fazer(() => agendarNoInstagram(store, item, { agora: true }), ig.destino!.via === "metricool" ? "Enviado ao Metricool: sai em cerca de 2 minutos." : "Enviado para o Instagram.");
              }}
            >
              Publicar agora
            </button>
          </div>
          {!item.midias.length && <p className="ajuda" style={{ fontSize: 12 }}>Este item não tem imagem nem vídeo.</p>}
        </>
      )}
    </div>
  );
}

/** Copia a legenda e manda a arte/vídeo para o Instagram pelo compartilhar do celular (no computador, baixa). */
function BotaoPostar({ a, preparar, secundario, aoPostar }: { a: Agendamento; preparar?: boolean; secundario?: boolean; aoPostar: () => void }) {
  const store = useStore();
  const [trabalhando, setTrabalhando] = useState(false);
  // Deixa os arquivos prontos antes do toque: o celular só abre o compartilhar logo depois do toque.
  useEffect(() => {
    if (preparar) prepararArquivos(store, a).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preparar, a.id, a.midias.join(",")]);

  async function postar() {
    setTrabalhando(true);
    try {
      const r = await postarNoInstagram(store, a);
      if (r === "compartilhado") {
        if (window.confirm("Conseguiu postar no Instagram? Marcar como postado no calendário?")) aoPostar();
      } else if (r === "baixado") {
        store.avisar("Arte baixada e legenda copiada. Abra o Instagram, escolha o arquivo e cole a legenda. Depois marque como postado.", "info");
      } else if (r === "sem_arquivo") {
        store.avisar("Não achei a arte deste post neste aparelho. A legenda foi copiada.", "erro");
      }
    } catch (e) {
      store.avisar(`Não consegui preparar o post: ${(e as Error).message}`, "erro");
    } finally {
      setTrabalhando(false);
    }
  }

  return (
    <button className={`botao peq ${secundario ? "sec" : ""}`} disabled={trabalhando} onClick={postar} title="Copia a legenda e abre o Instagram com a arte">
      {trabalhando ? <span className="girando" /> : <Icone nome="instagram" tamanho={14} />} Postar no Instagram
    </button>
  );
}
