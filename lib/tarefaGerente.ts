"use client";

import { useSyncExternalStore } from "react";
import { rodarGerente } from "./gerente";
import type { Midia } from "./tipos";

/**
 * O trabalho do gerente vive aqui, fora da tela da Central: trocar de aba não para nada.
 * A tela só mostra o andamento. Mensagens enviadas enquanto ele trabalha entram numa fila
 * e vão sozinhas quando o trabalho atual termina (nada é interrompido).
 */

type Store = Parameters<typeof rodarGerente>[0];
export type PedidoReferencia = { midias: Midia[]; motivo: string; responder: (ok: boolean) => void };
export type NaFila = { id: string; texto: string; anexos: string[] };
type Estado = { ocupado: boolean; etapa?: string; erro?: string; pedido: PedidoReferencia | null; fila: NaFila[] };

let estado: Estado = { ocupado: false, pedido: null, fila: [] };
const ouvintes = new Set<() => void>();
function mudar(parte: Partial<Estado>) {
  estado = { ...estado, ...parte };
  ouvintes.forEach((f) => f());
}

// Sempre a versão mais nova do store (créditos, perfil, guia), mesmo com a Central fechada.
let storeAtual: Store | null = null;
const storeVivo = new Proxy({} as Store, { get: (_, k) => (storeAtual as unknown as Record<string | symbol, unknown>)[k] });
export function registrarStoreDoGerente(store: Store) {
  storeAtual = store;
}

export function useTarefaGerente() {
  return useSyncExternalStore(
    (cb) => {
      ouvintes.add(cb);
      return () => ouvintes.delete(cb);
    },
    () => estado,
    () => estado,
  );
}

/** Envia ao gerente; se ele estiver trabalhando, a mensagem entra na fila. */
export function pedirAoGerente(store: Store, texto: string, anexos: string[]) {
  registrarStoreDoGerente(store);
  if (estado.ocupado) {
    mudar({ fila: [...estado.fila, { id: `f${Date.now()}${Math.random().toString(36).slice(2, 5)}`, texto, anexos }] });
    return;
  }
  void rodar(texto, anexos);
}

export function tirarDaFila(id: string) {
  mudar({ fila: estado.fila.filter((f) => f.id !== id) });
}

async function rodar(texto: string, anexos: string[]) {
  const store = storeVivo;
  mudar({ ocupado: true, erro: undefined, etapa: undefined });
  store.definirOcupado(true);
  let erro: string | undefined;
  try {
    const fim = await rodarGerente(
      store,
      texto || "(enviei estes arquivos)",
      anexos,
      {
        confirmar: async (msg) => window.confirm(msg),
        aprovarReferencias: (midias, motivo) =>
          new Promise<boolean>((resolve) =>
            mudar({
              pedido: {
                midias,
                motivo,
                responder: (ok) => {
                  mudar({ pedido: null });
                  resolve(ok);
                },
              },
            }),
          ),
      },
      (etapa) => mudar({ etapa }),
    );
    if (fim === "refusal") erro = "O Claude recusou este pedido. Tente reformular.";
    if (fim === "max_tokens") erro = "A resposta ficou longa demais e foi cortada. Peça para ele continuar.";
    if (fim === "limite") erro = "O gerente fez muitas etapas seguidas e parou por segurança. Peça para continuar.";
  } catch (e) {
    erro = e instanceof Error ? e.message : String(e);
  } finally {
    store.definirOcupado(false);
    mudar({ ocupado: false, etapa: undefined, erro });
  }
  // Próxima da fila (se deu erro, a fila espera o usuário decidir).
  const [proxima, ...resto] = estado.fila;
  if (proxima && !erro) {
    mudar({ fila: resto });
    void rodar(proxima.texto, proxima.anexos);
  }
}
