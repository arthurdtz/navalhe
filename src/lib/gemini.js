// =====================================================
// NAVALHE — Chamada ao Gemini pelo navegador
// src/lib/gemini.js
//
// Cada visitante usa a própria chave do Gemini. Ela fica só
// nesta aba (sessionStorage) e vai direto para o Google:
// nenhum servidor nosso recebe a chave nem a foto.
// O prompt e o tratamento de erros vieram do antigo server.js.
// =====================================================

export const GEMINI_MODEL = "gemini-2.5-flash-image";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
const CHAVE_STORAGE = "navalhe-gemini-key";
const TIMEOUT_GERACAO = 120_000;

// Temperature dinâmica:
// - geração inicial → 0.25 (máxima fidelidade facial)
// - variação de corte → 0.55 (mais criatividade, mesmo rosto)
const TEMP_INICIAL = 0.25;
const TEMP_VARIACAO = 0.55;

// ─── CHAVE DO VISITANTE ──────────────────────────────────────
export function lerChaveGemini() {
  try { return sessionStorage.getItem(CHAVE_STORAGE) ?? ""; } catch { return ""; }
}
export function salvarChaveGemini(chave) {
  sessionStorage.setItem(CHAVE_STORAGE, chave.trim());
}
export function apagarChaveGemini() {
  try { sessionStorage.removeItem(CHAVE_STORAGE); } catch { /* ignore */ }
}

// ─── ERRO ────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(mensagem, status = 500, resetEm = null, semCota = false) {
    super(mensagem);
    this.name = "ApiError";
    this.status = status;
    this.resetEm = resetEm; // segundos sugeridos para retry (429 transitório)
    this.semCota = semCota; // true = créditos/cota esgotados (não recuperável)
  }
}

// ─── HELPERS DE IMAGEM ───────────────────────────────────────
export function normalizarBase64(valor) {
  if (typeof valor !== "string") return null;
  const match = valor.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) return { mimeType: match[1], data: match[2].trim() };
  return { mimeType: "image/jpeg", data: valor.trim() };
}

function extrairImagem(data) {
  const partes = data?.candidates?.[0]?.content?.parts ?? [];
  for (const parte of partes) {
    const inline = parte.inline_data ?? parte.inlineData;
    const mimeType = inline?.mime_type ?? inline?.mimeType;
    const imageData = inline?.data;
    if (mimeType?.startsWith("image/") && imageData) return { mimeType, imageData };
  }
  return null;
}

// ─── PROMPT ──────────────────────────────────────────────────
export function montarPrompt(corte, servico, rosto, estilo, variationContext = null) {
  const restricaoServico =
    servico === "barba"
      ? "ALTERAR: somente a barba e o bigode. NÃO ALTERAR: cabelo, sobrancelhas, cílios."
      : servico === "cabelo"
        ? "ALTERAR: somente o cabelo. NÃO ALTERAR: barba, bigode, sobrancelhas, cílios."
        : "ALTERAR: cabelo E barba/bigode conforme o estilo solicitado.";

  const blocoVariacao = variationContext
    ? `
== VARIATION INSTRUCTIONS ==
This is a variation request based on a style the user liked.
Parent style: "${variationContext.nomeOrigem}"
What to vary: ${variationContext.variationHint ?? "vary length, texture, and finishing details"}
Keep the core identity of the style recognizable, but make this variation meaningfully different from the parent.
Do NOT simply copy the parent — explore the adjacent creative space.`
    : "";

  return `You are a professional barbershop visualization AI. Your task is strictly hair and beard editing — NOT face editing.

== HAIRSTYLE TO APPLY ==
Style name: "${corte.nome}"
Technical description: ${corte.descricaoPrompt}
Face shape to optimize for: ${rosto}
Lifestyle vibe: ${estilo}
Service scope: ${restricaoServico}
${blocoVariacao}

== FACE PRESERVATION — CRITICAL RULES (NEVER VIOLATE) ==
1. FACE IDENTITY: The person's face must be 100% identical — same bone structure, skin tone, skin texture, freckles, moles, scars, and unique features.
2. EYES: Iris color, shape, size, eye spacing — all unchanged. No whitening or enhancement.
3. NOSE: Shape, width, tip — unchanged.
4. LIPS & MOUTH: Shape, size, lip color — unchanged.
5. EARS: Visible ear shape — unchanged.
6. EYEBROWS: Color and thickness — unchanged (unless service includes beard area).
7. SKIN: Tone, texture, pores — unchanged. No smoothing, no whitening, no beautification.
8. AGE: Do not make the person look younger or older.
9. EXPRESSION & POSE: Head angle, facial expression, gaze direction — unchanged.
10. BACKGROUND & LIGHTING: Background, shadows, color temperature, ambient light — all unchanged.
11. CLOTHING & NECK: Collar, shirt, jacket — unchanged.
12. IMAGE QUALITY: Same resolution and camera angle as input — no cropping or zooming.

== OUTPUT REQUIREMENT ==
Return ONLY the edited photo with the new hairstyle/beard applied. Photorealistic result. No text, no labels, no watermarks, no composite images — just the single edited portrait photo.`;
}

// ─── TRADUÇÃO DE ERROS DO GEMINI ─────────────────────────────
export function erroDoGemini(status, data) {
  const msg = data?.error?.message ?? "";
  const motivo = (data?.error?.details ?? []).map(d => d.reason).join(" ");

  const retryInfo = (data?.error?.details ?? []).find(d => (d["@type"] ?? "").includes("RetryInfo"));

  if (status === 400 && /API_KEY_INVALID|API key not valid/i.test(msg + motivo)) {
    return new ApiError("Chave do Gemini inválida. Confira a chave e entre de novo.", 401);
  }

  // Sem créditos/cobrança: não adianta tentar de novo.
  // O Google não usa sempre o 429 para isso (ex.: "prepayment credits are depleted"),
  // então a mensagem decide, qualquer que seja o status.
  // Limite por minuto (recuperável) vem com RetryInfo dizendo quanto esperar.
  const semCredito = /credit|billing|depleted|prepay/i.test(msg);
  const cotaEsgotada = status === 429 && /quota|exhausted/i.test(msg) && !retryInfo;
  const semCota = semCredito || cotaEsgotada;

  if (!semCota && status === 403) {
    return new ApiError("Esta chave não tem permissão para usar o Gemini.", 403);
  }
  if (semCota) {
    return new ApiError(
      "Sua chave está sem créditos ou sem cobrança ativa no Google AI Studio.",
      429, null, true
    );
  }
  if (status === 429) {
    const match = String(retryInfo?.retryDelay ?? "").match(/(\d+)/);
    return new ApiError(msg || "Limite da IA atingido.", 429, match ? Number(match[1]) : 30);
  }
  return new ApiError(msg || "Erro ao chamar o Gemini", status || 500);
}

// ─── GERAÇÃO ─────────────────────────────────────────────────
/**
 * Gera um corte aplicado na foto do usuário.
 * @returns {Promise<{ imagemBase64: string }>}
 */
export async function gerarCorte({
  fotoBase64,
  corte,
  rosto = "não informado",
  estilo = "não informado",
  servico = "cabelo",
  variationContext = null,
}) {
  const chave = lerChaveGemini();
  if (!chave) throw new ApiError("Informe sua chave do Gemini para gerar os cortes.", 401);

  const img = normalizarBase64(fotoBase64);
  if (!img?.data) throw new ApiError("Foto não enviada", 400);
  if (!corte?.nome || !corte?.descricaoPrompt) throw new ApiError("Corte inválido", 400);
  if (!/^image\/(jpeg|jpg|png|webp)$/i.test(img.mimeType))
    throw new ApiError("Formato inválido (use jpeg/png/webp)", 400);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_GERACAO);

  try {
    const resposta = await fetch(GEMINI_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
      body: JSON.stringify({
        contents: [{
          parts: [
            { inline_data: { mime_type: img.mimeType, data: img.data } },
            { text: montarPrompt(corte, servico, rosto, estilo, variationContext) },
          ],
        }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          temperature: variationContext ? TEMP_VARIACAO : TEMP_INICIAL,
        },
      }),
      signal: controller.signal,
    });

    const data = await resposta.json().catch(() => ({}));
    if (!resposta.ok || data.error) throw erroDoGemini(resposta.status, data);

    const imagem = extrairImagem(data);
    if (!imagem) {
      const motivo = data.candidates?.[0]?.finishReason ?? "desconhecido";
      throw new ApiError(`A IA não devolveu imagem (${motivo}). Tente outra foto.`, 502);
    }
    return { imagemBase64: `data:${imagem.mimeType};base64,${imagem.imageData}` };
  } catch (err) {
    if (err.name === "AbortError") throw new ApiError("Tempo esgotado. Tente novamente.", 408);
    if (err instanceof ApiError) throw err;
    throw new ApiError("Sem conexão com o Gemini. Verifique sua internet.", 0);
  } finally {
    clearTimeout(timer);
  }
}
