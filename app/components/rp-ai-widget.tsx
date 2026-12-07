"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "assistant";
  content: string;
};

export default function RPAIWidget() {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [tucked, setTucked] = useState(false);
  const dragStart = useRef<{x:number;y:number}|null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    if (open || tucked) return;
    const timer = window.setTimeout(() => setCompact(true), 20000);
    return () => window.clearTimeout(timer);
  }, [open, tucked]);
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [mode, setMode] = useState<"chat" | "image">("chat");
  const [imagePrompt, setImagePrompt] = useState("");
  const [imageLoading, setImageLoading] = useState(false);
  const [imageError, setImageError] = useState("");
  const [generatedImage, setGeneratedImage] = useState("");
  const [remainingImages, setRemainingImages] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const fa = language === "fa";

  useEffect(() => {
    const syncLanguage = () => {
      const lang = document.cookie
        .split("; ")
        .find((item) => item.startsWith("rpcraft-language="))
        ?.split("=")[1];
      setLanguage(lang === "en" ? "en" : "fa");
    };
    syncLanguage();
    window.addEventListener("rpcraft-language-change", syncLanguage);
    return () => window.removeEventListener("rpcraft-language-change", syncLanguage);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(event: React.FormEvent) {
    event.preventDefault();
    const message = input.trim();
    if (!message || loading) return;

    setInput("");
    setError("");
    setMessages((old) => [...old, { role: "user", content: message }]);
    setLoading(true);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      });

      const data = await response.json() as {
        reply?: string;
        error?: string;
        remainingQuestions?: number | null;
      };

      if (!response.ok) throw new Error(data.error || "Request failed.");

      setMessages((old) => [
        ...old,
        { role: "assistant", content: data.reply || "" }
      ]);
      setRemaining(data.remainingQuestions ?? null);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : (fa ? "ارتباط با RP AI برقرار نشد." : "Could not connect to RP AI."));
    } finally {
      setLoading(false);
    }
  }


  async function generateImage(event: React.FormEvent) {
    event.preventDefault();
    const prompt = imagePrompt.trim();
    if (!prompt || imageLoading) return;

    setImageLoading(true);
    setImageError("");
    setGeneratedImage("");

    try {
      const response = await fetch("/api/ai/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt })
      });
      const data = await response.json() as {
        image?: string;
        error?: string;
        remainingImages?: number | null;
      };
      if (!response.ok) throw new Error(data.error || "Image generation failed.");
      if (!data.image) throw new Error("No image was returned.");
      setGeneratedImage(data.image);
      setRemainingImages(data.remainingImages ?? null);
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Image generation failed.");
    } finally {
      setImageLoading(false);
    }
  }

  return (
    <div className={`rpai-widget ${tucked ? "rpai-tucked" : ""}`} dir={fa ? "rtl" : "ltr"}>
      {open && (
        <section className="rpai-panel" aria-label="RP AI chat">
          <header className="rpai-header">
            <div className="rpai-avatar">AI</div>
            <div className="rpai-heading">
              <strong>RP AI</strong>
              <span>{fa ? "دستیار هوشمند RPCRAFT SHOP" : "RPCRAFT SHOP intelligent assistant"}</span>
            </div>
            <button type="button" className="rpai-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
          </header>

          <nav className="rpai-mode-tabs">
            <button type="button" className={mode === "chat" ? "active" : ""} onClick={() => setMode("chat")}>{fa ? "گفت‌وگو" : "Chat"}</button>
            <button type="button" className={mode === "image" ? "active" : ""} onClick={() => setMode("image")}>{fa ? "ساخت تصویر" : "Image Studio"}</button>
          </nav>

          {mode === "chat" ? <>
          <div className="rpai-messages">
            {messages.length === 0 && (
              <div className="rpai-welcome">
                <div className="rpai-welcome-icon">✦</div>
                <strong>{fa ? "سلام! من RP AI هستم." : "Hello! I'm RP AI."}</strong>
                <p>{fa
                  ? "هر سؤالی درباره فروشگاه، پلاگین‌ها، حساب کاربری یا پشتیبانی داری بپرس."
                  : "Ask me anything about the shop, plugins, your account, or support."}</p>
              </div>
            )}

            {messages.map((message, index) => (
              <div key={index} className={`rpai-message rpai-${message.role}`}>
                {message.content}
              </div>
            ))}

            {loading && (
              <div className="rpai-message rpai-assistant rpai-typing">
                <span></span><span></span><span></span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {remaining !== null && (
            <div className="rpai-quota">
              {fa ? `سؤال باقی‌مانده: ${remaining}` : `Questions remaining: ${remaining}`}
            </div>
          )}

          <div className="rpai-plan-limits">
            <small>{fa ? "Standard: روزانه ۲ تصویر، ۱۵ پرسش متوالی؛ سپس ۲۰ دقیقه وقفه." : "Standard: 2 images daily, 15 consecutive questions, then a 20-minute cooldown."}</small>
            <small>{fa ? "Premium: روزانه ۳۰ تصویر، ۱۰۰ پرسش متوالی؛ سپس ۲۰ دقیقه وقفه." : "Premium: 30 images daily, 100 consecutive questions, then a 20-minute cooldown."}</small>
            <small>{fa ? "Premium+: روزانه ۲۰۰ تصویر و گفت‌وگوی بدون محدودیت تعداد پرسش." : "Premium+: 200 images daily and unlimited chat questions."}</small>
          </div>
          {error && <div className="rpai-error">{error}</div>}

          <form className="rpai-form" onSubmit={sendMessage}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={fa ? "پیامت را بنویس..." : "Write your message..."}
              maxLength={4000}
              disabled={loading}
              aria-label={fa ? "پیام" : "Message"}
            />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send">➤</button>
          </form>
          <div className="rpai-footer">
            {fa ? "گفت‌وگوها حداکثر تا ۲۴ ساعت نگهداری می‌شوند." : "Chats are retained for up to 24 hours."}
          </div>
          </> : <>
            <div className="rpai-image-studio">
              <strong>{fa ? "استودیوی تصویر RP AI" : "RP AI Image Studio"}</strong>
              <p>{fa ? "موضوع، کاربرد، رنگ‌ها، سبک، قاب و نوشته دلخواهت را توضیح بده؛ RP AI جزئیات طراحی را هوشمندانه تکمیل می‌کند." : "Describe the subject, purpose, colors, style, framing, and desired text. RP AI will intelligently complete the design details."}</p>
              <form onSubmit={generateImage}>
                <textarea value={imagePrompt} onChange={(e) => setImagePrompt(e.target.value)} maxLength={4000} disabled={imageLoading} placeholder={fa ? "مثلاً: آیکون پلاگین Medic نسخه 1.15؛ آمبولانس در مرکز، علامت پزشکی، قاب دایره‌ای، رنگ سفید و قرمز، سبک تصویرسازی سه‌بعدی..." : "e.g. Medic 1.15 plugin icon, centered ambulance, medical symbol, circular frame, white and red palette, polished 2.5D illustration..."} />
                <button type="submit" disabled={imageLoading || !imagePrompt.trim()}>{imageLoading ? (fa ? "در حال ساخت..." : "Generating...") : (fa ? "✦ ساخت تصویر" : "✦ Generate Image")}</button>
              </form>
              {imageLoading && <div className="rpai-image-loading">{fa ? "در حال خلق تصویر..." : "Creating your image..."}</div>}
              {imageError && <div className="rpai-error">{imageError}</div>}
              {generatedImage && <img className="rpai-generated-image" src={generatedImage} alt="RP AI generated artwork" />}
              {remainingImages !== null && <div className="rpai-quota">{fa ? `تصویر باقی‌مانده امروز: ${remainingImages}` : `Images remaining today: ${remainingImages}`}</div>}
              <div className="rpai-plan-limits">
                  <small>{fa ? "Standard: روزانه ۲ تصویر" : "Standard: 2 images daily"}</small>
                  <small>{fa ? "Premium: روزانه ۳۰ تصویر" : "Premium: 30 images daily"}</small>
                  <small>{fa ? "Premium+: روزانه ۲۰۰ تصویر" : "Premium+: 200 images daily"}</small>
                </div>
            </div>
          </>}
        </section>
      )}

      <button
        type="button"
        className={`rpai-launcher ${open ? "rpai-launcher-open" : ""} ${compact && !open ? "rpai-compact" : ""}`}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dragStart.current = {x:e.clientX,y:e.clientY}; dragged.current = false; }}
        onPointerUp={(e) => { if (!dragStart.current) return; const dx=e.clientX-dragStart.current.x; const dy=e.clientY-dragStart.current.y; if (Math.abs(dx)>65 || Math.abs(dy)>65) { dragged.current=true; setTucked(true); setOpen(false); } dragStart.current=null; }}
        onClick={() => { if (dragged.current) { dragged.current=false; return; } if (tucked) { setTucked(false); setCompact(false); return; } setOpen(value => !value); setCompact(false); }}
        aria-label={open ? "Close RP AI" : "Open RP AI"}
      >
        {open ? "×" : <><span>✦</span><small>AI</small></>}
      </button>
    </div>
  );
}
