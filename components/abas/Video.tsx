"use client";

import { useState } from "react";
import { nomeIA } from "@/lib/catalogoIA";
import { custoEstimadoVideo, iniciarVideo } from "@/lib/servicos";
import { useStore } from "@/lib/store";
import { textoCusto } from "@/lib/custo";
import { formatarData } from "@/lib/util";
import { BotaoBaixar, CartaoMidia, CartaoProducao, MidiaPorId } from "../MidiaView";
import Microfone from "../Microfone";
import SeletorMidias from "../SeletorMidias";

export default function Video({ provedor }: { provedor: "veo" | "seedance" }) {
  const store = useStore();
  const { estado } = store;
  const nome = nomeIA(provedor === "veo" ? estado.config.modeloVeoFal : estado.config.prefixoSeedance);
  const [titulo, setTitulo] = useState("");
  const [prompt, setPrompt] = useState("");
  const [proporcao, setProporcao] = useState("9:16");
  const [duracao, setDuracao] = useState("");
  const [imagem, setImagem] = useState<string>();
  const [seletor, setSeletor] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string>();

  const custoTexto = textoCusto(custoEstimadoVideo(estado.config, provedor), estado.config.cambio);
  const videos = estado.midias.filter((m) => m.origem === provedor && m.status !== "gerando");
  const emProducao = estado.midias.filter((m) => m.origem === provedor && m.status === "gerando");

  async function gerar() {
    if (!prompt.trim()) return;
    if (estado.config.confirmarVideos && !window.confirm(`Gerar vídeo no ${nome}? Custo estimado: ${custoTexto}.`)) return;
    setErro(undefined);
    setOcupado(true);
    try {
      await iniciarVideo(store, {
        provedor,
        prompt: prompt.trim(),
        pedidoPor: "voce",
        titulo: titulo.trim() || prompt.trim().slice(0, 50),
        imagemId: imagem,
        proporcao,
        duracao: duracao || undefined,
      });
      setPrompt("");
      setTitulo("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="conteudo">
      {emProducao.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 className="linha" style={{ gap: 8, margin: "0 0 12px" }}>
            <span className="girando" /> Em produção agora ({emProducao.length})
          </h3>
          <div className="lista" style={{ gap: 10 }}>
            {emProducao.map((m) => (
              <CartaoProducao key={m.id} midia={m} />
            ))}
          </div>
          <p className="ajuda" style={{ fontSize: 12 }}>
            A porcentagem é uma estimativa pelo tempo médio dos seus últimos vídeos; o serviço não informa o progresso real.
            O vídeo aparece abaixo e em Mídias assim que ficar pronto.
          </p>
        </div>
      )}
      <div className="cartao" style={{ maxWidth: 820, marginBottom: 24 }}>
        <h3>Novo vídeo no {nome}</h3>
        <p className="ajuda">
          {provedor === "veo"
            ? "Vídeos curtos com áudio. É o mais barato: use como padrão. A IA usada é escolhida em Configurações."
            : "Mais caro, ótimo para cenas cinematográficas e pessoas realistas. Com imagem inicial, a proporção segue a da imagem."}{" "}
          O vídeo leva alguns minutos e aparece abaixo quando ficar pronto.
        </p>
        <div className="campo">
          <label>Título (para você se organizar)</label>
          <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: Reels apresentação" />
        </div>
        <div className="campo">
          <label className="linha" style={{ justifyContent: "space-between" }}>
            Prompt
            <Microfone aoParcial={(fala) => setPrompt(fala)} aoFinal={(fala) => setPrompt(fala)} />
          </label>
          <textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Descreva a cena, a ação, o movimento de câmera, a luz, o estilo e o áudio…"
          />
        </div>
        <div className="linha" style={{ marginBottom: 14 }}>
          <div>
            <label>Proporção</label>
            <select value={proporcao} onChange={(e) => setProporcao(e.target.value)} style={{ width: 140 }}>
              <option value="9:16">9:16 (reels/stories)</option>
              <option value="16:9">16:9 (horizontal)</option>
            </select>
          </div>
          <div>
            <label>Duração (segundos, opcional)</label>
            <input type="text" value={duracao} onChange={(e) => setDuracao(e.target.value)} placeholder={provedor === "seedance" ? "ex.: 5" : "ex.: 8 (até 10)"} style={{ width: 140 }} />
          </div>
          <div>
            <label>Imagem inicial (opcional)</label>
            <div className="linha">
              <button className="botao sec" onClick={() => setSeletor(true)}>
                {imagem ? "Trocar imagem" : "Escolher imagem"}
              </button>
              {imagem && (
                <button className="botao sec peq" onClick={() => setImagem(undefined)}>
                  Remover
                </button>
              )}
            </div>
          </div>
        </div>
        {imagem && (
          <div style={{ marginBottom: 14 }}>
            <MidiaPorId id={imagem} />
          </div>
        )}
        <div className="linha">
          <button className="botao" onClick={gerar} disabled={ocupado || !prompt.trim()}>
            {ocupado ? "Enviando…" : `Gerar vídeo (~${custoTexto})`}
          </button>
        </div>
        {erro && <div className="erro-msg">{erro}</div>}
      </div>

      <h3>Vídeos prontos do {nome}</h3>
      {videos.length === 0 ? (
        <p className="vazio">Nenhum vídeo ainda.</p>
      ) : (
        <div className="grade-midias" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
          {videos.map((m) => (
            <div key={m.id}>
              <CartaoMidia midia={m} acoes={<BotaoBaixar midia={m} />} />
              <p className="ajuda" style={{ margin: "4px 2px" }} title={m.prompt}>
                {formatarData(m.criadoEm)}
              </p>
            </div>
          ))}
        </div>
      )}

      {seletor && (
        <SeletorMidias
          multiplo={false}
          selecionadas={imagem ? [imagem] : []}
          aoConfirmar={(ids) => setImagem(ids[0])}
          aoFechar={() => setSeletor(false)}
        />
      )}
    </div>
  );
}
