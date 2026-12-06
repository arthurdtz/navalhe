// =====================================================
// NAVALHE — Escolhe a IA conforme o provedor da aba
// src/lib/ia.js
// =====================================================

import { gerarCorte as gerarComGemini } from "./gemini";
import { gerarComPuter } from "./puter";
import { lerProvedor, PROVEDORES } from "./provedor";

/** Mesma assinatura para os dois provedores. */
export function gerarCorte(params) {
  return lerProvedor() === PROVEDORES.PUTER ? gerarComPuter(params) : gerarComGemini(params);
}
