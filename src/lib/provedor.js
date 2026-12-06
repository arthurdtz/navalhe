// =====================================================
// NAVALHE — Qual IA o visitante escolheu nesta aba
// src/lib/provedor.js
//
// "gemini": a própria chave do Gemini do visitante.
// "puter":  Puter.js, onde o visitante usa a cota grátis da
//           conta Puter dele (modelo "quem usa paga").
// =====================================================

import { lerChaveGemini } from "./gemini";

export const PROVEDORES = { GEMINI: "gemini", PUTER: "puter" };
const CHAVE_STORAGE = "navalhe-provedor";

export function lerProvedor() {
  try { return sessionStorage.getItem(CHAVE_STORAGE) ?? ""; } catch { return ""; }
}

export function salvarProvedor(provedor) {
  sessionStorage.setItem(CHAVE_STORAGE, provedor);
}

export function apagarProvedor() {
  try { sessionStorage.removeItem(CHAVE_STORAGE); } catch { /* ignore */ }
}

/** true quando o visitante já pode gerar cortes nesta aba. */
export function provedorPronto() {
  const p = lerProvedor();
  if (p === PROVEDORES.PUTER) return true;
  if (p === PROVEDORES.GEMINI) return Boolean(lerChaveGemini());
  return false;
}
