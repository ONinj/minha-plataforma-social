"use client";

import { useEffect, useState } from "react";
import { chamarClaude } from "@/lib/servicos";
import { PREFIXO_RESUMO_ANTERIOR, transcricao } from "@/lib/resumo";
import { pedirAoGerente, tirarDaFila, useTarefaGerente } from "@/lib/tarefaGerente";
import { useStore } from "@/lib/store";
import ChatClaudeView from "../ChatClaudeView";
import Icone from "../Icone";
import { CartaoMidia } from "../MidiaView";

const SUGESTOES = [
  "Monte o planejamento do próximo mês: 3 posts por semana e stories diários.",
  "Crie 3 cards de feed com dicas do nicho, com a mesma identidade visual.",
  "Faça um reels de 8 segundos apresentando o perfil, com uma imagem de referência antes.",
  "Escreva 5 legendas para posts desta semana, com chamadas diferentes.",
  "Me faça as perguntas que faltam para você conhecer bem este perfil.",
];

export default function Gerente({
  pendente,
  anexosIniciais,
  aoConsumir,
  aoConsumirAnexos,
}: {
  pendente?: string;
  anexosIniciais?: string[];
  aoConsumir: () => void;
  aoConsumirAnexos: () => void;
}) {
  const store = useStore();
  // O trabalho continua mesmo com a Central fechada; aqui só mostramos o andamento.
  const { ocupado, etapa, erro, pedido, fila } = useTarefaGerente();

  // Os anexos vindos da aba Mídias já foram para a caixa de envio; limpa o pedido.
  useEffect(() => {
    if (anexosIniciais?.length) aoConsumirAnexos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anexosIniciais]);

  // Mensagens vindas da aba Aprovações (ajustes, produzir planejamento). Se ele estiver ocupado, entram na fila.
  useEffect(() => {
    if (pendente) {
      aoConsumir();
      enviar(pendente, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendente]);

  function enviar(texto: string, anexos: string[]) {
    pedirAoGerente(store, texto, anexos);
  }

  // Conversa nova, limpa e barata, levando um resumo curto da anterior (feito pela IA mais barata).
  const [preparando, setPreparando] = useState(false);
  async function novaConversa() {
    if (!confirm("Começar uma conversa nova com o gerente? Ele leva um resumo do que vocês combinaram aqui. O perfil, o guia da marca, as mídias, as aprovações e o calendário continuam valendo.")) return;
    const texto = transcricao(store.obter().chatGerente);
    let resumo = "";
    if (texto.trim().length > 200) {
      setPreparando(true);
      try {
        const r = await chamarClaude(store, {
          prompt: "resumo",
          modelo: "claude-haiku-5-5",
          effort: "low",
          uso: "Resumo da conversa",
          messages: [{ role: "user", content: `Resuma esta conversa:\n\n${texto}` }],
        });
        resumo = r.stop_reason === "refusal" ? "" : r.content.map((b) => (b.type === "text" ? b.text : "")).join("").trim();
      } catch {
        store.avisar("Não consegui resumir a conversa anterior; a nova começa só com o perfil e o guia da marca.", "info");
      } finally {
        setPreparando(false);
      }
    }
    store.atualizar((e) => ({
      ...e,
      chatGerente: resumo ? [{ role: "user", content: [{ type: "text", text: `${PREFIXO_RESUMO_ANTERIOR}\n${resumo}` }] }] : [],
    }));
  }

  return (
    <>
      <ChatClaudeView
        mensagens={store.estado.chatGerente}
        ocupado={ocupado || preparando}
        etapa={preparando ? "Resumindo a conversa para começar uma nova..." : pedido ? "Esperando você aprovar a referência..." : etapa}
        erro={erro}
        permitirAnexos
        anexosIniciais={anexosIniciais}
        fila={fila}
        aoTirarDaFila={tirarDaFila}
        aoNovaConversa={novaConversa}
        placeholder="Dê a ideia, peça o planejamento ou anexe fotos e vídeos no + (Enter envia)"
        aoEnviar={enviar}
        boasVindas={
          <div className="boas-vindas">
            <div className="orb">
              <Icone nome="central" tamanho={30} />
            </div>
            <h2 className="titulo-pagina">
              O que vamos criar para <span className="gradiente-texto">{store.marca.nome}</span>?
            </h2>
            <p className="ajuda">
              Fale com o gerente. Ele planeja, escreve os prompts, cria as imagens (Nano Banana 3 e outras) e os vídeos (MiniMax H3, MAGI-2, Wan 3.0 e
              Seedance), revisa tudo e coloca em <b>Aprovações</b>. Anexe, cole ou arraste fotos e vídeos reais, como a
              foto de um produto para animar.
            </p>
            <div className="sugestoes">
              {SUGESTOES.map((s) => (
                <button key={s} className="sugestao" onClick={() => enviar(s, [])}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        }
      />
      {pedido && (
        <div className="modal-fundo">
          <div className="modal">
            <h3 style={{ marginTop: 0 }}>Aprovar imagem como referência?</h3>
            <p className="ajuda">
              O gerente quer usar {pedido.midias.length > 1 ? "estas imagens feitas por IA" : "esta imagem feita por IA"}{" "}
              como referência {pedido.motivo}. Depois de aprovada, ela fica liberada para as próximas vezes.
            </p>
            <div className="grade-midias" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", marginBottom: 16 }}>
              {pedido.midias.map((m) => (
                <CartaoMidia key={m.id} midia={m} />
              ))}
            </div>
            <div className="linha" style={{ justifyContent: "flex-end" }}>
              <button className="botao perigo" onClick={() => pedido.responder(false)}>
                Não usar
              </button>
              <button className="botao ok" onClick={() => pedido.responder(true)}>
                ✓ Aprovar como referência
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
