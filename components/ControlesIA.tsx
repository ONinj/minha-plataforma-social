"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import type { Configuracoes } from "@/lib/tipos";
import Icone from "./Icone";

const MODELOS = [
  { id: "claude-opus-5-5", nome: "Opus 5.5", sub: "Melhor qualidade" },
  { id: "claude-sonnet-5-5", nome: "Sonnet 5.5", sub: "Metade do preço, muito bom no dia a dia" },
  { id: "claude-haiku-5-5", nome: "Haiku 5.5", sub: "Bem barato, para tarefas simples" },
];
const ESFORCOS: { id: Configuracoes["esforcoGerente"]; nome: string; sub: string; plano?: string }[] = [
  { id: "auto", nome: "Automático", sub: "Pensa mais só quando precisa (recomendado)" },
  { id: "low", nome: "Baixo", sub: "Mais rápido e barato" },
  { id: "medium", nome: "Médio", sub: "Equilíbrio entre qualidade e custo" },
  { id: "high", nome: "Alto", sub: "Planejamentos mais caprichados", plano: "Profissional" },
  { id: "max", nome: "Máximo", sub: "O mais completo, mais lento", plano: "Premium" },
];
const ORDEM = ["low", "medium", "high", "xhigh", "max"];

/** Menuzinho que abre para cima, a partir da barra de escrita. */
function Escolha<T extends string>({ rotulo, titulo, valor, opcoes, aoEscolher }: {
  rotulo: string;
  titulo: string;
  valor: T;
  opcoes: { id: T; nome: string; sub: string; bloqueado?: string }[];
  aoEscolher: (v: T) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const fechar = (e: PointerEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("pointerdown", fechar);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", fechar);
      window.removeEventListener("keydown", esc);
    };
  }, [aberto]);
  return (
    <div className="chip-ia-caixa" ref={caixa}>
      <button type="button" className={`chip-ia ${aberto ? "aberto" : ""}`} onClick={() => setAberto((a) => !a)} aria-haspopup="menu" aria-expanded={aberto} title={titulo}>
        {rotulo}
        <Icone nome="seta" tamanho={12} />
      </button>
      {aberto && (
        <div className="chip-ia-menu" role="menu">
          <div className="chip-ia-titulo">{titulo}</div>
          {opcoes.map((o) => (
            <button
              key={o.id}
              type="button"
              role="menuitemradio"
              aria-checked={o.id === valor}
              className={`menu-item ${o.id === valor ? "ativo" : ""}`}
              disabled={!!o.bloqueado}
              onClick={() => {
                aoEscolher(o.id);
                setAberto(false);
              }}
            >
              <span style={{ flex: 1 }}>
                {o.bloqueado ? "🔒 " : ""}
                {o.nome}
                <span className="sub">{o.bloqueado ?? o.sub}</span>
              </span>
              {o.id === valor && <Icone nome="check" tamanho={15} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Modelo do Claude e esforço, logo abaixo da barra de escrita do chat. */
export default function ControlesIA({ ocupado }: { ocupado?: boolean }) {
  const store = useStore();
  const c = store.conta.config;
  const r = store.nuvem?.recursos;
  const mudar = <K extends keyof Configuracoes>(k: K, v: Configuracoes[K]) => store.atualizar((e) => ({ ...e, config: { ...e.config, [k]: v } }));
  const modelo = MODELOS.find((m) => m.id === c.modeloClaude) ?? { id: c.modeloClaude, nome: c.modeloClaude, sub: "" };
  const esforco = ESFORCOS.find((e) => e.id === c.esforcoGerente) ?? ESFORCOS[0];
  return (
    <div className="entrada-rodape">
      <Escolha
        rotulo={modelo.nome}
        titulo="Modelo do Claude"
        valor={c.modeloClaude}
        opcoes={MODELOS.map((m) => ({ ...m, bloqueado: r && !r.claude.includes(m.id) ? "Disponível em outro plano" : undefined }))}
        aoEscolher={(v) => mudar("modeloClaude", v)}
      />
      <Escolha
        rotulo={esforco.nome}
        titulo="Esforço (quanto o Claude pensa)"
        valor={c.esforcoGerente}
        opcoes={ESFORCOS.map((e) => ({
          ...e,
          bloqueado: r && e.id !== "auto" && ORDEM.indexOf(e.id) > ORDEM.indexOf(r.esforco_max) ? `A partir do plano ${e.plano ?? "superior"}` : undefined,
        }))}
        aoEscolher={(v) => mudar("esforcoGerente", v)}
      />
      {ocupado && <span className="girando" style={{ width: 13, height: 13, marginLeft: 4 }} aria-label="Trabalhando" />}
    </div>
  );
}
