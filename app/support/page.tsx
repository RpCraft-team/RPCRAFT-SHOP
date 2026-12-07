"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type Ticket = {
  id: string;
  user_id: string;
  username?: string;
  subject: string;
  category: string;
  status: "open" | "in_progress" | "waiting_user" | "closed";
  last_message?: string;
  created_at: string;
  updated_at: string;
};

type Message = {
  id: string;
  sender_id: string;
  username: string;
  message: string;
  is_staff: number;
  created_at: string;
};

const statusLabels: Record<Ticket["status"], string> = {
  open: "جدید",
  in_progress: "در حال بررسی",
  waiting_user: "منتظر پاسخ کاربر",
  closed: "بسته‌شده"
};

async function api(url: string, options: RequestInit = {}) {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  const data: any = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "درخواست ناموفق بود.");
  return data;
}

export default function SupportPage() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const t = (fa: string, en: string) => language === "fa" ? fa : en;
  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
  }, []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
  }, [language]);
  const statusLabel = (status: Ticket["status"]) => ({
    open: t("جدید", "New"),
    in_progress: t("در حال بررسی", "In Progress"),
    waiting_user: t("منتظر پاسخ کاربر", "Waiting for User"),
    closed: t("بسته‌شده", "Closed")
  })[status];
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [staff, setStaff] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [filter, setFilter] = useState("open");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("general");
  const [newMessage, setNewMessage] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const loadTickets = useCallback(async () => {
    const data = await api(`/api/tickets${staff ? `?status=${filter}` : ""}`);
    setTickets(data.tickets || []);
    setStaff(!!data.staff);
  }, [staff, filter]);

  const openTicket = async (ticket: Ticket) => {
    setBusy(true);
    try {
      const data = await api(`/api/tickets/${ticket.id}`);
      setSelected(data.ticket);
      setMessages(data.messages || []);
      setStaff(!!data.staff);
      setNotice("");
    } catch (error: any) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    api("/api/auth/me").then(data => {
      if (!data.user) throw new Error(t("برای استفاده از پشتیبانی وارد حساب شو.","Please sign in to use support."));
      setUser(data.user);
    }).catch(error => setNotice(error.message));
  }, []);

  useEffect(() => {
    if (!user) return;
    loadTickets().catch(error => setNotice(error.message));
  }, [user, loadTickets]);

  const createTicket = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const data = await api("/api/tickets", {
        method: "POST",
        body: JSON.stringify({ subject, category, message: newMessage })
      });
      setSubject("");
      setNewMessage("");
      setNotice(t("تیکت با موفقیت ثبت شد.","Ticket created successfully."));
      await loadTickets();
      const created = await api(`/api/tickets/${data.ticketId}`);
      setSelected(created.ticket);
      setMessages(created.messages || []);
    } catch (error: any) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const sendReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setBusy(true);
    try {
      await api(`/api/tickets/${selected.id}`, {
        method: "POST",
        body: JSON.stringify({ message: reply })
      });
      setReply("");
      await openTicket(selected);
      await loadTickets();
      setNotice(t("پاسخ ارسال شد.","Reply sent."));
    } catch (error: any) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (status: Ticket["status"]) => {
    if (!selected) return;
    setBusy(true);
    try {
      await api(`/api/tickets/${selected.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      await openTicket(selected);
      await loadTickets();
      setNotice(t("وضعیت تیکت تغییر کرد.","Ticket status updated."));
    } catch (error: any) {
      setNotice(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main dir={language === "fa" ? "rtl" : "ltr"} className="min-h-screen bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,0.16),transparent_48%),#090713] text-white px-4 py-6 md:px-8 md:py-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-white/10 bg-white/[0.045] p-5 shadow-2xl shadow-purple-950/20 backdrop-blur-xl md:p-7">
          <div>
            <Link href="/" className="text-sm text-purple-300 hover:text-white">← {t("بازگشت به فروشگاه","Back to Store")}</Link>
            <h1 className="mt-3 text-3xl font-black tracking-tight md:text-4xl">{t("مرکز پشتیبانی RPCRAFT","RPCRAFT Support Center")}</h1>
            <p className="mt-2 text-sm text-gray-400">{t("درخواست‌ها و گفتگوهای پشتیبانی حساب تو","Your support requests and conversations")}</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => { const next = language === "fa" ? "en" : "fa"; setLanguage(next); localStorage.setItem("rpcraft-language", next); document.cookie = `rpcraft-language=${next}; path=/; max-age=31536000; samesite=lax`; }} className="rounded-lg border border-purple-400/40 px-3 py-2 text-sm text-purple-200 hover:bg-purple-500/10">{language === "fa" ? "English" : "فارسی"}</button>
            {staff && <span className="rounded-full border border-purple-400/40 px-4 py-2 text-sm text-purple-200">{t("پنل رسیدگی پشتیبانی","Support Staff Panel")}</span>}
          </div>
        </header>

        {notice && <div role="status" className="mb-5 rounded-xl border border-purple-400/30 bg-purple-500/10 p-4 text-sm">{notice}</div>}

        {!user && <div className="rounded-2xl border border-white/10 bg-white/5 p-6">{t("برای استفاده از پشتیبانی ابتدا وارد حساب شو.","Please sign in to access support.")}</div>}

        {user && (
          <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
            <aside className="space-y-5 lg:sticky lg:top-5 lg:self-start">
              {(!staff || !selected) && (
                <form onSubmit={createTicket} className="space-y-4 rounded-3xl border border-purple-400/20 bg-gradient-to-br from-purple-500/[0.10] to-white/[0.025] p-5 shadow-xl shadow-black/20 backdrop-blur-xl md:p-6">
                  <h2 className="text-xl font-extrabold tracking-tight">{t("ثبت تیکت جدید","Create a New Ticket")}</h2>
                  <input required minLength={3} maxLength={120} value={subject} onChange={e => setSubject(e.target.value)} placeholder={t("موضوع درخواست","Ticket Subject")} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm leading-7 outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20" />
                  <select value={category} onChange={e => setCategory(e.target.value)} className="w-full rounded-2xl border border-white/10 bg-[#171225] px-4 py-3.5 text-sm outline-none focus:border-purple-400">
                    <option value="general">{t("پشتیبانی عمومی","General Support")}</option>
                    <option value="account">{t("حساب کاربری","Account")}</option>
                    <option value="product">{t("محصول و پلاگین","Products & Plugins")}</option>
                    <option value="seller">{t("فروشندگی","Seller Support")}</option>
                    <option value="technical">{t("مشکل فنی","Technical Issue")}</option>
                  </select>
                  <textarea required minLength={5} maxLength={5000} rows={4} value={newMessage} onChange={e => setNewMessage(e.target.value)} placeholder={t("توضیحات درخواست...","Describe your request...")} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm leading-7 outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20" />
                  <button disabled={busy} className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-violet-500 px-5 py-3.5 font-bold shadow-lg shadow-purple-900/30 transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50">{t("ثبت درخواست","Submit Ticket")}</button>
                </form>
              )}

              <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-4 shadow-xl shadow-black/20 backdrop-blur-xl md:p-5">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h2 className="font-bold">{staff ? t("همه درخواست‌ها","All Tickets") : t("تیکت‌های من","My Tickets")}</h2>
                  {staff && <select value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg bg-[#171225] p-2 text-xs">
                    <option value="open">{t("جدید","New")}</option>
                    <option value="in_progress">{t("در حال بررسی","In Progress")}</option>
                    <option value="waiting_user">{t("منتظر کاربر","Waiting for User")}</option>
                    <option value="closed">{t("بسته‌شده","Closed")}</option>
                  </select>}
                </div>
                <div className="space-y-2">
                  {tickets.length === 0 && <p className="py-5 text-center text-sm text-gray-500">{t("تیکتی وجود ندارد.","No tickets found.")}</p>}
                  {tickets.map(ticket => (
                    <button key={ticket.id} onClick={() => openTicket(ticket)} className={`w-full rounded-xl border p-3 text-right transition ${selected?.id === ticket.id ? "border-purple-400 bg-purple-500/10" : "border-white/10 bg-black/20 hover:border-white/30"}`}>
                      <span className="block font-semibold">{ticket.subject}</span>
                      {staff && <span className="mt-1 block text-xs text-purple-300">{ticket.username}</span>}
                      <span className="mt-2 block text-xs text-gray-400">{statusLabel(ticket.status)}</span>
                      {ticket.last_message && <span className="mt-2 block truncate text-xs text-gray-500">{ticket.last_message}</span>}
                    </button>
                  ))}
                </div>
              </section>
            </aside>

            <section className="min-h-[520px] overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.055] to-white/[0.02] p-4 shadow-2xl shadow-black/25 backdrop-blur-xl md:p-6">
              {!selected ? (
                <div className="flex min-h-[480px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/10 px-6 text-center text-gray-400">
                  <div className="mb-4 text-5xl">✉</div>
                  <h2 className="text-xl font-bold text-white">{t("گفتگوی پشتیبانی","Support Conversation")}</h2>
                  <p className="mt-2 text-sm">{t("برای مشاهده پیام‌ها، یک تیکت را انتخاب کن.","Select a ticket to view its messages.")}</p>
                </div>
              ) : (
                <>
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div>
                      <h2 className="text-xl font-bold">{selected.subject}</h2>
                      <p className="mt-1 text-xs text-gray-400">{selected.username || user.username} · {statusLabel(selected.status)}</p>
                    </div>
                    {staff && <select value={selected.status} onChange={e => changeStatus(e.target.value as Ticket["status"])} className="rounded-xl border border-white/10 bg-[#171225] p-2 text-sm">
                      <option value="open">{t("جدید","New")}</option>
                      <option value="in_progress">{t("در حال بررسی","In Progress")}</option>
                      <option value="waiting_user">{t("منتظر پاسخ کاربر","Waiting for User")}</option>
                      <option value="closed">{t("بسته‌شده","Closed")}</option>
                    </select>}
                  </div>

                  <div className="max-h-[min(58vh,620px)] space-y-4 overflow-y-auto rounded-2xl bg-black/10 px-2 py-4 md:px-4">
                    {messages.map(message => (
                      <article key={message.id} className={`max-w-[90%] rounded-2xl p-4 ${message.is_staff ? "ml-auto bg-purple-500/15" : "mr-auto bg-white/[0.07]"}`}>
                        <div className="mb-2 flex items-center justify-between gap-4 text-xs text-gray-400">
                          <span>{message.username} {message.is_staff ? language === "fa" ? "· پشتیبانی" : "· Support" : ""}</span>
                          <time>{new Date(message.created_at.replace(" ", "T") + "Z").toLocaleString(language === "fa" ? "fa-IR" : "en-US")}</time>
                        </div>
                        <p className="whitespace-pre-wrap break-words text-sm leading-7">{message.message}</p>
                      </article>
                    ))}
                  </div>

                  {selected.status !== "closed" ? (
                    <form onSubmit={sendReply} className="mt-5 flex flex-col gap-3 rounded-2xl border border-white/10 bg-black/15 p-3 md:p-4">
                      <textarea required maxLength={5000} rows={3} value={reply} onChange={e => setReply(e.target.value)} placeholder={t("پیام خود را بنویس...","Write your message...")} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3.5 text-sm leading-7 outline-none transition placeholder:text-gray-500 focus:border-purple-400 focus:ring-2 focus:ring-purple-500/20" />
                      <div className="flex justify-end">
                        <button disabled={busy || !reply.trim()} className="rounded-2xl bg-gradient-to-r from-purple-600 to-violet-500 px-7 py-3.5 text-sm font-bold shadow-lg shadow-purple-900/30 transition hover:-translate-y-0.5 hover:brightness-110 disabled:opacity-50">{t("ارسال پاسخ","Send Reply")}</button>
                      </div>
                    </form>
                  ) : <p className="mt-5 border-t border-white/10 pt-4 text-center text-sm text-gray-500">{t("این تیکت بسته شده است.","This ticket is closed.")}</p>}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
