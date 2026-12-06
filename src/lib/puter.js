// =====================================================
// NAVALHE — Geração pelo Puter.js (opção grátis)
// src/lib/puter.js
//
// O Puter usa o modelo "quem usa paga": cada visitante entra
// com a própria conta Puter e gasta a cota mensal grátis dela.
// Não há chave de API.
//
// Segurança: o script do Puter é de terceiros e só é carregado
// quando o visitante escolhe esta opção. Quem usa a chave do
// Gemini nunca carrega este script na mesma aba.
// =====================================================

import { ApiError, montarPrompt, normalizarBase64 } from "./gemini";

const PUTER_SCRIPT = "https://js.puter.com/v2/";
// Modelo do exemplo de imagem→imagem da documentação do Puter (Nano Banana).
export const PUTER_MODELO = "google/gemini-nano-banana-2.1";
const TIMEOUT_GERACAO = 120_000;

let carregando = null;

/** Carrega o Puter.js uma única vez. */
export function carregarPuter() {
  if (window.puter) return Promise.resolve(window.puter);
  if (carregando) return carregando;
  carregando = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = PUTER_SCRIPT;
    s.async = true;
    s.onload = () => (window.puter ? resolve(window.puter) : reject(new Error("Puter não inicializou")));
    s.onerror = () => {
      carregando = null;
      reject(new Error("Não foi possível carregar o Puter"));
    };
    document.head.appendChild(s);
  });
  return carregando;
}

export function puterCarregado() {
  return Boolean(window.puter);
}

/** Abre o login do Puter. Precisa ser chamado direto num clique (popup). */
export async function entrarNoPuter() {
  const puter = window.puter;
  if (!puter) throw new Error("Puter não carregado");
  if (puter.auth.isSignedIn()) return;
  await puter.auth.signIn();
}

export async function sairDoPuter() {
  try { await window.puter?.auth?.signOut(); } catch { /* ignore */ }
}

// O Puter devolve um elemento <img>; o app trabalha com data URL.
async function imagemParaDataUrl(img) {
  const src = img?.src;
  if (!src) throw new ApiError("O Puter não devolveu imagem.", 502);
  if (src.startsWith("data:")) return src;
  const res = await fetch(src);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

// Erros do Puter: 402 insufficient_funds (cota acabou), 429 too_many_requests.
export function erroDoPuter(err) {
  const codigo = String(err?.error?.code ?? err?.code ?? err?.status ?? "");
  const msg = String(err?.error?.message ?? err?.message ?? err ?? "");
  const texto = `${codigo} ${msg}`;

  if (/insufficient_funds|\b402\b|insufficient funds|credit|allowance/i.test(texto)) {
    return new ApiError(
      "Sua cota grátis do Puter acabou este mês. Use sua chave do Gemini ou espere o próximo mês.",
      402, null, true
    );
  }
  if (/too_many_requests|\b429\b|rate.?limit/i.test(texto)) {
    return new ApiError("Muitas gerações seguidas no Puter. Aguarde alguns segundos.", 429, 10);
  }
  if (/sign.?in|not.?signed|unauthori[sz]ed|\b401\b|cancel/i.test(texto)) {
    return new ApiError("Entre na sua conta Puter para gerar os cortes.", 401);
  }
  return new ApiError(msg || "Erro ao gerar com o Puter", 500);
}

/**
 * Gera um corte pela conta Puter do visitante.
 * @returns {Promise<{ imagemBase64: string }>}
 */
export async function gerarComPuter({
  fotoBase64,
  corte,
  rosto = "não informado",
  estilo = "não informado",
  servico = "cabelo",
  variationContext = null,
}) {
  const img = normalizarBase64(fotoBase64);
  if (!img?.data) throw new ApiError("Foto não enviada", 400);
  if (!corte?.nome || !corte?.descricaoPrompt) throw new ApiError("Corte inválido", 400);

  const puter = await carregarPuter().catch(() => {
    throw new ApiError("Não foi possível carregar o Puter. Verifique sua internet.", 0);
  });

  const prompt = montarPrompt(corte, servico, rosto, estilo, variationContext);
  let timer;
  const tempoEsgotado = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new ApiError("Tempo esgotado. Tente novamente.", 408)), TIMEOUT_GERACAO);
  });

  try {
    const imagem = await Promise.race([
      puter.ai.txt2img(prompt, {
        model: PUTER_MODELO,
        input_image: img.data,              // base64 puro, sem "data:"
        input_image_mime_type: img.mimeType,
      }),
      tempoEsgotado,
    ]);
    return { imagemBase64: await imagemParaDataUrl(imagem) };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw erroDoPuter(err);
  } finally {
    clearTimeout(timer);
  }
}
