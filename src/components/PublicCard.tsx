"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { Card } from "@/lib/types";
import { cardTheme, resolveTheme } from "@/lib/types";
import { getCardBySlug } from "@/lib/db";
import CardRenderer from "./CardRenderer";
import { trackEvent } from "@/lib/tracking";
import { LogoMark } from "@/components/Logo";

type Dict = Record<string, unknown>;

// Le fond du QR est toujours blanc : les modules doivent rester sombres pour
// garantir le contraste. Sur un theme fonce, la couleur de texte (ink) est
// claire -> on bascule sur une couleur sombre de secours, sinon le QR disparait.
function isDarkEnough(hex: string): boolean {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255; // 0 = noir, 1 = blanc
  return lum < 0.55; // assez sombre pour rester lisible sur fond blanc
}

// Couleur des modules du QR : on privilegie la couleur choisie (qrColor), sinon
// la couleur de texte du theme, et on retombe sur une couleur sombre de secours
// si le choix est trop clair (sinon le QR devient invisible sur son fond blanc).
function qrModuleColor(preferred: string | undefined, ink: string): string {
  if (preferred && isDarkEnough(preferred)) return preferred;
  if (isDarkEnough(ink)) return ink;
  return "#111111";
}

export default function PublicCard({ slug }: { slug: string }) {
  const [card, setCard] = useState<Card | null | undefined>(undefined);
  const [qr, setQr] = useState<string>("");
  const [chatOpen, setChatOpen] = useState(false);
  const [msgs, setMsgs] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      const c = (await getCardBySlug(slug)) ?? null;
      setCard(c);
      if (c) trackEvent(c.id, "view");
    })();
  }, [slug]);

  useEffect(() => {
    if (!card) return;
    const ink = resolveTheme(card).ink;
    const preferredQr = (card.custom?.qrColor && /^#([0-9a-f]{3,8})$/i.test(card.custom.qrColor)) ? card.custom.qrColor : undefined;
    const qrDark = qrModuleColor(preferredQr, ink);
    // niveau H : tolère le logo au centre sans casser la lecture du QR
    QRCode.toDataURL(window.location.href, { width: 320, margin: 1, errorCorrectionLevel: "H", color: { dark: qrDark, light: "#ffffff" } })
      .then(setQr).catch(() => {});
  }, [card]);

  if (card === undefined) return <Center>Chargement…</Center>;
  if (card === null) return <Center>Carte introuvable. <br />Crée-la depuis le tableau de bord.</Center>;

  const t = cardTheme(card.themeIndex);
  // Logo affiché au centre du QR : avatar dédié, sinon photo de profil
  const avatarData = card.blocks.find((b) => b.type === "avatar")?.data as Dict | undefined;
  const profileData = card.blocks.find((b) => b.type === "profile")?.data as Dict | undefined;
  const qrLogo = (typeof card.custom?.qrLogo === "string" ? card.custom.qrLogo : "")
    || (avatarData && typeof avatarData.image === "string" ? avatarData.image : "")
    || (profileData && typeof profileData.photo === "string" ? profileData.photo : "");
  const chatbot = card.blocks.find((b) => b.type === "chatbot")?.data as Dict | undefined;
  const cs = (k: string) => (chatbot && typeof chatbot[k] === "string" ? (chatbot[k] as string) : "");
  const greeting = cs("greeting");
  const botName = cs("botName") || "Assistant IA";
  const botAvatar = cs("avatar");
  const botEmoji = cs("emoji") || "✨";

  function saveContact() {
    if (!card) return;
    const profile = card.blocks.find((b) => b.type === "profile")?.data as Dict | undefined;
    const contact = card.blocks.find((b) => b.type === "contact")?.data as Dict | undefined;
    const g = (o: Dict | undefined, k: string) => (o && typeof o[k] === "string" ? (o[k] as string) : "");
    const name = g(profile, "name") || card.title;
    const phone = g(profile, "phone") || g(contact, "phone");
    const email = g(profile, "email") || g(contact, "email");
    const addr = g(profile, "address") || g(contact, "address");
    const v = ["BEGIN:VCARD", "VERSION:3.0", `N:${name}`, `FN:${name}`,
      g(profile, "company") && `ORG:${g(profile, "company")}`,
      g(profile, "title") && `TITLE:${g(profile, "title")}`,
      phone && `TEL;TYPE=CELL:${phone}`,
      email && `EMAIL:${email}`,
      addr && `ADR;TYPE=WORK:;;${addr.replace(/,/g, ";")};;;;`,
      (g(profile, "website") || g(contact, "website")) && `URL:${g(profile, "website") || g(contact, "website")}`,
      "END:VCARD"].filter(Boolean).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([v], { type: "text/vcard" }));
    a.download = (name || "contact").replace(/\s+/g, "_") + ".vcf";
    a.click();
  }

  async function copyLink() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { document.execCommand("copy"); } catch {}
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function shareCard() {
    const url = window.location.href;
    const title = card?.title || "Carte de visite";
    const nav = navigator as Navigator & { share?: (d: { title?: string; text?: string; url?: string }) => Promise<void> };
    if (typeof nav.share === "function") {
      try {
        await nav.share({ title, text: title, url });
        if (card) trackEvent(card.id, "tap");
        return;
      } catch {
        // partage annule par l'utilisateur -> on ne fait rien
        return;
      }
    }
    copyLink();
  }

  function cardText(): string {
    if (!card) return "";
    const parts: string[] = [];
    for (const b of card.blocks) {
      const d = b.data as Dict;
      const walk = (v: unknown): void => {
        if (typeof v === "string" && v.trim() && !v.startsWith("http") && !v.startsWith("data:")) parts.push(v);
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === "object") Object.values(v).forEach(walk);
      };
      parts.push(`[${b.type}]`);
      walk(d);
    }
    return parts.join(" · ").slice(0, 4000);
  }

  async function sendChat() {
    const content = draft.trim();
    if (!content || typing) return;
    const next = [...msgs, { role: "user" as const, content }];
    setMsgs(next); setDraft(""); setTyping(true);
    try {
      const r = await fetch("/api/ai/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cardId: card?.id,
          siteUrl: chatbot && typeof chatbot.siteUrl === "string" ? chatbot.siteUrl : "",
          cardText: cardText(),
          knowledge: chatbot && typeof chatbot.knowledge === "string" ? chatbot.knowledge : "",
          messages: next,
        }),
      });
      const out = await r.json();
      setMsgs([...next, { role: "assistant", content: r.ok ? out.reply : (out.error || "Petit souci technique — réessayez ou contactez-nous directement !") }]);
    } catch {
      setMsgs([...next, { role: "assistant", content: "Je n'arrive pas à répondre pour le moment. Contactez-nous via les boutons de la carte !" }]);
    } finally { setTyping(false); }
  }

  return (
    <div style={{ minHeight: "100vh", background: t.dark ? "#07090C" : "#111013", padding: 0, display: "flex", justifyContent: "center" }}>
      <div style={{ width: "100%", maxWidth: 430, minHeight: "100vh", background: t.bg, position: "relative", overflow: "hidden" }}>
        <div onClickCapture={(e) => {
          const el = e.target as HTMLElement;
          if (el.closest?.("[data-kc-vcard]")) { e.preventDefault(); saveContact(); if (card) trackEvent(card.id, "tap"); return; }
          const a = el.closest?.("a[href]");
          if (a && card) trackEvent(card.id, "tap");
        }}>
          <CardRenderer card={card} actions={{ onSaveContact: saveContact, onChat: () => { setChatOpen(true); if (card) trackEvent(card.id, "chat"); } }} />
        </div>

        {/* QR + signature */}
        <div style={{ padding: "0 14px 26px", background: t.bg }}>
          {qr && !card.custom?.hideQr && (() => {
            const qs = typeof card.custom?.qrSize === "number" ? Math.min(260, Math.max(120, card.custom.qrSize)) : 172;
            const logo = Math.round(qs * 0.26);
            const qrAccent = (card.custom?.qrColor && /^#([0-9a-f]{3,8})$/i.test(card.custom.qrColor)) ? card.custom.qrColor : t.accent;
            const qstyle = card.custom?.qrStyle || "classic";
            const mt = typeof card.custom?.qrMt === "number" ? card.custom.qrMt : 0;
            const mb = typeof card.custom?.qrMb === "number" ? card.custom.qrMb : 0;
            const base: React.CSSProperties = { marginTop: mt, marginBottom: mb, marginLeft: "auto", marginRight: "auto" };
            const caption = "Scannez pour partager cette carte";
            const qrInner = (
              <div style={{ position: "relative", width: qs, height: qs, margin: "0 auto" }}>
                <img src={qr} alt="QR" width={qs} height={qs} style={{ width: qs, height: qs, borderRadius: 14, display: "block" }} />
                <span style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", width: logo, height: logo, borderRadius: logo * 0.28, background: "#fff", display: "grid", placeItems: "center", boxShadow: "0 2px 10px rgba(0,0,0,.28)", overflow: "hidden", padding: Math.round(logo * 0.13), boxSizing: "border-box" }}>
                  {qrLogo
                    ? <span style={{ width: "100%", height: "100%", backgroundImage: `url('${qrLogo}')`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" }} />
                    : <LogoMark size={Math.round(logo * 0.64)} ink="#17140C" accent={t.accent} />}
                </span>
              </div>
            );
            if (qstyle === "minimal") {
              return (
                <div style={{ ...base, textAlign: "center", maxWidth: qs + 24 }}>
                  {qrInner}
                  <div style={{ color: t.soft, fontSize: 11.5, marginTop: 10, fontWeight: 600 }}>{caption}</div>
                </div>
              );
            }
            if (qstyle === "gradient") {
              return (
                <div style={{ ...base, textAlign: "center", borderRadius: 24, padding: 20, maxWidth: qs + 64, background: `linear-gradient(145deg, ${t.accent}, ${t.accent2})`, boxShadow: `0 18px 44px -16px ${qrAccent}` }}>
                  <div style={{ background: "#fff", borderRadius: 18, padding: 14, display: "inline-block" }}>{qrInner}</div>
                  <div style={{ color: "#fff", fontSize: 12, marginTop: 12, fontWeight: 700 }}>📲 {caption}</div>
                </div>
              );
            }
            if (qstyle === "dark") {
              return (
                <div style={{ ...base, textAlign: "center", borderRadius: 24, padding: 20, maxWidth: qs + 64, background: "#101014", border: "1px solid rgba(255,255,255,.08)", boxShadow: "0 20px 50px -18px rgba(0,0,0,.7)" }}>
                  <div style={{ background: "#fff", borderRadius: 16, padding: 12, display: "inline-block" }}>{qrInner}</div>
                  <div style={{ color: "#E8E6E1", fontSize: 12, marginTop: 12, fontWeight: 600, letterSpacing: ".02em" }}>{caption}</div>
                </div>
              );
            }
            if (qstyle === "badge") {
              return (
                <div style={{ ...base, textAlign: "center", borderRadius: 26, padding: "16px 20px 18px", maxWidth: qs + 70, background: t.surface, border: `1px solid ${t.line}`, boxShadow: "0 14px 40px -18px rgba(0,0,0,.35)" }}>
                  <span style={{ display: "inline-block", fontSize: 11, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: t.accentInk, background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`, padding: "5px 14px", borderRadius: 999, marginBottom: 12 }}>📲 Scannez-moi</span>
                  {qrInner}
                  <div style={{ color: t.soft, fontSize: 11.5, marginTop: 10, fontWeight: 600 }}>{caption}</div>
                </div>
              );
            }
            if (qstyle === "ticket") {
              return (
                <div style={{ ...base, position: "relative", textAlign: "center", borderRadius: 18, padding: 20, maxWidth: qs + 60, background: t.surface, border: `2px dashed ${qrAccent}` }}>
                  <span style={{ position: "absolute", left: -9, top: "50%", transform: "translateY(-50%)", width: 18, height: 18, borderRadius: "50%", background: t.bg }} />
                  <span style={{ position: "absolute", right: -9, top: "50%", transform: "translateY(-50%)", width: 18, height: 18, borderRadius: "50%", background: t.bg }} />
                  {qrInner}
                  <div style={{ color: t.soft, fontSize: 11.5, marginTop: 12, fontWeight: 700, letterSpacing: ".04em", textTransform: "uppercase" }}>{caption}</div>
                </div>
              );
            }
            return (
              <div style={{ ...base, textAlign: "center", background: t.surface, border: `2px solid ${qrAccent}`, borderRadius: 22, padding: 20, boxShadow: `0 16px 40px -14px ${qrAccent}`, maxWidth: qs + 56 }}>
                {qrInner}
                <div style={{ color: t.soft, fontSize: 11.5, marginTop: 10, fontWeight: 600 }}>{caption}</div>
              </div>
            );
          })()}
          {!card.custom?.hideShare && (
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
              <button type="button" onClick={shareCard} className="kc-share-btn"
                style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 20px", borderRadius: 999, border: "none", cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: t.accentInk, background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`, boxShadow: `0 10px 26px -12px ${t.accent}` }}>
                <span style={{ fontSize: 15 }}>📤</span> Partager
              </button>
              <button type="button" onClick={copyLink} className="kc-share-btn"
                style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "11px 20px", borderRadius: 999, cursor: "pointer", fontSize: 13.5, fontWeight: 700, color: t.ink, background: t.surface, border: `1px solid ${t.line}` }}>
                <span style={{ fontSize: 15 }}>{copied ? "✓" : "🔗"}</span> {copied ? "Lien copié" : "Copier le lien"}
              </button>
            </div>
          )}
          {!card.custom?.hideCredit && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, color: t.soft, fontSize: 12, marginTop: 16 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                {t.dark && <LogoMark size={18} ink={t.ink} />} Propulsé par{" "}
                <a href="https://adamkom.com" target="_blank" rel="noopener" style={{ color: t.ink, fontWeight: 700, textDecoration: "none" }}>
                  {card.custom?.credit || "Adamkom by JJP"}
                </a>
              </span>
            </div>
          )}
        </div>

        {/* Panneau chatbot (v1 : accueil — le RAG arrive en Phase IA) */}
        {chatOpen && (
          <div style={{ position: "fixed", inset: 0, zIndex: 90, display: "flex", alignItems: "flex-end", justifyContent: "center", background: "rgba(10,10,14,.45)", backdropFilter: "blur(3px)" }} onClick={() => setChatOpen(false)}>
            <div style={{ width: "100%", maxWidth: 430, background: t.surface, color: t.ink, borderRadius: "22px 22px 0 0", padding: 20, boxShadow: "0 -18px 60px rgba(0,0,0,.4)", animation: "kcUp .3s cubic-bezier(.16,1,.3,1) both" }} onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                {botAvatar ? (
                  <span style={{ width: 38, height: 38, borderRadius: "50%", backgroundImage: `url('${botAvatar}')`, backgroundSize: "cover", backgroundPosition: "center", border: `2px solid ${t.accent}`, flexShrink: 0 }} />
                ) : (
                  <span style={{ width: 38, height: 38, borderRadius: "50%", display: "grid", placeItems: "center", background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`, color: t.accentInk, fontSize: 17, flexShrink: 0 }}>{botEmoji}</span>
                )}
                <div>
                  <b style={{ fontSize: 14.5 }}>{botName}</b>
                  <div style={{ fontSize: 11.5, color: t.soft }}>Répond aux questions sur cette carte</div>
                </div>
                <button onClick={() => setChatOpen(false)} style={{ marginLeft: "auto", background: "none", border: "none", fontSize: 18, cursor: "pointer", color: t.soft }}>✕</button>
              </div>
              <div style={{ maxHeight: "44vh", overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ background: t.bg, borderRadius: "14px 14px 14px 4px", padding: "11px 13px", fontSize: 13.5, lineHeight: 1.5, alignSelf: "flex-start", maxWidth: "85%" }}>
                  {greeting || "Bonjour 👋 Une question ? Je suis l'assistant de cette carte."}
                </div>
                {msgs.map((m, i) => (
                  <div key={i} style={{
                    padding: "11px 13px", fontSize: 13.5, lineHeight: 1.5, maxWidth: "85%",
                    alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                    background: m.role === "user" ? `linear-gradient(135deg, ${t.accent}, ${t.accent2})` : t.bg,
                    color: m.role === "user" ? t.accentInk : t.ink,
                    borderRadius: m.role === "user" ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
                  }}>{m.content}</div>
                ))}
                {typing && (
                  <div style={{ background: t.bg, borderRadius: "14px 14px 14px 4px", padding: "11px 14px", fontSize: 13.5, alignSelf: "flex-start", color: t.soft }}>
                    En train d'écrire…
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }}
                  placeholder="Écrire un message…" style={{ flex: 1, padding: "12px 13px", borderRadius: 12, border: `1px solid ${t.line}`, background: t.bg, color: t.ink, fontSize: 14, outline: "none" }} />
                <button onClick={sendChat} disabled={typing} style={{ width: 44, height: 44, borderRadius: 12, border: "none", cursor: "pointer", background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`, color: t.accentInk, fontSize: 16 }}>➤</button>
              </div>
              <div style={{ fontSize: 10.5, color: t.soft, textAlign: "center", marginTop: 10 }}>Assistant IA — répond à partir des informations de cette carte.</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", color: "var(--muted)", textAlign: "center", padding: 20 }}>
      <div>{children}</div>
    </div>
  );
}
