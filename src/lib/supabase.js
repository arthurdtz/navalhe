// =====================================================
// NAVALHE — Cliente Supabase
// src/lib/supabase.js
//
// Login com Google e favoritos (tabela + Storage).
// A URL e a chave "anon" são públicas por design: quem
// protege os dados são as regras RLS em supabase/setup.sql.
// =====================================================

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = supabaseConfigurado
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/** Converte o usuário do Supabase no formato que o app já usa. */
export function paraUsuario(user) {
  if (!user) return null;
  const meta = user.user_metadata ?? {};
  return {
    id: user.id,
    nome: meta.full_name ?? meta.name ?? user.email ?? "Cliente",
    email: user.email ?? null,
    avatarUrl: meta.avatar_url ?? meta.picture ?? null,
  };
}

export async function entrarComGoogle() {
  if (!supabase) throw new Error("Supabase não configurado.");
  // Volta para a mesma página (funciona em localhost e no GitHub Pages).
  const redirectTo = window.location.origin + import.meta.env.BASE_URL;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  if (error) throw error;
}

export async function sair() {
  if (!supabase) return;
  await supabase.auth.signOut();
}
