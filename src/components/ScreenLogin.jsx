// src/components/ScreenLogin.jsx
import PropTypes from "prop-types";
import { useState, useRef, useEffect } from "react";
import { entrarComGoogle, sair, supabaseConfigurado } from "../lib/supabase";
import { lerChaveGemini, salvarChaveGemini, apagarChaveGemini } from "../lib/gemini";
import { carregarPuter, entrarNoPuter, sairDoPuter, puterCarregado } from "../lib/puter";
import { salvarProvedor, apagarProvedor, PROVEDORES } from "../lib/provedor";

// Passo 1: entrar com Google.
// Passo 2: escolher a IA: Puter (grátis, conta Puter) ou a própria chave do Gemini.
export default function ScreenLogin({ usuario, carregandoSessao, onContinuar }) {
  const [chave, setChave] = useState(lerChaveGemini);
  const [erro, setErro] = useState("");
  const [erroPuter, setErroPuter] = useState("");
  // "inicial" → "carregando" (baixando o script) → "pronto" (falta o login no Puter)
  const [puterEtapa, setPuterEtapa] = useState("inicial");
  const [focused, setFocused] = useState(false);
  const [entrando, setEntrando] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { if (usuario) inputRef.current?.focus(); }, [usuario]);

  async function handleGoogle() {
    setErro("");
    setEntrando(true);
    try {
      await entrarComGoogle(); // redireciona para o Google
    } catch (e) {
      console.error(e);
      setErro("Não foi possível abrir o login do Google.");
      setEntrando(false);
    }
  }

  function handleSubmit(e) {
    e?.preventDefault();
    // Limpa o que costuma vir junto ao copiar: espaços, aspas e "GEMINI_API_KEY=".
    // O formato exato não é checado aqui: quem diz se a chave vale é o Google
    // (gemini.js traduz a resposta "chave inválida").
    const c = chave.trim().replace(/^[A-Z_]+\s*=\s*/, "").replace(/^["']|["']$/g, "").trim();
    if (!c) { setErro("Cole sua chave do Gemini para continuar."); return; }
    if (/\s/.test(c) || c.length < 20) { setErro("Essa chave parece incompleta. Copie de novo no AI Studio."); return; }
    setErro("");
    salvarChaveGemini(c);
    salvarProvedor(PROVEDORES.GEMINI);
    // Se o script do Puter já foi carregado nesta aba, recarrega a página para
    // tirá-lo antes de usar a chave (script de terceiros conseguiria lê-la).
    if (puterCarregado()) { window.location.reload(); return; }
    onContinuar();
  }

  // Clique 1: carrega o Puter. Se já houver login no Puter, segue direto.
  // O login fica num segundo clique porque o navegador só abre a janela
  // do Puter quando ela vem direto de um clique.
  async function handlePuter() {
    setErroPuter("");
    apagarChaveGemini(); // a chave não fica na aba junto com o script do Puter
    setChave("");
    setPuterEtapa("carregando");
    try {
      const puter = await carregarPuter();
      if (puter.auth.isSignedIn()) {
        salvarProvedor(PROVEDORES.PUTER);
        onContinuar();
        return;
      }
      setPuterEtapa("pronto");
    } catch (e) {
      console.error(e);
      setErroPuter("Não foi possível carregar o Puter. Verifique sua internet.");
      setPuterEtapa("inicial");
    }
  }

  // Clique 2: abre a janela de login do Puter.
  async function handleEntrarPuter() {
    setErroPuter("");
    try {
      await entrarNoPuter();
      salvarProvedor(PROVEDORES.PUTER);
      onContinuar();
    } catch (e) {
      console.error(e);
      setErroPuter("O login no Puter não foi concluído. Se a janela não abriu, libere pop-ups para este site.");
    }
  }

  async function handleSair() {
    const tinhaPuter = puterCarregado();
    apagarChaveGemini();
    apagarProvedor();
    setChave("");
    if (tinhaPuter) await sairDoPuter();
    await sair();
    if (tinhaPuter) window.location.reload(); // descarrega o script do Puter
  }

  return (
    <div style={s.root}>
      <style>{css}</style>

      {/* Fundo atmosférico em camadas */}
      <div style={s.bg}>
        <div style={s.bgMesh} />
        <div style={s.bgOrb1} />
        <div style={s.bgOrb2} />
        <div style={s.bgOrb3} />
        <div style={s.bgNoise} />
      </div>

      {/* Grade ornamental de fundo */}
      <svg style={s.bgGrid} viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id="lg-grid" x="0" y="0" width="60" height="60" patternUnits="userSpaceOnUse">
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="rgba(201,168,76,0.04)" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#lg-grid)" />
      </svg>

      {/* Ornamentos de canto */}
      <svg style={s.ornTL} viewBox="0 0 120 120" fill="none">
        <path d="M10 10 L10 60" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <path d="M10 10 L60 10" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <circle cx="10" cy="10" r="3" fill="rgba(201,168,76,0.4)" />
      </svg>
      <svg style={s.ornTR} viewBox="0 0 120 120" fill="none">
        <path d="M110 10 L110 60" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <path d="M110 10 L60 10" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <circle cx="110" cy="10" r="3" fill="rgba(201,168,76,0.4)" />
      </svg>
      <svg style={s.ornBL} viewBox="0 0 120 120" fill="none">
        <path d="M10 110 L10 60" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <path d="M10 110 L60 110" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <circle cx="10" cy="110" r="3" fill="rgba(201,168,76,0.4)" />
      </svg>
      <svg style={s.ornBR} viewBox="0 0 120 120" fill="none">
        <path d="M110 110 L110 60" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <path d="M110 110 L60 110" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        <circle cx="110" cy="110" r="3" fill="rgba(201,168,76,0.4)" />
      </svg>

      {/* Linha horizontal decorativa */}
      <div style={s.lineTop} />
      <div style={s.lineBot} />

      {/* Card central */}
      <div style={s.card} className="sl-card">
        {/* Glow interno do card */}
        <div style={s.cardGlow} />

        {/* Logo */}
        <div style={s.logoWrap}>
          <svg style={s.logoSvg} viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="30" stroke="#C9A84C" strokeWidth="1.2" strokeDasharray="4 3" />
            <path d="M20 20 L32 38 L44 20" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <circle cx="20" cy="20" r="4" stroke="#C9A84C" strokeWidth="1.5" fill="none" />
            <circle cx="44" cy="20" r="4" stroke="#C9A84C" strokeWidth="1.5" fill="none" />
            <line x1="32" y1="38" x2="32" y2="48" stroke="#C9A84C" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        <p style={s.tagline}>VISAGISMO COM IA</p>
        <h1 style={s.titulo}>NAVALHE</h1>
        <div style={s.divider} />
        <p style={s.subtitulo}>Visualize seu próximo corte antes de entrar na cadeira.</p>

        {/* Form */}
        {!supabaseConfigurado ? (
          <p style={s.aviso}>
            Login não configurado. Defina VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
            (veja docs/DEPLOY.md).
          </p>
        ) : carregandoSessao ? (
          <p style={s.aviso}>Verificando sua sessão…</p>
        ) : !usuario ? (
          <div style={s.form}>
            <button
              onClick={handleGoogle}
              disabled={entrando}
              className="sl-btn"
              style={{ ...s.btn, opacity: entrando ? 0.5 : 1 }}
            >
              <IconGoogle />
              <span>{entrando ? "ABRINDO O GOOGLE…" : "ENTRAR COM GOOGLE"}</span>
            </button>
            {erro && <p style={s.erro}>{erro}</p>}
          </div>
        ) : (
          <div style={s.form}>
            <p style={s.saudacao}>
              Olá, {usuario.nome.split(" ")[0]}.{" "}
              <button type="button" onClick={handleSair} style={s.linkBtn}>Sair</button>
            </p>

            {/* Opção 1: grátis pelo Puter (cota da conta Puter do visitante) */}
            <div style={s.inputWrap}>
              <span style={s.label}>TESTAR GRÁTIS</span>
              {puterEtapa === "pronto" ? (
                <button type="button" onClick={handleEntrarPuter} className="sl-btn" style={s.btnSecundario}>
                  <span>ENTRAR NA CONTA PUTER</span>
                  <ArrowRight />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePuter}
                  disabled={puterEtapa === "carregando"}
                  className="sl-btn"
                  style={{ ...s.btnSecundario, opacity: puterEtapa === "carregando" ? 0.5 : 1 }}
                >
                  <span>{puterEtapa === "carregando" ? "CARREGANDO O PUTER…" : "USAR O PUTER (GRÁTIS)"}</span>
                  <ArrowRight />
                </button>
              )}
              <p style={s.ajuda}>
                {puterEtapa === "pronto"
                  ? "Vai abrir uma janela do Puter. Crie uma conta grátis ou entre na sua."
                  : "Sem chave: você entra com uma conta Puter grátis e usa a cota mensal dela. A foto passa pelo Puter até a IA do Google."}
              </p>
              {erroPuter && <p style={s.erro}>{erroPuter}</p>}
            </div>

            <div style={s.ou}><span style={s.ouLinha} /><span>ou</span><span style={s.ouLinha} /></div>

            {/* Opção 2: a própria chave do Gemini */}
          <form style={s.form} onSubmit={handleSubmit}>
            <div style={s.inputWrap}>
              <label style={s.label} htmlFor="chave-input">SUA CHAVE DO GEMINI</label>
              <input
                id="chave-input"
                ref={inputRef}
                type="password"
                value={chave}
                onChange={e => { setChave(e.target.value); setErro(""); }}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder="Cole aqui a chave do Google AI Studio"
                style={{
                  ...s.input,
                  borderColor: focused ? "#C9A84C" : erro ? "#E57373" : "rgba(201,168,76,0.15)",
                  boxShadow: focused
                    ? "0 0 0 4px rgba(201,168,76,0.12), 0 0 24px rgba(201,168,76,0.18)"
                    : "0 0 0 0 rgba(201,168,76,0)",
                }}
                autoComplete="off"
                spellCheck={false}
              />
              <p style={s.ajuda}>
                Fica só nesta aba e vai direto para o Google; nenhum servidor nosso recebe.
                Crie uma em{" "}
                <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={s.link}>
                  aistudio.google.com
                </a>
                . A geração de imagem pode exigir cobrança ativa na sua conta Google.
              </p>
            </div>

            {erro && <p style={s.erro}>{erro}</p>}

            <button
              type="submit"
              disabled={!chave.trim()}
              className="sl-btn"
              style={{
                ...s.btn,
                opacity: chave.trim() ? 1 : 0.35,
                cursor: chave.trim() ? "pointer" : "not-allowed",
              }}
            >
              <span>CONTINUAR COM MINHA CHAVE</span>
              <ArrowRight />
            </button>
          </form>
          </div>
        )}

        <div style={s.rodapeWrap}>
          <div style={s.rodapeLine} />
          <p style={s.rodape}>
            Sua foto vai para a IA do Google; só os favoritos ficam salvos na sua conta.{" "}
            <a href={`${import.meta.env.BASE_URL}privacidade.html`} style={s.link}>Privacidade</a>
          </p>
          <div style={s.rodapeLine} />
        </div>
      </div>

      {/* Destaques decorativos (fundo) */}
      <div style={s.statsRow}>
        {["Login com Google", "IA em tempo real", "Favoritos só seus"].map((t, i) => (
          <div key={i} style={s.statItem}>
            <span style={s.statDot}>◆</span>
            <span style={s.statText}>{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

ScreenLogin.propTypes = {
  usuario: PropTypes.shape({
    id: PropTypes.string.isRequired,
    nome: PropTypes.string.isRequired,
  }),
  carregandoSessao: PropTypes.bool,
  onContinuar: PropTypes.func.isRequired,
};

function IconGoogle() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#08080A" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function ArrowRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M12 5l7 7-7 7" />
    </svg>
  );
}

const css = `
  .sl-card {
    animation: sl-enter 0.7s cubic-bezier(0.16,1,0.3,1) both;
  }
  @keyframes sl-enter {
    from { opacity: 0; transform: translateY(24px) scale(0.97); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  .sl-btn:not(:disabled):hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 32px rgba(201,168,76,0.35) !important;
  }
  .sl-btn:not(:disabled):active {
    transform: translateY(0px);
  }
  .sl-btn {
    transition: opacity 0.2s, transform 0.15s, box-shadow 0.2s;
    position: relative;
    overflow: hidden;
  }
  .sl-btn::after {
    content: '';
    position: absolute;
    top: 0; left: -100%;
    width: 60%; height: 100%;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent);
    transform: skewX(-20deg);
    transition: none;
  }
  .sl-btn:not(:disabled):hover::after {
    animation: sl-shine 0.5s ease forwards;
  }
  @keyframes sl-shine {
    to { left: 150%; }
  }
`;

const s = {
  root: {
    minHeight: "100dvh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "32px 20px",
    background: "#08080A",
    position: "relative",
    overflow: "hidden",
  },
  // Fundo
  bg: { position: "absolute", inset: 0, pointerEvents: "none" },
  bgMesh: {
    position: "absolute", inset: 0,
    background: "radial-gradient(ellipse 80% 60% at 50% 0%, rgba(201,168,76,0.07) 0%, transparent 60%), radial-gradient(ellipse 60% 50% at 50% 100%, rgba(120,90,30,0.05) 0%, transparent 60%)",
  },
  bgOrb1: {
    position: "absolute", top: "-200px", right: "-150px",
    width: "600px", height: "600px", borderRadius: "50%",
    background: "radial-gradient(circle, rgba(201,168,76,0.06) 0%, transparent 65%)",
  },
  bgOrb2: {
    position: "absolute", bottom: "-150px", left: "-100px",
    width: "500px", height: "500px", borderRadius: "50%",
    background: "radial-gradient(circle, rgba(201,168,76,0.04) 0%, transparent 65%)",
  },
  bgOrb3: {
    position: "absolute", top: "50%", left: "50%",
    transform: "translate(-50%,-50%)",
    width: "900px", height: "900px", borderRadius: "50%",
    background: "radial-gradient(circle, rgba(201,168,76,0.025) 0%, transparent 55%)",
  },
  bgNoise: {
    position: "absolute", inset: 0,
    backgroundImage: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.03'/%3E%3C/svg%3E\")",
    opacity: 0.4,
  },
  bgGrid: {
    position: "absolute", inset: 0, width: "100%", height: "100%",
    pointerEvents: "none",
  },
  // Ornamentos de canto
  ornTL: { position: "absolute", top: 16, left: 16, width: 80, height: 80, pointerEvents: "none" },
  ornTR: { position: "absolute", top: 16, right: 16, width: 80, height: 80, pointerEvents: "none" },
  ornBL: { position: "absolute", bottom: 16, left: 16, width: 80, height: 80, pointerEvents: "none" },
  ornBR: { position: "absolute", bottom: 16, right: 16, width: 80, height: 80, pointerEvents: "none" },
  // Linhas horizontais
  lineTop: {
    position: "absolute", top: "12%", left: "5%", right: "5%",
    height: "1px",
    background: "linear-gradient(90deg, transparent, rgba(201,168,76,0.08), transparent)",
    pointerEvents: "none",
  },
  lineBot: {
    position: "absolute", bottom: "12%", left: "5%", right: "5%",
    height: "1px",
    background: "linear-gradient(90deg, transparent, rgba(201,168,76,0.08), transparent)",
    pointerEvents: "none",
  },
  // Card
  card: {
    background: "rgba(14,14,16,0.85)",
    border: "1px solid rgba(201,168,76,0.14)",
    borderRadius: "20px",
    padding: "52px 48px",
    width: "100%",
    maxWidth: "480px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    boxShadow: "0 40px 120px rgba(0,0,0,0.7), inset 0 1px 0 rgba(201,168,76,0.08)",
    backdropFilter: "blur(24px)",
    position: "relative",
    zIndex: 1,
  },
  cardGlow: {
    position: "absolute", top: 0, left: "50%",
    transform: "translateX(-50%)",
    width: "60%", height: "2px",
    background: "linear-gradient(90deg, transparent, rgba(201,168,76,0.5), transparent)",
    borderRadius: "0 0 4px 4px",
  },
  // Logo
  logoWrap: { marginBottom: "20px" },
  logoSvg: { width: "68px", height: "68px" },
  tagline: {
    fontSize: "9px", letterSpacing: "7px",
    color: "#C9A84C", marginBottom: "6px",
    fontFamily: "'DM Sans', sans-serif", fontWeight: 500,
  },
  titulo: {
    fontFamily: "'Cormorant Garamond', serif",
    fontStyle: "italic", fontWeight: 400,
    fontSize: "clamp(40px, 8vw, 56px)",
    color: "#F0EDE8", letterSpacing: "8px",
    margin: "0 0 18px", lineHeight: 1,
  },
  divider: {
    width: "36px", height: "1px",
    background: "linear-gradient(90deg, transparent, #C9A84C, transparent)",
    marginBottom: "14px", opacity: 0.8,
  },
  subtitulo: {
    fontSize: "13px", color: "rgba(240,237,232,0.45)",
    textAlign: "center", lineHeight: 1.7,
    maxWidth: "290px", marginBottom: "36px",
    fontFamily: "'DM Sans', sans-serif",
  },
  // Form
  form: { width: "100%", display: "flex", flexDirection: "column", gap: "14px" },
  inputWrap: { display: "flex", flexDirection: "column", gap: "8px" },
  label: {
    fontSize: "9px", letterSpacing: "3.5px",
    color: "#C9A84C", fontFamily: "'DM Sans', sans-serif", fontWeight: 500,
  },
  input: {
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(201,168,76,0.15)",
    borderRadius: "12px",
    padding: "15px 18px",
    fontSize: "15px", color: "#F0EDE8",
    outline: "none",
    fontFamily: "'DM Sans', sans-serif",
    transition: "border-color 0.3s ease, box-shadow 0.4s cubic-bezier(0.16,1,0.3,1)",
    width: "100%",
  },
  aviso: {
    fontSize: "13px", color: "rgba(240,237,232,0.6)",
    textAlign: "center", lineHeight: 1.6,
    fontFamily: "'DM Sans', sans-serif",
  },
  saudacao: {
    fontSize: "14px", color: "#F0EDE8", textAlign: "center",
    fontFamily: "'DM Sans', sans-serif",
  },
  linkBtn: {
    background: "none", border: "none", padding: 0,
    color: "#C9A84C", textDecoration: "underline",
    fontSize: "13px", marginLeft: "6px",
  },
  btnSecundario: {
    display: "flex", alignItems: "center",
    justifyContent: "center", gap: "10px",
    background: "transparent", color: "#C9A84C",
    border: "1px solid rgba(201,168,76,0.5)", borderRadius: "12px",
    padding: "15px 24px",
    fontSize: "12px", fontFamily: "'DM Sans', sans-serif",
    letterSpacing: "3px", fontWeight: 700,
    width: "100%",
  },
  ou: {
    display: "flex", alignItems: "center", gap: "12px",
    fontSize: "11px", color: "rgba(240,237,232,0.35)",
    letterSpacing: "2px", fontFamily: "'DM Sans', sans-serif",
  },
  ouLinha: { flex: 1, height: "1px", background: "rgba(201,168,76,0.12)" },
  ajuda: {
    fontSize: "11px", color: "rgba(240,237,232,0.42)",
    lineHeight: 1.6, fontFamily: "'DM Sans', sans-serif",
  },
  link: { color: "#C9A84C" },
  erro: {
    fontSize: "12px", color: "#E57373",
    textAlign: "center", marginTop: "-4px",
    fontFamily: "'DM Sans', sans-serif",
  },
  btn: {
    display: "flex", alignItems: "center",
    justifyContent: "center", gap: "10px",
    background: "#C9A84C", color: "#08080A",
    border: "none", borderRadius: "12px",
    padding: "16px 24px",
    fontSize: "12px", fontFamily: "'DM Sans', sans-serif",
    letterSpacing: "3px", fontWeight: 700,
    width: "100%",
  },
  rodapeWrap: {
    display: "flex", alignItems: "center",
    gap: "12px", marginTop: "28px", width: "100%",
  },
  rodapeLine: { flex: 1, height: "1px", background: "rgba(201,168,76,0.1)" },
  rodape: {
    fontSize: "10px", color: "rgba(240,237,232,0.28)",
    letterSpacing: "0.5px", textAlign: "center", lineHeight: 1.5,
    maxWidth: "260px", fontFamily: "'DM Sans', sans-serif",
  },
  // Stats
  statsRow: {
    position: "absolute", bottom: "28px",
    left: "50%", transform: "translateX(-50%)",
    display: "flex", alignItems: "center", gap: "28px",
    zIndex: 1, pointerEvents: "none",
  },
  statItem: { display: "flex", alignItems: "center", gap: "7px" },
  statDot: { fontSize: "6px", color: "rgba(201,168,76,0.4)" },
  statText: {
    fontSize: "10px", color: "rgba(240,237,232,0.2)",
    letterSpacing: "1px", fontFamily: "'DM Sans', sans-serif",
    whiteSpace: "nowrap",
  },
};
