// =====================================================
// NAVALHE — Cliente de API
// src/lib/api.js
//
// Geração: Gemini direto do navegador (src/lib/gemini.js).
// Favoritos: Supabase. A linha vai na tabela "favoritos" e a
// imagem no bucket privado "favoritos", na pasta <id do usuário>/.
// As regras RLS (supabase/setup.sql) só deixam cada pessoa
// ler e apagar os próprios favoritos.
// =====================================================

import { supabase } from "./supabase";
import { ApiError } from "./gemini";

export { ApiError } from "./gemini";
export { gerarCorte } from "./ia";

const BUCKET = "favoritos";
const MAX_FAVORITOS = 50;

function exigirSupabase() {
  if (!supabase) throw new ApiError("Login não configurado neste site.", 503);
  return supabase;
}

function falha(error, contexto) {
  console.error(`[Favoritos] ${contexto}:`, error);
  return new ApiError(`Não foi possível ${contexto}.`, error?.status ?? 500);
}

async function dataUrlParaBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

function blobParaDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

function extensaoDe(mime) {
  return { "image/png": "png", "image/webp": "webp" }[mime] ?? "jpg";
}

// ─── FAVORITOS ────────────────────────────────────────────────

/**
 * Busca todos os favoritos do usuário logado.
 * @param {string} usuarioId
 * @returns {Promise<{ favoritos: Array }>}
 */
export async function buscarFavoritos(usuarioId) {
  const sb = exigirSupabase();
  const { data, error } = await sb
    .from("favoritos")
    .select("*")
    .eq("user_id", usuarioId)
    .order("saved_at", { ascending: false })
    .limit(MAX_FAVORITOS);
  if (error) throw falha(error, "carregar os favoritos");

  const favoritos = await Promise.all(
    data.map(async (linha) => {
      const { data: blob, error: erroImg } = await sb.storage.from(BUCKET).download(linha.imagem_path);
      if (erroImg) {
        console.warn("[Favoritos] imagem indisponível:", linha.imagem_path, erroImg);
        return null;
      }
      return {
        id: linha.id,
        imagemBase64: await blobParaDataUrl(blob),
        corteNome: linha.corte_nome,
        origemId: linha.origem_id,
        corteObj: linha.corte_obj,
        rosto: linha.rosto,
        estilo: linha.estilo,
        servico: linha.servico,
        savedAt: linha.saved_at,
      };
    })
  );
  return { favoritos: favoritos.filter(Boolean) };
}

/**
 * Salva um item nos favoritos.
 * @param {string} usuarioId
 * @param {{ id, imagemBase64, corteNome, origemId, corteObj, rosto, estilo, servico }} item
 * @returns {Promise<{ ok: boolean, duplicata?: boolean }>}
 */
export async function salvarFavorito(usuarioId, item) {
  const sb = exigirSupabase();
  if (!item?.id || !item?.imagemBase64) throw new ApiError("id e imagemBase64 são obrigatórios", 400);

  const blob = await dataUrlParaBlob(item.imagemBase64);
  const caminho = `${usuarioId}/${item.id}.${extensaoDe(blob.type)}`;

  const { error: erroUpload } = await sb.storage
    .from(BUCKET)
    .upload(caminho, blob, { contentType: blob.type, upsert: true });
  if (erroUpload) throw falha(erroUpload, "salvar a imagem do favorito");

  const { error } = await sb.from("favoritos").insert({
    id: item.id,
    user_id: usuarioId,
    imagem_path: caminho,
    corte_nome: item.corteNome ?? "",
    origem_id: item.origemId ?? null,
    corte_obj: item.corteObj ?? null,
    rosto: item.rosto ?? null,
    estilo: item.estilo ?? null,
    servico: item.servico ?? null,
  });
  // 23505 = chave duplicada: o favorito já existia
  if (error?.code === "23505") return { ok: true, duplicata: true };
  if (error) throw falha(error, "salvar o favorito");
  return { ok: true };
}

/**
 * Remove um item dos favoritos (linha e imagem).
 * @param {string} usuarioId
 * @param {string} itemId
 * @returns {Promise<{ ok: boolean }>}
 */
export async function removerFavorito(usuarioId, itemId) {
  const sb = exigirSupabase();
  const { data, error } = await sb
    .from("favoritos")
    .delete()
    .eq("user_id", usuarioId)
    .eq("id", itemId)
    .select("imagem_path");
  if (error) throw falha(error, "remover o favorito");

  const caminhos = (data ?? []).map(l => l.imagem_path).filter(Boolean);
  if (caminhos.length) {
    const { error: erroImg } = await sb.storage.from(BUCKET).remove(caminhos);
    if (erroImg) console.warn("[Favoritos] imagem não removida:", erroImg);
  }
  return { ok: true };
}
