"use client";

import { useEffect, useRef, useState } from "react";
import { beneficios, estimativa } from "@/lib/planos";
import type { InfoNuvem } from "@/lib/sincronia";
import { brl } from "@/lib/util";
import Icone from "./Icone";
import Login from "./Login";
import BambuzalAnimado from "./BambuzalAnimado";
import Logo from "./Logo";

type Planos = {
  planos: InfoNuvem["planos"];
  cambio: number;
  precos: InfoNuvem["precos"];
  whatsapp: string;
  publicacaoAtiva?: boolean;
};

const PASSOS = [
  { n: "1", titulo: "Crie o perfil da marca", texto: "Responda 7 perguntas rápidas ou envie o manual da marca. A IA aprende o tom de voz, as cores e o estilo do seu cliente." },
  { n: "2", titulo: "Peça ao gerente", texto: "\"Monte o planejamento de dezembro\" ou \"crie 3 reels da promoção\". Ele planeja, escreve as legendas e cria as imagens e os vídeos." },
  { n: "3", titulo: "Aprove e publique", texto: "Tudo chega para você aprovar. O que você aprova vai para o calendário e, na hora marcada, vai para o Instagram em um toque, com a legenda pronta." },
];

const FUNCOES = [
  { icone: "central", titulo: "Gerente de marketing com IA", texto: "Conversa como um profissional: faz as perguntas certas, monta o planejamento do mês e entrega cada peça pronta." },
  { icone: "imagem", titulo: "Imagens com as melhores IAs", texto: "Nano Banana 3, MAI-Image e GPT Image. Posts, stories e carrosséis nas cores da marca, criados do zero ou a partir das fotos reais do cliente." },
  { icone: "video", titulo: "Vídeos com IA de ponta", texto: "MiniMax H3, MAGI-2, Wan 3.0 e Seedance 2.5: reels a partir de texto, de uma foto do produto ou de um vídeo de referência." },
  { icone: "aprovar", titulo: "Aprovações sem bagunça", texto: "Aprove, peça ajuste (volta direto para o gerente) ou reprove. Nada sai sem o seu ok." },
  { icone: "calendario", titulo: "Calendário e publicação automática", texto: "Veja o mês inteiro e deixe os posts saírem sozinhos no Instagram na data marcada.", publicacao: true },
  { icone: "perfis", titulo: "Vários clientes num lugar só", texto: "Cada perfil com a própria marca, conversas, mídias, aprovações e calendário. Troque com um clique." },
  { icone: "editar", titulo: "Editor de vídeo estilo CapCut", texto: "Corte, legendas automáticas, transições, filtros, figurinhas, música e vídeo sobre vídeo. O Claude monta a primeira versão." },
  { icone: "biblioteca", titulo: "Biblioteca de referências", texto: "Fotos e vídeos reais organizados em pastas (ou importados do Google Drive) para a IA usar." },
  { icone: "carteira", titulo: "Créditos sem surpresa", texto: "Você vê quanto cada ação custa antes de gerar. Sem créditos, a geração para: nunca tem conta inesperada." },
];

const TELAS = [
  { img: "/vendas/midias.jpg", titulo: "Mídias", texto: "As fotos do cliente e tudo o que a IA criou, num lugar só." },
  { img: "/vendas/aprovacoes.jpg", titulo: "Aprovações", texto: "Legenda, hashtags, data e mídia, prontos para aprovar." },
  { img: "/vendas/calendario.jpg", titulo: "Calendário", texto: "O mês de cada cliente organizado." },
  { img: "/vendas/perfil-marca.jpg", titulo: "Perfil da marca", texto: "A IA aprende o jeito de cada cliente." },
];

const FAIXA = ["Claude", "Nano Banana 3", "MiniMax H3", "MAGI-2", "Wan 3.0", "Seedance 2.5", "Legendas automáticas", "Editor de vídeo", "Aprovação por link", "Calendário", "Equipe", "Postar em um toque"];

const PUBLICOS = [
  { titulo: "Social medias", texto: "Atenda mais clientes sem perder qualidade: o gerente faz o trabalho pesado e você aprova.", icone: "perfis" },
  { titulo: "Agências", texto: "Cada cliente com o próprio perfil de marca, calendário e aprovações, e você no controle dos custos.", icone: "central" },
  { titulo: "Pequenos negócios", texto: "Tenha presença profissional no Instagram sem precisar contratar uma equipe.", icone: "estrela" },
];

/** Animações da página: revela os blocos ao rolar, parallax dos fundos e barra de progresso. */
function useAnimacoes(raiz: React.RefObject<HTMLDivElement | null>, deps: unknown[]) {
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const revelar = el.querySelectorAll<HTMLElement>("[data-revelar]:not(.visivel)");
    if (calmo || typeof IntersectionObserver === "undefined") {
      revelar.forEach((x) => x.classList.add("visivel"));
      return;
    }
    const io = new IntersectionObserver(
      (itens) => itens.forEach((i) => {
        if (i.isIntersecting) {
          i.target.classList.add("visivel");
          io.unobserve(i.target);
        }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    revelar.forEach((x) => io.observe(x));
    const paralaxe = [...el.querySelectorAll<HTMLElement>("[data-paralaxe]")];
    const inclinar = [...el.querySelectorAll<HTMLElement>("[data-inclinar]")];
    let pedido = 0;
    const atualizar = () => {
      pedido = 0;
      const y = window.scrollY, vh = window.innerHeight;
      const total = Math.max(1, document.documentElement.scrollHeight - vh);
      el.style.setProperty("--progresso", String(Math.min(1, y / total)));
      for (const x of inclinar) {
        const r = x.getBoundingClientRect();
        if (r.top > vh || r.bottom < 0) continue;
        x.style.setProperty("--incl", String(Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.75)))));
      }
      el.classList.toggle("rolou", y > 20);
      for (const p of paralaxe) {
        const r = p.parentElement!.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) continue;
        const centro = r.top + r.height / 2 - vh / 2;
        p.style.transform = `translate3d(0, ${(-centro * Number(p.dataset.paralaxe)).toFixed(1)}px, 0)`;
      }
    };
    const rolar = () => {
      if (!pedido) pedido = requestAnimationFrame(atualizar);
    };
    atualizar();
    window.addEventListener("scroll", rolar, { passive: true });
    window.addEventListener("resize", rolar);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", rolar);
      window.removeEventListener("resize", rolar);
      cancelAnimationFrame(pedido);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const PERGUNTAS = [
  { p: "Preciso entender de inteligência artificial?", r: "Não. Você conversa em português com o gerente, como faria com uma pessoa. Ele escreve os comandos para as IAs de imagem e vídeo." },
  { p: "Como funcionam os créditos?", r: "Cada plano traz créditos por mês. Cada imagem, vídeo ou conversa usa créditos pelo custo real da IA, e você vê o valor antes de gerar vídeos. Parte do que sobra passa para o mês seguinte, conforme o plano. Se precisar de mais, compre uma recarga, que não vence." },
  { p: "Tem teste grátis?", r: "Sim. Ao criar a conta você ganha créditos de teste para conhecer a plataforma, sem cartão." },
  { p: "A publicação no Instagram é automática?", r: "Sim, nos planos pagos (com limite mensal no Essencial e no Profissional, e sem limite no Premium). A conta do Instagram precisa ser profissional. Você também pode baixar tudo e postar como preferir.", publicacao: true },
  { p: "Posso cancelar quando quiser?", r: "Pode. O cancelamento é feito na própria plataforma e os créditos que sobraram continuam valendo até acabar." },
  { p: "Como pago?", r: "Pix, boleto ou cartão, pelo Asaas. Os créditos entram assim que o pagamento é confirmado." },
  { p: "A IA erra?", r: "Às vezes, por isso tudo passa pela sua aprovação. Textos dentro das imagens e detalhes de logos podem sair diferentes; vale revisar antes de aprovar." },
];

/** Página de vendas: aparece para quem ainda não entrou na plataforma. */
export default function PaginaVendas() {
  const [login, setLogin] = useState<null | "entrar" | "criar">(null);
  const [dados, setDados] = useState<Planos | null>(null);
  const [aberta, setAberta] = useState<number | null>(0);
  const raiz = useRef<HTMLDivElement>(null);
  const [depoimentos, setDepoimentos] = useState<{ id: string; nome: string; cargo: string | null; texto: string; nota: number }[]>([]);

  useEffect(() => {
    fetch("/api/planos")
      .then((r) => r.json())
      .then((d: Planos) => setDados(d.planos?.length ? d : null))
      .catch(() => {});
    fetch("/api/depoimentos")
      .then((r) => r.json())
      .then((d) => setDepoimentos(d.depoimentos ?? []))
      .catch(() => {});
  }, []);

  useAnimacoes(raiz, [dados, depoimentos.length, login]);

  if (login) return <Login modoInicial={login} aoVoltar={() => setLogin(null)} />;

  // Enquanto a publicação automática não estiver ligada na plataforma, a página diz "em breve".
  const emBreve = !dados?.publicacaoAtiva;
  const funcoes = FUNCOES.map((f) => (f.publicacao && emBreve ? { ...f, titulo: "Calendário e postagem em um toque", texto: "Veja o mês inteiro organizado. Na hora marcada, um toque no celular e o post vai para o Instagram com a legenda pronta. Publicação automática em breve." } : f));
  const perguntas = PERGUNTAS.map((q) =>
    q.publicacao && emBreve ? { ...q, r: "Está chegando. Hoje, na hora marcada, o Galhos avisa e você posta em um toque pelo celular: a arte vai direto para o Instagram e a legenda já fica copiada. Em breve os planos pagos vão publicar sozinhos na data marcada." } : q,
  );
  const zap = dados?.whatsapp
    ? `https://wa.me/${dados.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent("Olá! Quero saber mais sobre a Galhos.")}`
    : null;

  const atraso = (i: number) => ({ "--atraso": `${i * 90}ms` }) as React.CSSProperties;

  return (
    <div className="vendas" ref={raiz}>
      <div className="vendas-progresso" aria-hidden="true" />
      <header className="vendas-topo">
        <div className="vendas-largura linha" style={{ justifyContent: "space-between" }}>
          <div className="linha" style={{ gap: 10 }}>
            <Logo tamanho={32} />
            <b style={{ fontSize: 18 }}>Galhos</b>
          </div>
          <nav className="vendas-menu" aria-label="Seções">
            <a href="#como-funciona">Como funciona</a>
            <a href="#recursos">Recursos</a>
            {dados && <a href="#planos">Planos</a>}
            <a href="#perguntas">Dúvidas</a>
          </nav>
          <div className="linha" style={{ gap: 8 }}>
            <button className="botao sec peq" onClick={() => setLogin("entrar")}>Entrar</button>
            <button className="botao peq" onClick={() => setLogin("criar")}>Testar grátis</button>
          </div>
        </div>
      </header>

      {/* Abertura: bambuzal animado */}
      <section className="vendas-abertura">
        <BambuzalAnimado />
        <div className="vendas-abertura-brilho" aria-hidden="true" />
        <div className="vendas-largura vendas-abertura-conteudo">
          <span className="vendas-abertura-logo vendas-entrar" style={atraso(0)}><Logo tamanho={76} /></span>
          <span className="etiqueta vendas-entrar" style={atraso(1)}>✨ Para social medias e agências</span>
          <h1 className="vendas-entrar" style={atraso(2)}>
            Seu gerente de marketing com IA,
            <br />
            <span className="vendas-gradiente">do planejamento ao post publicado.</span>
          </h1>
          <p className="vendas-entrar" style={atraso(3)}>
            A Galhos planeja o mês, cria imagens e vídeos com as melhores IAs, edita seus vídeos, organiza as aprovações e
            publica no Instagram. Tudo no estilo de cada cliente, num lugar só.
          </p>
          <div className="linha vendas-entrar" style={{ gap: 10, justifyContent: "center", flexWrap: "wrap", ...atraso(4) }}>
            <button className="botao vendas-botao-grande" onClick={() => setLogin("criar")}>
              Começar grátis
            </button>
            <a className="botao sec vendas-botao-vidro" href={dados ? "#planos" : "#recursos"}>
              {dados ? "Ver planos" : "Ver recursos"}
            </a>
          </div>
          <p className="ajuda vendas-entrar" style={{ marginTop: 12, ...atraso(5) }}>Créditos de teste grátis · sem cartão · cancele quando quiser</p>
        </div>
        <a className="vendas-rolar vendas-entrar" style={atraso(7)} href="#como-funciona" aria-label="Rolar para baixo">
          <span />
        </a>
      </section>

      {/* Faixa com as IAs e recursos, passando sem parar */}
      <div className="vendas-faixa" aria-label="Recursos">
        <div className="vendas-faixa-trilho">
          {[...FAIXA, ...FAIXA].map((f, i) => (
            <span key={i}>
              <i aria-hidden="true">◆</i> {f}
            </span>
          ))}
        </div>
      </div>

      <section id="como-funciona" className="vendas-largura vendas-secao vendas-com-bambu">
        <img className="vendas-bambu esq" src="/vendas/bambus-esquerda.png" alt="" data-paralaxe="0.25" aria-hidden="true" />
        <h2 data-revelar>Como funciona</h2>
        <div className="vendas-grade-3 vendas-passos">
          {PASSOS.map((p, i) => (
            <div key={p.n} className="cartao vendas-cartao" data-revelar style={atraso(i + 1)}>
              <span className="vendas-numero">{p.n}</span>
              <h3 style={{ marginTop: 10 }}>{p.titulo}</h3>
              <p className="ajuda" style={{ margin: 0 }}>{p.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="recursos" className="vendas-largura vendas-secao">
        <h2 data-revelar>Tudo o que você precisa para cuidar das redes dos seus clientes</h2>
        <div className="vendas-grade-3">
          {funcoes.map((f, i) => (
            <div key={f.titulo} className="cartao vendas-cartao" data-revelar style={atraso(i % 3)}>
              <span className="vendas-icone"><Icone nome={f.icone} tamanho={18} /></span>
              <h3 style={{ margin: "10px 0 6px", fontSize: 15 }}>{f.titulo}</h3>
              <p className="ajuda" style={{ margin: 0 }}>{f.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="vendas-largura vendas-secao vendas-com-bambu">
        <img className="vendas-bambu dir" src="/vendas/bambus-direita.png" alt="" data-paralaxe="0.3" aria-hidden="true" />
        <h2 data-revelar>Veja por dentro</h2>
        <div className="vendas-telas">
          {TELAS.map((t, i) => (
            <figure key={t.img} className={`vendas-tela-linha ${i % 2 ? "invertida" : ""}`}>
              <img className="vendas-print" src={t.img} alt={`Tela ${t.titulo} da Galhos`} loading="lazy" data-revelar={i % 2 ? "direita" : "esquerda"} />
              <figcaption data-revelar style={atraso(1)}>
                <span className="vendas-numero">{i + 1}</span>
                <h3>{t.titulo}</h3>
                <p className="ajuda">{t.texto}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      {dados && (
        <section id="planos" className="vendas-planos-bloco">
          <div className="vendas-largura vendas-secao" style={{ paddingTop: 0 }}>
            <h2 data-revelar>Planos</h2>
            <p className="ajuda" style={{ textAlign: "center", marginTop: -8 }} data-revelar>1 crédito = R$ 0,10 de uso de IA. Sem fidelidade.</p>
            <div className="planos" style={{ marginTop: 18 }}>
              {dados.planos.map((p, i) => (
                <div key={p.id} className={`plano ${p.id === "profissional" ? "destaque" : ""}`} data-revelar="zoom" style={atraso(i)}>
                  {p.id === "profissional" && <span className="vendas-selo">Mais escolhido</span>}
                  <b style={{ fontSize: 16 }}>{p.nome}</b>
                  <div className="preco">
                    {brl(p.preco)}
                    <small>/mês</small>
                  </div>
                  <span className="etiqueta">{p.creditos_mensais.toLocaleString("pt-BR")} créditos por mês</span>
                  <span className="ajuda">{estimativa(dados, p.creditos_mensais)}</span>
                  <ul>
                    {beneficios(p.recursos).map((b) => (
                      <li key={b.texto} className={b.tem ? "" : "nao"}>
                        {b.texto}
                        {b.tem && emBreve && b.texto.startsWith("Publicação automática") ? " (em breve)" : ""}
                      </li>
                    ))}
                  </ul>
                  <button className="botao" style={{ marginTop: "auto", width: "100%" }} onClick={() => setLogin("criar")}>
                    Começar grátis
                  </button>
                </div>
              ))}
              <div className="plano" data-revelar="zoom" style={atraso(dados.planos.length)}>
                <b style={{ fontSize: 16 }}>Empresa</b>
                <div className="preco" style={{ fontSize: 22 }}>Sob consulta</div>
                <span className="ajuda">Para agências e empresas com muitos perfis.</span>
                <ul>
                  <li>Dezenas de perfis de clientes</li>
                  <li>Todas as IAs no máximo</li>
                  <li>Créditos e valor combinados</li>
                  <li>Publicação automática sem limite{emBreve ? " (em breve)" : ""}</li>
                  <li>Atendimento dedicado</li>
                </ul>
                {zap && (
                  <a className="botao sec" style={{ marginTop: "auto", width: "100%", textDecoration: "none" }} href={zap} target="_blank" rel="noreferrer">
                    Falar no WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {depoimentos.length > 0 && (
        <section className="vendas-largura vendas-secao">
          <h2 data-revelar>O que dizem</h2>
          <div className="vendas-grade-3">
            {depoimentos.map((d, i) => (
              <figure key={d.id} className="cartao vendas-depoimento vendas-cartao" style={{ margin: 0, ...atraso(i % 3) }} data-revelar>
                <span className="vendas-estrelas" aria-label={`${d.nota} de 5 estrelas`}>{"★".repeat(d.nota)}</span>
                <p>&ldquo;{d.texto}&rdquo;</p>
                <figcaption className="ajuda" style={{ marginTop: "auto" }}>
                  <b style={{ color: "var(--texto)" }}>{d.nome}</b>
                  {d.cargo && <> · {d.cargo}</>}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <section className="vendas-largura vendas-secao">
        <h2 data-revelar>Para quem é</h2>
        <div className="vendas-grade-3">
          {PUBLICOS.map((x, i) => (
            <div key={x.titulo} className="cartao vendas-cartao" data-revelar style={atraso(i)}>
              <span className="vendas-icone"><Icone nome={x.icone} tamanho={18} /></span>
              <h3 style={{ margin: "10px 0 6px" }}>{x.titulo}</h3>
              <p className="ajuda" style={{ margin: 0 }}>{x.texto}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="perguntas" className="vendas-largura vendas-secao" style={{ maxWidth: 820 }}>
        <h2 data-revelar>Perguntas frequentes</h2>
        <div className="lista" style={{ gap: 8 }}>
          {perguntas.map((q, i) => (
            <div key={q.p} className={`cartao vendas-faq ${aberta === i ? "aberta" : ""}`} style={{ padding: 0, ...atraso(Math.min(i, 4)) }} data-revelar>
              <button className="vendas-pergunta" onClick={() => setAberta(aberta === i ? null : i)} aria-expanded={aberta === i}>
                <b>{q.p}</b>
                <span>+</span>
              </button>
              <div className="vendas-resposta">
                <p className="ajuda">{q.r}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Fechamento: o antigo topo, com o fundo de bambus nas laterais */}
      <section className="vendas-heroi-bloco vendas-fechamento">
        <div className="vendas-heroi-fundo" data-paralaxe="-0.25" aria-hidden="true" />
        <div className="vendas-largura vendas-heroi">
          <span className="etiqueta" data-revelar>✨ Leva 5 minutos para começar</span>
          <h2 className="vendas-fechamento-titulo" data-revelar style={atraso(1)}>
            Comece hoje, <span className="vendas-gradiente">de graça.</span>
          </h2>
          <p data-revelar style={atraso(2)}>
            Crie a conta, monte o perfil da primeira marca e peça o planejamento do mês. O gerente faz o trabalho pesado e você só aprova.
          </p>
          <div className="linha" style={{ gap: 10, justifyContent: "center", flexWrap: "wrap", ...atraso(3) }} data-revelar>
            <button className="botao vendas-botao-grande" onClick={() => setLogin("criar")}>
              Criar minha conta grátis
            </button>
            {zap && (
              <a className="botao sec vendas-botao-vidro" href={zap} target="_blank" rel="noreferrer">
                Falar no WhatsApp
              </a>
            )}
          </div>
          <p className="ajuda" data-revelar style={{ marginTop: 10, ...atraso(4) }}>Créditos de teste grátis · sem cartão · cancele quando quiser</p>
        </div>
      </section>

      <footer className="vendas-rodape">
        <div className="vendas-largura linha" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <span className="linha" style={{ gap: 8 }}>
            <Logo tamanho={22} /> Galhos · Estúdio de conteúdo com IA
          </span>
          <span className="linha" style={{ gap: 16 }}>
            <a href="/termos">Termos de uso</a>
            <a href="/privacidade">Privacidade</a>
            <a href="/exclusao-de-dados">Exclusão de dados</a>
            {zap && <a href={zap} target="_blank" rel="noreferrer">WhatsApp</a>}
          </span>
        </div>
      </footer>
    </div>
  );
}
