"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ShoppingBag, ShieldCheck, UploadCloud, Search, LogIn, UserPlus, Settings, LogOut, Package, X, CheckCircle2, Menu } from "lucide-react";

type Product = {
  id: string; name: string; description: string; price: number; is_free: boolean;
  version: string; minecraft_versions: string[]; platform: string[]; category: string;
  icon_url: string | null; status: string; created_at: string; author_id: string; download_count?: number; rejection_reason?: string | null;
};
type Profile = { id: string; username: string; role: "owner" | "admin" | "seller" | "user" | "suspended"; is_premium?: number; subscription_tier?: "standard" | "premium" | "premium_plus"; premium_until?: string | null; avatar_url?: string | null; phone?: string | null };

const money = (n: number, language: "fa" | "en") => new Intl.NumberFormat(language === "fa" ? "fa-IR" : "en-US").format(n) + (language === "fa" ? " تومان" : " Toman");

function getPasswordStrength(password: string): number {
  if (!password) return 0;
  let score = Math.min(password.length * 5, 40);
  if (/[a-z]/.test(password)) score += 15;
  if (/[A-Z]/.test(password)) score += 15;
  if (/\d/.test(password)) score += 15;
  if (/@/.test(password)) score += 15;
  if (password.length >= 16) score += 10;
  return Math.min(score, 100);
}


export default function Home() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [languageReady, setLanguageReady] = useState(false);
  const t = (fa: string, en: string) => language === "fa" ? fa : en;

  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
    setLanguageReady(true);
  }, []);

  useEffect(() => {
    if (!languageReady) return;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
    window.dispatchEvent(new Event("rpcraft-language-change"));
  }, [language, languageReady]);
  const [products, setProducts] = useState<Product[]>([]);
  const [pendingProducts, setPendingProducts] = useState<Product[]>([]);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [sellerApplications, setSellerApplications] = useState<any[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [resetRequests, setResetRequests] = useState<any[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<any>(null);
  const [tab, setTab] = useState<"all" | "free" | "paid">("all");
  const [query, setQuery] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [panel, setPanel] = useState<"none" | "upload" | "settings" | "profile" | "admin" | "products" | "premium">("none");
  const [uploadStep, setUploadStep] = useState(0);
  const [adminSection, setAdminSection] = useState("overview");
  const [adminUsers, setAdminUsers] = useState<Profile[]>([]);
  const [ordinaryUsers, setOrdinaryUsers] = useState<Profile[]>([]);
  const [sellerUsers, setSellerUsers] = useState<Profile[]>([]);
  const [suspendedUsers, setSuspendedUsers] = useState<Profile[]>([]);
  const [ownerUserSearch, setOwnerUserSearch] = useState("");
  const [selectedAdmin, setSelectedAdmin] = useState("");
  const [myPermissions, setMyPermissions] = useState({
    can_review_products: false,
    can_review_sellers: false,
    can_handle_reports: false,
    can_manage_users: false,
    can_handle_tickets: false
  });
  const [adminPermissions, setAdminPermissions] = useState({
    can_review_products: true,
    can_review_sellers: false,
    can_handle_reports: true,
    can_manage_users: false,
    can_handle_tickets: false
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [upgradeAnimationTier, setUpgradeAnimationTier] = useState<"premium" | "premium_plus" | null>(null);
  const [upgradeAnimationPhase, setUpgradeAnimationPhase] = useState<"matrix" | "burst" | null>(null);
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const [siteSettings, setSiteSettings] = useState({site_name:"RPCRAFT SHOP",site_description:"A marketplace for free and premium Minecraft plugins",support_telegram:"https://t.me/rpcraft_team",maintenance_mode:false});
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [profileForm, setProfileForm] = useState({ username: "", phone: "" });

  const [mobileMenu, setMobileMenu] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  const [premiumPurchaseOpen, setPremiumPurchaseOpen] = useState(false);
  const [selectedPurchaseTier, setSelectedPurchaseTier] = useState<"premium" | "premium_plus">("premium");
  const [auth, setAuth] = useState({ username: "", email: "", phone: "", password: "" });
  const [ownerSetupToken, setOwnerSetupToken] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [emailVerification, setEmailVerification] = useState(false);
  const [forgotMode, setForgotMode] = useState<"request" | "reset" | false>(false);
  const [resetCode, setResetCode] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [form, setForm] = useState({ name: "", description: "", price: "0", version: "1.0.0", mc: "1.21.1", platform: "Paper,Spigot,Purpur", category: "ابزار", free: true, file: null as File | null, iconFile: null as File | null });


  useEffect(() => {
    if (!profile || profile.role === "owner") return;
    let cancelled = false;
    const checkUpgrade = () => {
      fetch("/api/profile/upgrade-animation", { method: "POST", credentials: "include" })
        .then(async response => response.ok ? response.json() as Promise<{ pending?: boolean; tier?: string }> : null)
        .then(data => {
          if (cancelled || !data?.pending) return;
          const tier = data.tier === "premium_plus" ? "premium_plus" : data.tier === "premium" ? "premium" : null;
          if (!tier) return;
          setUpgradeAnimationTier(tier);
          setUpgradeAnimationPhase("matrix");
        })
        .catch(() => {});
    };
    checkUpgrade();
    const timer = setInterval(checkUpgrade, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    if (!upgradeAnimationPhase) return;
    const duration = upgradeAnimationPhase === "matrix" ? 15000 : 3000;
    const timer = setTimeout(() => {
      if (upgradeAnimationPhase === "matrix") setUpgradeAnimationPhase("burst");
      else {
        setUpgradeAnimationPhase(null);
        setUpgradeAnimationTier(null);
      }
    }, duration);
    return () => clearTimeout(timer);
  }, [upgradeAnimationPhase]);

  const configured = true;

  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const timer = setInterval(() => {
      setRateLimitSeconds(current => Math.max(0, current - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [rateLimitSeconds > 0]);

  useEffect(() => {
    if (rateLimitSeconds > 0) {
      const minutes = Math.floor(rateLimitSeconds / 60);
      const seconds = rateLimitSeconds % 60;
      setNotice(t(
        `تلاش مجدد تا ${minutes}:${String(seconds).padStart(2, "0")}`,
        `Try again in ${minutes}:${String(seconds).padStart(2, "0")}`
      ));
    } else {
      setNotice(current =>
        current.startsWith("تلاش مجدد تا") || current.startsWith("Try again in ") ? "" : current
      );
    }
  }, [rateLimitSeconds]);

  const api = async (url: string, options: RequestInit = {}) => {
    const response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      headers: {
        ...(options.body instanceof FormData ? {} : {"Content-Type": "application/json"}),
        ...options.headers
      }
    });
    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error: any = new Error(data.error || data.message || "Request failed.");
      error.retryAfter = Number(data.retryAfter || response.headers.get("Retry-After") || 0);
      throw error;
    }
    return data;
  };

  useEffect(() => {
    if (profile) setProfileForm({ username: profile.username || "", phone: profile.phone || "" });
  }, [profile?.id, profile?.username, profile?.phone]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      const result = await api("/api/profile/update", {
        method: "PUT",
        body: JSON.stringify(profileForm)
      });
      setProfile({ ...profile, username: result.username, phone: result.phone });
      setSession((current: any) => current ? { ...current, user: { ...current.user, username: result.username, phone: result.phone } } : current);
      setNotice(t("اطلاعات پروفایل ذخیره شد.", "Profile information saved."));
      if (avatarFile) await uploadAvatar();
    } catch (e: any) {
      setNotice(e.message || t("ذخیره پروفایل ناموفق بود.", "Could not save profile."));
    } finally {
      setBusy(false);
    }
  }

  async function uploadAvatar() {
    if (!avatarFile || !profile) return;
    setBusy(true);
    try {
      const body = new FormData();
      body.append("file", avatarFile);
      const result = await api("/api/profile/avatar", { method: "POST", body });
      setProfile({ ...profile, avatar_url: result.avatar_url });
      setSession((current: any) => current ? { ...current, user: { ...current.user, avatar_url: result.avatar_url } } : current);
      setAvatarFile(null);
      setNotice(t("عکس پروفایل با موفقیت تغییر کرد.", "Profile picture updated successfully."));
    } catch (e: any) {
      setNotice(e.message || t("آپلود عکس ناموفق بود.", "Could not upload profile picture."));
    } finally {
      setBusy(false);
    }
  }

  const visibleProducts = useMemo(() => products.filter(p =>
    (tab === "all" || (tab === "free" ? p.is_free : !p.is_free)) &&
    `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase())
  ), [products, tab, query]);

  async function loadProducts() {
    try {
      const data = await api("/api/products?limit=40");
      setProducts(data.products || []);
    } catch {
      setNotice(t("دریافت پلاگین‌ها ناموفق بود.", "Could not load plugins."));
    }
  }

  async function loadMyProducts() {
    try {
      const data = await api("/api/seller/products");
      setMyProducts(data.products || []);
    } catch (e: any) {
      setNotice(e.message || "دریافت محصولات ناموفق بود.");
    }
  }

  async function resubmitProduct(product: Product) {
    setBusy(true);
    try {
      const result = await api(`/api/seller/products/${product.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: product.name, description: product.description, price: product.price,
          isFree: product.is_free, version: product.version,
          minecraftVersions: product.minecraft_versions, platform: product.platform,
          category: product.category
        })
      });
      setNotice(result.status === "pending" ? "محصول برای بررسی مجدد ارسال شد." : "درخواست ارسال مجدد ثبت شد.");
      await loadMyProducts();
    } catch (e: any) {
      setNotice(e.message || "ارسال مجدد ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function loadSiteSettings() {
    setSettingsLoading(true);
    try {
      const data = await api("/api/owner/settings");
      setSiteSettings(current => ({...current,...(data.settings || {})}));
    } catch (e: any) { setNotice(e.message); }
    finally { setSettingsLoading(false); }
  }

  async function saveSiteSettings() {
    setBusy(true);
    try {
      await api("/api/owner/settings", {method:"PATCH",body:JSON.stringify(siteSettings)});
      setNotice(t("تنظیمات سایت با موفقیت ذخیره شد.", "Site settings saved successfully."));
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (profile?.role === "owner") loadSiteSettings();
  }, [profile?.id, profile?.role]);

  async function loadAdmins() {
    if (profile?.role !== "owner") return;
    try {
      const data = await api("/api/owner/users");
      setAdminUsers((data.users || []).filter((u: Profile) => u.role === "admin"));
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadOrdinaryUsers() {
    if (profile?.role !== "owner") return;
    try {
      const data = await api("/api/owner/users");
      setOrdinaryUsers((data.users || []).filter((u: Profile) => u.role === "user"));
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadSellerUsers() {
    if (profile?.role !== "owner") return;
    try {
      const data = await api("/api/owner/users");
      setSellerUsers((data.users || []).filter((u: Profile) => u.role === "seller"));
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadSuspendedUsers() {
    if (profile?.role !== "owner") return;
    try {
      const data = await api("/api/owner/users");
      setSuspendedUsers((data.users || []).filter((u: Profile) => u.role === "suspended"));
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadPendingProducts() {
    if (!profile || (profile.role !== "owner" && !(profile.role === "admin" && myPermissions.can_review_products))) return;
    try {
      const data = await api("/api/admin/products?status=pending");
      setPendingProducts(data.products || []);
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadSellerApplications() {
    if (!profile || (profile.role !== "owner" && !(profile.role === "admin" && myPermissions.can_review_sellers))) return;
    try {
      const data = await api("/api/admin/sellers?status=pending");
      setSellerApplications(data.applications || []);
    } catch (e: any) { setNotice(e.message); }
  }

  async function loadNotifications() {
    if (!profile || (profile.role !== "owner" && profile.role !== "admin")) return;
    try {
      const data = await api("/api/notifications");
      setNotifications(data.notifications || []);
    } catch (e: any) { setNotice(e.message); }
  }

  async function markNotificationRead(id: string) {
    try {
      await api("/api/notifications", {method:"PATCH", body:JSON.stringify({id})});
      setNotifications(items => items.map(item => item.id === id ? {...item, is_read:1} : item));
    } catch (e: any) { setNotice(e.message); }
  }

  async function requestMaintenance(targetEnabled?: boolean) {
    setBusy(true);
    try {
      if (profile?.role === "owner") {
        const enabled = targetEnabled ?? !siteSettings.maintenance_mode;
        await api("/api/owner/settings", {method:"PATCH",body:JSON.stringify({maintenance_mode:enabled})});
        setSiteSettings(current => ({...current,maintenance_mode:enabled}));
        setNotice(enabled ? t("حالت تعمیرات فعال شد.","Maintenance mode enabled.") : t("حالت تعمیرات غیرفعال شد.","Maintenance mode disabled."));
        window.location.reload();
      } else if (profile?.role === "admin") {
        const result = await api("/api/admin/maintenance-request", {method:"POST",body:JSON.stringify({action:"request"})});
        setNotice(result.pending ? t("درخواست تعمیرات قبلاً برای Owner ارسال شده است.","A maintenance request is already pending.") : t("درخواست تأیید برای Owner ارسال شد.","Approval request sent to Owner."));
      }
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function decideMaintenance(id: string, action: "approve" | "reject") {
    setBusy(true);
    try {
      await api("/api/admin/maintenance-request", {method:"POST",body:JSON.stringify({action,notificationId:id})});
      setNotifications(items => items.map(item => item.id === id ? {...item,is_read:1} : item));
      setNotice(action === "approve" ? t("درخواست تأیید و حالت تعمیرات فعال شد.","Request approved. Maintenance mode enabled.") : t("درخواست تعمیرات رد شد.","Maintenance request rejected."));
      if (action === "approve") window.location.reload();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function loadResetRequests() {
    if (!profile || (profile.role !== "owner" && !(profile.role === "admin" && myPermissions.can_manage_users))) return;
    try {
      const data = await api("/api/admin/password-resets");
      setResetRequests(data.requests || []);
    } catch (e: any) { setNotice(e.message); }
  }

  async function issueResetCode(requestId: string) {
    if (!window.confirm(t("برای این درخواست کد بازیابی جدید ساخته شود؟", "Generate a new recovery code for this request?"))) return;
    setBusy(true);
    try {
      const data = await api("/api/admin/password-resets", {
        method:"POST",
        body:JSON.stringify({requestId})
      });
      window.alert(t("ایمیل کاربر: ", "User email: ") + data.email + "\\n" + t("کد یک‌بارمصرف: ", "One-time code: ") + data.code + "\\n" + t("اعتبار: ", "Expires in: ") + data.expiresInMinutes + t(" دقیقه", " minutes") + "\\n" + t("این کد را دستی برای کاربر ایمیل کن.", "Email this code to the user manually."));
      setNotice(t("کد بازیابی ساخته شد. آن را از طریق ایمیل برای کاربر بفرست.", "Recovery code generated. Send it to the user by email."));
      await loadResetRequests();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function loadReports() {
    if (!profile || (profile.role !== "owner" && !(profile.role === "admin" && myPermissions.can_handle_reports))) return;
    try {
      const data = await api("/api/admin/reports?status=open");
      setReports(data.reports || []);
    } catch (e: any) { setNotice(e.message); }
  }

  async function updateReportStatus(id: string, status: "resolved" | "rejected") {
    setBusy(true);
    try {
      await api("/api/admin/reports", {method:"PATCH", body:JSON.stringify({reportId:id,status})});
      setNotice(t("وضعیت گزارش به‌روزرسانی شد.", "Report status updated."));
      await loadReports();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function reviewSellerApplication(id: string, _userId: string, approved: boolean) {
    setBusy(true);
    try {
      await api("/api/admin/sellers", {
        method:"PATCH",
        body:JSON.stringify({applicationId:id,status:approved?"approved":"rejected"})
      });
      setNotice(approved ? t("درخواست فروشندگی تأیید شد.", "Seller application approved.") : t("درخواست فروشندگی رد شد.", "Seller application rejected."));
      await loadSellerApplications();
      await loadOrdinaryUsers();
      await loadSellerUsers();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    loadProducts();
    api("/api/auth/me").then(data => {
      const user = data.user || null;
      setSession(user ? {user} : null);
      setProfile(user);
      const permissions = data.permissions || {};
      setMyPermissions({
        can_review_products: !!permissions.can_review_products,
        can_review_sellers: !!permissions.can_review_sellers,
        can_handle_reports: !!permissions.can_handle_reports,
        can_manage_users: !!permissions.can_manage_users,
        can_handle_tickets: !!permissions.can_handle_tickets
      });
    }).catch(() => {
      setSession(null);
      setProfile(null);
    });
  }, []);

  useEffect(() => {
    if (profile?.role === "owner") {
      loadAdmins();
      loadOrdinaryUsers();
      loadSellerUsers();
      loadSuspendedUsers();
    } else {
      setAdminUsers([]);
      setOrdinaryUsers([]);
    }
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    if (panel === "settings" && profile?.role === "owner") loadSiteSettings();
  }, [panel, profile?.id, profile?.role]);

  useEffect(() => {
    if (panel === "admin") {
      loadPendingProducts();
      loadSellerApplications();
      loadReports();
      loadNotifications();
      loadResetRequests();
    }
  }, [panel, profile?.id, profile?.role, myPermissions.can_review_products, myPermissions.can_review_sellers, myPermissions.can_handle_reports, myPermissions.can_manage_users]);

  async function setUserSubscription(user: Profile, subscriptionTier: "standard" | "premium" | "premium_plus") {
    setBusy(true);
    try {
      await api("/api/owner/users", {
        method: "PATCH",
        body: JSON.stringify({ userId: user.id, subscriptionTier })
      });
      await loadAdmins();
      await loadOrdinaryUsers();
      await loadSellerUsers();
      setNotice(subscriptionTier === "standard"
        ? t("اشتراک کاربر به Standard تغییر کرد.", "User subscription changed to Standard.")
        : subscriptionTier === "premium"
          ? t("اشتراک Premium برای ۳۰ روز فعال شد.", "Premium activated for 30 days.")
          : t("اشتراک Premium+ برای ۳۰ روز فعال شد.", "Premium+ activated for 30 days."));
    } catch (e: any) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function promoteAdmin(userId: string) {
    setBusy(true);
    try {
      await api("/api/owner/users", {method:"PATCH",body:JSON.stringify({userId,role:"admin"})});
      await loadAdmins();
      await loadOrdinaryUsers();
      await loadSellerUsers();
      setNotice(t("دسترسی مدیریتی فعال شد.", "Administrator access granted."));
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function demoteAdmin(userId: string) {
    setBusy(true);
    try {
      await api("/api/owner/users", {method:"PATCH",body:JSON.stringify({userId,role:"user"})});
      await loadAdmins();
      await loadOrdinaryUsers();
      await loadSellerUsers();
      setSelectedAdmin("");
      setNotice(t("دسترسی مدیریتی لغو شد.", "Administrator access revoked."));
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function loadAdminPermissions(adminId: string) {
    setSelectedAdmin(adminId);
    try {
      const data = await api("/api/owner/admins");
      const admin = (data.admins || []).find((item: any) => item.id === adminId);
      setAdminPermissions({
        can_review_products: !!admin?.can_review_products,
        can_review_sellers: !!admin?.can_review_sellers,
        can_handle_reports: !!admin?.can_handle_reports,
        can_manage_users: !!admin?.can_manage_users,
        can_handle_tickets: !!admin?.can_handle_tickets
      });
    } catch (e: any) { setNotice(e.message); }
  }

  async function saveAdminPermissions() {
    if (!selectedAdmin) return;
    setBusy(true);
    try {
      await api("/api/owner/admins", {
        method:"PATCH",
        body:JSON.stringify({adminId:selectedAdmin,...adminPermissions})
      });
      setNotice(t("مجوزهای مدیر ذخیره شدند.", "Administrator permissions saved."));
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function submitAuth(e: React.FormEvent) {
    e.preventDefault();
    const website = String(((e.currentTarget as HTMLFormElement).elements.namedItem("website") as HTMLInputElement | null)?.value ?? "");
    setBusy(true);
    setNotice("");
    try {
      if (forgotMode === "request") {
      const data = await api("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: auth.email.trim().toLowerCase() })
      });
      setForgotMode("reset");
      setNotice(data.message || "If the account exists, a verification code has been sent.");
    } else if (forgotMode === "reset") {
      const data = await api("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({
          email: auth.email.trim().toLowerCase(),
          code: resetCode.trim(),
          password: auth.password
        })
      });
      setForgotMode(false);
      setResetCode("");
      setAuthMode("login");
      setAuth({...auth, password: ""});
      setNotice(data.message || "Password changed. Please sign in again.");
    } else if (emailVerification) {
        await api("/api/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ email: auth.email.trim().toLowerCase(), code: verificationCode.trim() })
        });
        setEmailVerification(false);
        setVerificationCode("");
        setAuthMode("login");
        setNotice(t("ایمیل با موفقیت تأیید شد. اکنون وارد حساب شو.", "Email verified successfully. You can now sign in."));
      } else if (authMode === "signup") {
        if (!termsAccepted) throw new Error(t("لطفاً ابتدا قوانین و شرایط استفاده را بپذیر.", "Please accept the Terms of Service first."));
        const phone = auth.phone.trim().replace(/[\s()-]/g, "");
        const normalizedPhone = /^09\d{9}$/.test(phone) ? `+98${phone.slice(1)}` : phone;
        const data = await api("/api/auth/register", {
          method:"POST",
          body:JSON.stringify({
            username:auth.username.trim(),
            email:auth.email.trim().toLowerCase(),
            phone:normalizedPhone,
            password:auth.password,
            ownerSetupToken: auth.username.trim().toLowerCase() === "rpcraft" ? ownerSetupToken : undefined,
            website,
          })
        });
        const loginData = await api("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ username: auth.username.trim(), password: auth.password })
        });
        const me = await api("/api/auth/me");
        setSession({user:me.user || loginData.user});
        setProfile(me.user || loginData.user);
        setEmailVerification(false);
        setVerificationCode("");
        setAuthOpen(false);
        setOwnerSetupToken("");
        setNotice(t("حساب با موفقیت ساخته شد و وارد شدی.", "Account created successfully. You are now signed in."));
      } else {
        const data = await api("/api/auth/login", {
          method:"POST",
          body:JSON.stringify({username:auth.username.trim(),password:auth.password})
        });
        const me = await api("/api/auth/me");
        setSession({user:me.user || data.user});
        setProfile(me.user || data.user);
        setAuthOpen(false);
        setNotice(t("با موفقیت وارد شدی.", "Signed in successfully."));
      }
    } catch (e: any) { if (e.retryAfter > 0) setRateLimitSeconds(e.retryAfter); else setNotice(e.message || t("خطا در احراز هویت.", "Authentication failed.")); }
    finally { setBusy(false); }
  }

  async function signOut() {
    try { await api("/api/auth/logout",{method:"POST"}); }
    finally {
      setSession(null);
      setProfile(null);
      setPanel("none");
      setNotice(t("از حساب خارج شدی.", "You have been signed out."));
    }
  }

  async function submitProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!session?.user || !profile) return;
    if (!["owner","seller"].includes(profile.role)) {
      setNotice(t("برای ثبت محصول باید درخواست فروشندگی‌ات تأیید شده باشد.", "Your seller application must be approved before you can submit products."));
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      if (!form.file || !form.file.name.toLowerCase().endsWith(".jar")) throw new Error(t("فایل پلاگین با پسوند JAR انتخاب کن.", "Please select a plugin file with the .jar extension."));

      const jarForm = new FormData();
      jarForm.append("kind","jar");
      jarForm.append("file",form.file);
      const jar = await api("/api/storage/upload",{method:"POST",body:jarForm});

      let iconKey: string | null = null;
      if (form.iconFile) {
        const iconForm = new FormData();
        iconForm.append("kind","icon");
        iconForm.append("file",form.iconFile);
        const icon = await api("/api/storage/upload",{method:"POST",body:iconForm});
        iconKey = icon.fileKey;
      }

      await api("/api/seller/products", {
        method:"POST",
        body:JSON.stringify({
          name:form.name.trim(),
          description:form.description.trim(),
          version:form.version.trim(),
          category:form.category.trim(),
          fileKey:jar.fileKey,
          iconUrl:iconKey,
          isFree:form.free,
          price:form.free?0:Number(form.price),
          minecraftVersions:form.mc.split(",").map(x=>x.trim()).filter(Boolean),
          platform:form.platform.split(",").map(x=>x.trim()).filter(Boolean)
        })
      });

      setNotice(profile.role==="owner" ? t("پلاگین ثبت و منتشر شد.", "Plugin published successfully.") : t("پلاگین برای بررسی مدیر ارسال شد.", "Plugin submitted for administrator review."));
      setPanel("none");
      setUploadStep(0);
      setForm({name:"",description:"",price:"0",version:"1.0.0",mc:"1.21.1",platform:"Paper,Spigot,Purpur",category:"Tools",free:true,file:null,iconFile:null});
      await loadProducts();
    } catch (e: any) { setNotice(e.message || t("ثبت پلاگین ناموفق بود.", "Could not submit the plugin.")); }
    finally { setBusy(false); }
  }

  async function applySeller() {
    if (!session?.user) {
      setAuthMode("login");
      setAuthOpen(true);
      return;
    }
    setBusy(true);
    try {
      await api("/api/seller/apply",{method:"POST",body:JSON.stringify({message:""})});
      setNotice(t("درخواست فروشندگی ثبت شد.", "Seller application submitted."));
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  async function moderate(id: string, status: "approved" | "rejected") {
    const reason = status==="rejected" ? window.prompt(t("دلیل رد محصول را وارد کن:", "Enter the reason for rejecting this product:")) : "";
    if (status==="rejected" && !reason?.trim()) return;
    setBusy(true);
    try {
      await api("/api/admin/products", {
        method:"PATCH",
        body:JSON.stringify({productId:id,status,reason:reason?.trim() || ""})
      });
      setNotice(status==="approved" ? t("پلاگین تأیید شد.", "Plugin approved.") : t("پلاگین با ثبت دلیل رد شد.", "Plugin rejected with a reason."));
      await loadProducts();
      await loadPendingProducts();
    } catch (e: any) { setNotice(e.message); }
    finally { setBusy(false); }
  }

  return <main>
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark">RP</span><span>RPCRAFT <b>SHOP</b><small>{t("بازار پلاگین ماینکرفت","Minecraft Plugin Marketplace")}</small></span></a>
      <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)}><Menu/></button>
      <nav className={mobileMenu ? "nav open" : "nav"}>
        <a href="/plugins" onClick={() => setMobileMenu(false)}>{t("پلاگین‌ها","Plugins")}</a>
        <a href="/trending" onClick={() => setMobileMenu(false)}>{t("ترندها","Trending")} ↗</a>
          <a href="/search" onClick={() => setMobileMenu(false)}>{t("جست‌وجو","Search")}</a>
        {profile?.role === "owner" ? <div className="maintenance-actions"><button className={!siteSettings.maintenance_mode ? "maintenance-gold active" : "maintenance-gold"} onClick={() => requestMaintenance(true)} disabled={busy || siteSettings.maintenance_mode}>{t("فعال‌سازی","Enable")}</button><button className={siteSettings.maintenance_mode ? "maintenance-gold active" : "maintenance-gold"} onClick={() => requestMaintenance(false)} disabled={busy || !siteSettings.maintenance_mode}>{t("خاموش‌کردن","Disable")}</button></div> : profile?.role === "admin" && <button onClick={() => {setMobileMenu(false);requestMaintenance();}} disabled={busy}>{t("درخواست حالت تعمیرات","Request Maintenance")}</button>}
        <a href="#sell" onClick={() => setMobileMenu(false)}>{t("فروشندگی","Become a Seller")}</a>
      </nav>
      <div className="top-actions">
        {session ? <div className="account-menu-wrap">
          <button className="account-trigger" onClick={() => setAccountMenu(!accountMenu)} aria-expanded={accountMenu}>
            <span className="account-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover"/> : (profile?.username || session.user.email || "U").slice(0,1).toUpperCase()}</span>
            <span className="account-trigger-name">{profile?.username || session.user.email}</span><span>⌄</span>
          </button>
          {accountMenu && <div className="account-dropdown">
<a href="/support" onClick={() => setAccountMenu(false)}>{t("مرکز پشتیبانی", "Support Center")}</a>
            <a href={profile?.username ? `/profile/${encodeURIComponent(profile.username)}` : "#"} onClick={() => setAccountMenu(false)}>{t("مشاهده پروفایل", "View Profile")}</a><button onClick={() => {setAccountMenu(false);setPanel("profile");}}>{t("تنظیمات پروفایل","Profile Settings")}</button>
            <button onClick={() => {setAccountMenu(false);setPremiumPurchaseOpen(false);setPanel("premium");}}>{t("ارتقای حساب به Premium", "Upgrade to Premium")} ◆</button>
            {(profile?.role === "owner" || profile?.role === "seller") && <a href="/dashboard" onClick={() => setAccountMenu(false)}>{t("داشبورد سازندگان", "Creator Dashboard")} ↗</a>}
            {(profile?.role === "owner" || profile?.role === "seller") && <><button onClick={() => {setAccountMenu(false);loadMyProducts();setPanel("products");}}>{t("محصولات من", "My Products")}</button><button onClick={() => {setAccountMenu(false);setPanel("upload");}}>{t("ثبت پلاگین جدید", "Submit a Plugin")}</button></>}
            {profile?.role === "owner" && <button onClick={() => {setAccountMenu(false);setPanel("settings");}}>{t("تنظیمات مالک", "Owner Settings")}</button>}
            {(profile?.role === "owner" || profile?.role === "admin") && <button onClick={() => {setAccountMenu(false);setPanel("admin");}}>{t("پنل مدیریت", "Admin Panel")} {notifications.filter(item => !item.is_read).length ? `(${notifications.filter(item => !item.is_read).length} ${t("اعلان جدید", "new notifications")})` : ""}</button>}
            <button className="account-logout" onClick={() => {setAccountMenu(false);signOut();}}>{t("خروج از حساب", "Sign Out")}</button>
          </div>}
        </div> : <><button className="btn ghost small" onClick={() => {setAuthMode("login");setAuthOpen(true);}}><LogIn size={16}/> {t("ورود", "Sign In")}</button><button className="btn primary small" onClick={() => {setAuthMode("signup");setAuthOpen(true);}}><UserPlus size={16}/> {t("ثبت‌نام", "Sign Up")}</button></>}
      </div>
    </header>

    <section className="hero">
      <div className="hero-glow"></div>
      <div className="hero-content">
        <div className="eyebrow"><span></span> {t("دنیای پلاگین‌های ماینکرفت","THE WORLD OF MINECRAFT PLUGINS")}</div>
        <h1>{t("سرورت رو با پلاگین‌های بهتر متفاوت کن.","Make your server stand out with better plugins.")}</h1>
        <p>{t("پلاگین‌های کاربردی ماینکرفت را پیدا کن، رایگان دریافت کن یا محصولات سازندگان را بخر.","Discover useful Minecraft plugins, download them for free, or buy products from creators.")}</p>
        <div className="hero-search"><Search size={21}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter") document.getElementById("shop")?.scrollIntoView({behavior:"smooth"});}} placeholder={t("نام پلاگین موردنظرت رو جست‌وجو کن...","Search for a plugin...")}/><button type="button" onClick={()=>document.getElementById("shop")?.scrollIntoView({behavior:"smooth"})}>{t("جست‌وجو","Search")} <Search size={16}/></button></div>
        <div className="hero-actions"><a className="btn primary" href="#shop"><ShoppingBag size={18}/>{t("مشاهده همه پلاگین‌ها","Explore Plugins")}</a><button className="btn outline" onClick={applySeller}>{t("درخواست فروشندگی","Become a Seller")}</button></div>
        <div className="hero-stats"><div><b>{t("رایگان و پولی","Free & Paid")}</b><small>{t("یک بازار، هزار ایده","One marketplace, endless ideas")}</small></div><div><b>{t("بررسی پیش از انتشار","Pre-publication Review")}</b><small>{t("کنترل کیفیت محصولات","Product quality control")}</small></div><div><b>{t("ویژه Minecraft","Made for Minecraft")}</b><small>Spigot · Paper · Purpur</small></div></div>
      </div>
      <div className="hero-art"><div className="cube cube-one">RP</div><div className="cube cube-two"><Package size={52}/></div></div>
    </section>

    <section className="trust-strip"><div><ShieldCheck/><span><b>{t("بررسی محصولات","Product Review")}</b><small>{t("قبل از انتشار عمومی","Before public release")}</small></span></div><div><UploadCloud/><span><b>{t("انتشار سازندگان","Creator Publishing")}</b><small>{t("با درخواست و تأیید","By application and approval")}</small></span></div><div><ShoppingBag/><span><b>{t("کتابخانه پلاگین","Plugin Library")}</b><small>{t("رایگان و پولی","Free & Paid")}</small></span></div></section>

    <section className="shop-section" id="shop">
      <div className="section-heading"><div><div className="eyebrow">{t("گشت‌وگذار در فروشگاه","EXPLORE MARKETPLACE")}</div><h2>{t("ویترین پلاگین‌ها","Plugin Marketplace")}</h2><p>{t("محصولات تأییدشده جامعه سازندگان","Approved products from the creator community")}</p></div><div className="shop-heading-actions"><button type="button" className="btn ghost small" onClick={() => setLanguage(language === "fa" ? "en" : "fa")}>{language === "fa" ? "Translate" : "ترجمه به فارسی"}</button><a className="btn outline small" href="/plugins">{t("مشاهده همه پلاگین‌ها","View All Plugins")}</a><a className="btn ghost small" href="/trending">{t("پلاگین‌های ترند","Trending Plugins")} ↗</a></div></div>
      <div className="filters"><button className={tab==="all"?"active":""} onClick={()=>setTab("all")}>{t("همه","All")}</button><button className={tab==="free"?"active":""} onClick={()=>setTab("free")}>{t("رایگان","Free")}</button><button className={tab==="paid"?"active":""} onClick={()=>setTab("paid")}>{t("پولی","Paid")}</button></div>
      {!configured ? <div className="empty-state"><ShieldCheck/><h3>{t("محصولی برای نمایش وجود ندارد","No Products to Display")}</h3><p>{t("هنوز پلاگین تأییدشده‌ای در فروشگاه ثبت نشده است.","No approved plugins have been listed yet.")}</p></div> :
      visibleProducts.length ? <div className="product-grid">{[...visibleProducts].sort((a,b)=>(b.download_count ?? 0)-(a.download_count ?? 0)).slice(0,5).map(p=><article className="product-card" key={p.id} role="link" tabIndex={0} onClick={() => window.location.href = `/plugin/${p.id}`} onKeyDown={e => { if (e.key === "Enter") window.location.href = `/plugin/${p.id}`; }}>
        <div className="product-icon">{p.icon_url ? <img src={p.icon_url} alt=""/> : <Package size={30}/>}<span>{p.is_free?"FREE":"PREMIUM"}</span></div>
        <div className="product-meta"><span>{p.category}</span><span>{p.platform.join(" / ")}</span></div>
        <h3>{p.name}</h3><p>{p.description}</p>
        <div className="product-bottom"><div><small>{t("نسخه ", "Version ")}{p.version}</small><b>{p.is_free ? t("رایگان", "Free") : money(p.price, language)}</b></div><span className="mc-version">MC {p.minecraft_versions.join(", ")}</span></div>
      </article>)}</div> : <div className="empty-state"><Package/><h3>{t("هنوز محصول تأییدشده‌ای وجود ندارد","No Approved Products Yet")}</h3><p>{t("اولین پلاگین واقعی را صاحب سایت اضافه می‌کند. محصولات نمونه‌ای در این نسخه قرار نداده‌ایم.","The site owner will add the first real plugin. No sample products are included in this release.")}</p></div>}
    </section>

    <section className="sell-section" id="sell"><div><div className="eyebrow">{t("برای توسعه‌دهندگان","FOR DEVELOPERS")}</div><h2>{t("پلاگینت رو به جامعه معرفی کن.","Showcase Your Plugin to the Community.")}</h2><p>{t("برای انتشار محصول، درخواست فروشندگی ثبت کن. پس از تأیید، می‌توانی پلاگین رایگان یا پولی ارسال کنی. تمام ارسال‌ها پیش از انتشار بررسی می‌شوند.","Apply to become a seller. Once approved, you can submit free or paid plugins. All submissions are reviewed before publication.")}</p><button className="btn primary" onClick={applySeller}>{t("ثبت درخواست فروشندگی", "Apply to Become a Seller")}</button></div><div className="sell-steps"><div><b>01</b><span>{t("ثبت درخواست","Apply")}</span></div><div><b>02</b><span>{t("بررسی مدیریت","Admin Review")}</span></div><div><b>03</b><span>{t("ارسال پلاگین","Submit Plugin")}</span></div><div><b>04</b><span>{t("انتشار پس از تأیید","Publish After Approval")}</span></div></div></section>

    <footer><a className="brand" href="#"><span className="brand-mark">RP</span><span>RPCRAFT <b>SHOP</b><small>{t("ساخته‌شده برای جامعه ماینکرفت","Built for the Minecraft Community")}</small></span></a><span>© {new Date().getFullYear()} RPCRAFT SHOP</span><a href="https://t.me/rpcraft_team" target="_blank" rel="noreferrer">{t("پشتیبانی تلگرام","Telegram Support")}</a></footer>

    {notice && <div className="toast" role="status"><CheckCircle2 size={18}/>{notice}<button onClick={()=>setNotice("")}><X size={16}/></button></div>}

    {authOpen && <div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setAuthOpen(false)}><X/></button><div className="eyebrow">{t("حساب کاربری RPCRAFT","YOUR RPCRAFT ACCOUNT")}</div><h2>{forgotMode==="request"?t("بازیابی رمز عبور","Password Recovery"):forgotMode==="reset"?t("تنظیم رمز جدید","Set New Password"):emailVerification?t("تأیید ایمیل","Verify Email"):authMode==="signup"?t("ساخت حساب کاربری","Create Account"):t("ورود به حساب","Sign In")}</h2>{!emailVerification && !forgotMode && <div className="auth-switch"><button className={authMode==="signup"?"selected":""} onClick={()=>{setAuthMode("signup");}}>{t("ثبت‌نام","Sign Up")}</button><button className={authMode==="login"?"selected":""} onClick={()=>{setAuthMode("login");}}>{t("ورود","Sign In")}</button></div>}<form onSubmit={submitAuth}>
      {forgotMode ? <>
        {forgotMode === "request" ? <>
          <label>{t("ایمیل حساب","Account Email")}<input required type="email" value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/></label>
        </> : <>
          <label>{t("کد شش‌رقمی بازیابی","6-Digit Recovery Code")}<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={resetCode} onChange={e=>setResetCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="123456"/></label>
          <label>{t("رمز عبور جدید","New Password")}<input required type="password" minLength={8} maxLength={128} pattern="[A-Za-z0-9@]{8,128}" value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/></label>
        </>}
      </> : emailVerification ? <>
        <label>{t("کد شش‌رقمی ایمیل","6-Digit Email Code")}<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={verificationCode} onChange={e=>setVerificationCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="123456"/></label>
      </> : <>
        {authMode==="signup" && <>
          <label>{t("نام کاربری","Username")}<input required value={auth.username} onChange={e=>setAuth({...auth,username:e.target.value})} minLength={3} maxLength={24} pattern="[A-Za-z0-9]{3,24}" autoCapitalize="none" autoCorrect="off"/>{auth.username && !/^[A-Za-z0-9]{3,24}$/.test(auth.username) && <small className="form-hint">{t("فقط حروف انگلیسی و اعداد، بین ۳ تا ۲۴ کاراکتر مجاز است.","Use 3–24 English letters and numbers only.")}</small>}</label>
          {auth.username.trim().toLowerCase()==="rpcraft" && <label>{t("کلید راه‌اندازی Owner","Owner Setup Key")}<input required type="password" autoComplete="off" value={ownerSetupToken} onChange={e=>setOwnerSetupToken(e.target.value)}/></label>}
          <label>{t("شماره موبایل","Phone Number")}<input required type="tel" value={auth.phone} onChange={e=>setAuth({...auth,phone:e.target.value})} placeholder={t("۰۹xxxxxxxxx","09xxxxxxxxx")}/></label>
        </>}
        {authMode==="signup" ? <label>{t("ایمیل","Email")}<input required type="email" value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/></label> : <label>{t("نام کاربری","Username")}<input required value={auth.username} onChange={e=>setAuth({...auth,username:e.target.value})}/></label>}
        <label>{t("رمز عبور","Password")}<input required type="password" minLength={authMode==="signup"?8:1} maxLength={128} pattern={authMode==="signup" ? "[A-Za-z0-9@]{8,128}" : undefined} value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/></label>
        {authMode==="signup" && <div className="password-strength"><div className="flex justify-between"><small>{t("قدرت رمز عبور","Password Strength")}</small><small>{getPasswordStrength(auth.password)}/100</small></div><div style={{height:6,background:"rgba(255,255,255,.12)",borderRadius:99,overflow:"hidden",marginTop:6}}><div style={{height:"100%",width:`${getPasswordStrength(auth.password)}%`,background:getPasswordStrength(auth.password)<40?"#ef4444":getPasswordStrength(auth.password)<75?"#eab308":"#22c55e",transition:"width .2s"}}/></div><small className="form-hint">{t("فقط حروف انگلیسی، اعداد و @ مجاز هستند؛ حداقل ۸ کاراکتر.","Only English letters, numbers, and @ are allowed; at least 8 characters.")}</small></div>}
        {authMode==="signup" && <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{position:"absolute",width:1,height:1,opacity:0,pointerEvents:"none"}}/>}
        {authMode==="signup" && <label className="captcha-note"><input type="checkbox" checked={termsAccepted} onChange={e=>setTermsAccepted(e.target.checked)}/> {t("با ساخت حساب، ","By creating an account, ")}<a href="/terms" target="_blank" rel="noreferrer">{t("قوانین و شرایط استفاده از سایت","Terms of Service")}</a>{t(" را می‌پذیرم."," you agree to the website Terms of Service.")}</label>}
      </>}
      <button className="btn primary full" disabled={busy || !configured || (authMode==="signup" && !emailVerification && !forgotMode && !termsAccepted) || (emailVerification && verificationCode.length!==6) || (forgotMode==="reset" && resetCode.length!==6)}>
        {busy?t("لطفاً صبر کن...","Please wait..."):forgotMode==="request"?t("ارسال کد بازیابی","Send Recovery Code"):forgotMode==="reset"?t("تغییر رمز عبور","Change Password"):emailVerification?t("تأیید ایمیل","Verify Email"):authMode==="signup"?t("ایجاد حساب","Create Account"):t("ورود","Sign In")}
      </button>
      {!emailVerification && !forgotMode && authMode==="login" && <small className="form-hint">{t("برای بازیابی رمز عبور با پشتیبانی RPCRAFT تماس بگیر.","To recover your password, contact RPCRAFT support.")}</small>}
      {forgotMode && <button type="button" className="text-link" onClick={()=>{setForgotMode(false);setResetCode("");setNotice("");}}>{t("بازگشت به ورود","Back to Sign In")}</button>}
    </form></div></div>}

    {panel!=="none" && <div className="modal-backdrop" onClick={()=>setPanel("none")}><div className="modal wide" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setPanel("none")}><X/></button>
      {panel==="premium" && <>
        <div className="eyebrow">{t("عضویت در RPCRAFT","RPCRAFT MEMBERSHIP")}</div>
        <h2>{t("انتخاب پلن اشتراک","Choose Your Membership")}</h2>
        <div className="premium-plans">
          <section className="premium-plan">
            <h3>STANDARD</h3>
            <strong>{t("رایگان","Free")}</strong>
            <p>{t("۴ آپلود پلاگین در هر ۷ روز","4 plugin uploads per 7 days")}</p>
            <p>{t("۲ تصویر RP AI در روز","2 RP AI images per day")}</p>
            <p>{t("۱۵ پرسش متوالی؛ سپس ۲۰ دقیقه وقفه","15 consecutive questions, then a 20-minute cooldown")}</p>
            <p>{t("فقط انتشار پلاگین رایگان","Free plugins only")}</p>
            <p>{t("بدون امکان آپلود آواتار","No profile picture uploads")}</p>
            <span className="plan-current">{t("پلن پایه","Basic plan")}</span>
          </section>
          <section className="premium-plan premium-plan-featured">
            <h3>◆ PREMIUM</h3>
            <strong>{t("۲۰۰٬۰۰۰ تومان","200,000 Toman")}<small>{t(" / ماه"," / month")}</small></strong>
            <p>{t("۱۰ آپلود پلاگین در هر ۷ روز","10 plugin uploads per 7 days")}</p>
            <p>{t("۳۰ تصویر RP AI در روز","30 RP AI images per day")}</p>
            <p>{t("۱۰۰ پرسش متوالی؛ سپس ۲۰ دقیقه وقفه","100 consecutive questions, then a 20-minute cooldown")}</p>
            <p>{t("انتشار پلاگین پولی و رایگان","Paid and free plugin publishing")}</p>
            <p>{t("آپلود آواتار و نشان الماس آبی","Profile picture uploads and blue diamond badge")}</p>
            <button className="premium-buy-button" onClick={()=>{setSelectedPurchaseTier("premium");setPremiumPurchaseOpen(true);}}>🛒 {t("خرید اشتراک Premium","Purchase Premium")}</button>
          </section>
          <section className="premium-plan">
            <h3>💎 PREMIUM+</h3>
            <strong>{t("۵۰۰٬۰۰۰ تومان","500,000 Toman")}<small>{t(" / ماه"," / month")}</small></strong>
            <p>{t("۱۵ آپلود پلاگین در هر ۷ روز","15 plugin uploads per 7 days")}</p>
            <p>{t("۲۰۰ تصویر RP AI در روز","200 RP AI images per day")}</p>
            <p>{t("چت RP AI بدون محدودیت تعداد پرسش","Unlimited RP AI questions")}</p>
            <p>{t("انتشار پلاگین پولی و رایگان","Paid and free plugin publishing")}</p>
            <p>{t("آپلود آواتار و نشان الماس سبز","Profile picture uploads and green diamond badge")}</p>
            <button className="premium-buy-button" onClick={()=>{setSelectedPurchaseTier("premium_plus");setPremiumPurchaseOpen(true);}}>💎 {t("خرید اشتراک Premium+","Purchase Premium+")}</button>
          </section>
        </div>
        <p className="form-hint">{t("فعال‌سازی اشتراک پس از هماهنگی و تأیید پرداخت توسط فروشنده انجام می‌شود.","Membership is activated after contacting the seller and confirming payment.")}</p>
        {premiumPurchaseOpen && <div className="premium-purchase-overlay" onClick={()=>setPremiumPurchaseOpen(false)}>
          <div className="premium-purchase-panel" onClick={e=>e.stopPropagation()}>
            <button className="close" onClick={()=>setPremiumPurchaseOpen(false)}><X/></button>
            <div className="eyebrow">{selectedPurchaseTier === "premium_plus" ? "💎 PREMIUM+ UPGRADE" : "◆ PREMIUM UPGRADE"}</div>
            <h2>{selectedPurchaseTier === "premium_plus" ? t("خرید اشتراک Premium+","Purchase Premium+") : t("خرید اشتراک Premium","Purchase Premium")}</h2>
            <strong>{selectedPurchaseTier === "premium_plus" ? t("۵۰۰٬۰۰۰ تومان برای یک ماه","500,000 Toman for one month") : t("۲۰۰٬۰۰۰ تومان برای یک ماه","200,000 Toman for one month")}</strong>
            <p>{t("برای هماهنگی خرید، از طریق یکی از راه‌های زیر با فروشنده تماس بگیرید:","Contact the seller through one of the following channels:")}</p>
            <a className="premium-contact telegram" href="https://t.me/PR_SPEED" target="_blank" rel="noreferrer">Telegram · @PR_SPEED</a>
            <a className="premium-contact rubika" href="https://rubika.ir/PR_SPEED" target="_blank" rel="noreferrer">Rubika · @PR_SPEED</a>
          </div>
        </div>}
      </>}
      {panel==="products" && <>
        <div className="eyebrow">{t("استودیوی سازندگان","CREATOR STUDIO")}</div><h2>{t("محصولات من","My Products")}</h2>
        {myProducts.length ? <div className="settings-list">{myProducts.map(product => <div key={product.id}>
          <b>{product.name} — {t("نسخه ","Version ")}{product.version}</b>
          <span>{t("وضعیت: ","Status: ")}{product.status === "approved" ? t("تأیید و منتشرشده","Approved & Published") : product.status === "pending" ? t("در انتظار بررسی","Pending Review") : product.status === "rejected" ? t("ردشده","Rejected") : product.status}</span>
          {product.status === "rejected" && <>
            <p>{t("دلیل رد: ","Rejection reason: ")}{product.rejection_reason || t("دلیل مشخصی ثبت نشده است.","No reason provided.")}</p>
            <button className="btn primary small" disabled={busy} onClick={() => resubmitProduct(product)}>{t("ارسال مجدد برای بررسی","Resubmit for Review")}</button>
          </>}
        </div>)}</div> : <p className="form-hint">{t("هنوز پلاگینی ثبت نکرده‌ای.","You have not submitted any plugins yet.")}</p>}
        <button className="btn outline" onClick={() => setPanel("none")}>{t("بستن","Close")}</button>
      </>}
      {panel==="upload" && <><div className="eyebrow">{t("استودیوی سازندگان","CREATOR STUDIO")}</div><h2>{t("ثبت پلاگین جدید","Submit a New Plugin")}</h2>
      <div className="upload-progress"><div className="upload-progress-track"><div style={{width:`${(uploadStep+1)*33.333}%`}}/></div><div className="upload-steps"><span className={uploadStep>=0?"active":""}>{t("۱. مشخصات","1. Details")}</span><span className={uploadStep>=1?"active":""}>{t("۲. نسخه و قیمت","2. Version & Price")}</span><span className={uploadStep>=2?"active":""}>{t("۳. فایل پلاگین","3. Plugin File")}</span></div></div>
      <form className="form-grid" onSubmit={submitProduct}>
      {uploadStep===0 && <><label>{t("نام پلاگین","Plugin Name")}<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder={t("نام پلاگین","Plugin Name")}/></label><label>{t("دسته‌بندی","Category")}<input required value={form.category} onChange={e=>setForm({...form,category:e.target.value})} placeholder={t("مثلاً ابزار، اقتصاد، مدیریت","e.g. Tools, Economy, Management")}/></label><label className="span-two">{t("توضیحات کامل پلاگین","Full Plugin Description")}<textarea required rows={5} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder={t("امکانات و ویژگی‌های پلاگین را توضیح بده...","Describe the plugin features and functionality...")}/></label><button type="button" className="btn primary span-two" onClick={()=>{if(!form.name.trim()||!form.category.trim()||!form.description.trim()){setNotice(t("لطفاً تمام مشخصات این مرحله را تکمیل کن.","Please complete all fields in this step."));return;}setNotice("");setUploadStep(1);}}>{t("مرحله بعدی","Next Step")}</button></>}
      {uploadStep===1 && <><label>{t("نسخه پلاگین","Plugin Version")}<input required value={form.version} onChange={e=>setForm({...form,version:e.target.value})} placeholder="1.0.0"/></label><div className="span-two"><label>{t("نسخه‌های ماینکرفت","Minecraft Versions")}</label><div className="upload-multi-select">{["1.20","1.20.1","1.20.2","1.20.3","1.20.4","1.20.5","1.20.6","1.21","1.21.1","1.21.2","1.21.3","1.21.4","1.21.5","1.21.6","1.21.7","1.21.8","1.21.9","1.21.10","1.21.11"].map(v=><label key={v} className="upload-choice"><input type="checkbox" checked={form.mc.split(",").includes(v)} onChange={e=>setForm({...form,mc:e.target.checked?[...form.mc.split(",").filter(Boolean),v].join(","):form.mc.split(",").filter(x=>x!==v).join(",")})}/>{v}</label>)}</div></div><div className="span-two"><label>{t("پلتفرم‌های پشتیبانی‌شده","Supported Platforms")}</label><div className="upload-platform-select">{["Paper","Spigot","Purpur","Bukkit"].map(v=><label key={v} className="upload-choice"><input type="checkbox" checked={form.platform.split(",").includes(v)} onChange={e=>setForm({...form,platform:e.target.checked?[...form.platform.split(",").filter(Boolean),v].join(","):form.platform.split(",").filter(x=>x!==v).join(",")})}/>{v}</label>)}</div></div><div className="span-two upload-actions"><button type="button" className="btn outline" onClick={()=>setUploadStep(0)}>{t("مرحله قبل","Previous Step")}</button><button type="button" className="btn primary" onClick={()=>{if(!form.version.trim()||!form.mc.split(",").filter(Boolean).length||!form.platform.split(",").filter(Boolean).length){setNotice(t("نسخه ماینکرفت، حداقل یک پلتفرم و قیمت معتبر را انتخاب کن.","Select at least one Minecraft version and platform, and enter a valid price."));return;}setNotice("");setUploadStep(2);}}>{t("مرحله بعدی","Next Step")}</button></div></>}
      {uploadStep===2 && <><div className="span-two upload-paid-panel"><label className="paid-toggle"><input type="checkbox" checked={form.free} onChange={e=>setForm({...form,free:e.target.checked})}/><span className="paid-cart" aria-hidden="true">🛒</span><span>{form.free?t("پلاگین رایگان است","This is a free plugin"):t("پلاگین پولی است","This is a paid plugin")}</span></label>{!form.free&&<label>{t("قیمت به تومان","Price in Toman")}<input type="number" min="1000" required value={form.price} onChange={e=>setForm({...form,price:e.target.value})}/></label>}</div><div className="span-two upload-file-panel"><UploadCloud size={34}/><b>{t("آیکون اختصاصی پلاگین (اختیاری)","Custom Plugin Icon (Optional)")}</b><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>setForm({...form,iconFile:e.target.files?.[0]||null})}/>{form.iconFile&&<small>{t("آیکون: ","Icon: ")}{form.iconFile.name}</small>}<b>{t("فایل اصلی پلاگین را انتخاب کن","Select the Main Plugin File")}</b><p>{t("فقط فایل JAR با حداکثر حجم ۱۰۰ مگابایت","JAR files only, up to 100 MB")}</p><input type="file" accept=".jar,application/java-archive" required onChange={e=>setForm({...form,file:e.target.files?.[0]||null})}/>{form.file&&<small>{t("فایل انتخاب‌شده: ","Selected file: ")}{form.file.name}</small>}</div><div className="span-two upload-actions"><button type="button" className="btn outline" onClick={()=>setUploadStep(1)}>{t("مرحله قبل","Previous Step")}</button><button type="submit" className="btn primary" disabled={busy||!form.file}>{busy?t("در حال ارسال...","Uploading..."):t("ارسال برای بررسی","Submit for Review")}</button></div></>}
      </form></>}
      {panel==="profile" && <><div className="eyebrow">{t("حساب کاربری","ACCOUNT")}</div><h2>{t("تنظیمات پروفایل","Profile Settings")}</h2><div className="profile-settings-card"><div className="profile-avatar">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full rounded-full object-cover"/> : (profile?.username || "U").slice(0,1).toUpperCase()}</div><div><b>{profile?.username}</b><p className="form-hint">{t("عکس و اطلاعات حساب خود را از این قسمت مدیریت کن.","Manage your account picture and information here.")}</p></div></div><form className="form-grid" onSubmit={saveProfile}><label>{t("نام کاربری","Username")}<input required minLength={3} maxLength={24} pattern="[A-Za-z0-9]+" value={profileForm.username} onChange={e=>setProfileForm({...profileForm,username:e.target.value})}/><small className="form-hint">{t("۳ تا ۲۴ حرف انگلیسی یا عدد؛ بدون فاصله","3–24 English letters or numbers; no spaces")}</small></label><label>{t("شماره تلفن همراه","Phone Number")}<input required type="tel" value={profileForm.phone} onChange={e=>setProfileForm({...profileForm,phone:e.target.value})} placeholder="+989123456789"/><small className="form-hint">{t("همراه با کد کشور وارد کن.","Include your country code.")}</small></label><label className="span-two">{t("عکس پروفایل جدید","New Profile Picture")}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>setAvatarFile(e.target.files?.[0] || null)}/><small className="form-hint">{t("PNG، JPG، GIF یا WebP؛ حداکثر ۵ مگابایت","PNG, JPG, GIF or WebP; maximum 5 MB")}</small></label>{avatarFile && <p className="form-hint span-two">{avatarFile.name} · {(avatarFile.size/1024/1024).toFixed(2)} MB</p>}<div className="span-two upload-actions"><button type="button" className="btn outline" onClick={()=>setPanel("none")}>{t("بازگشت","Back")}</button><button type="submit" className="btn primary" disabled={busy}>{busy?t("در حال ذخیره...","Saving..."):t("ذخیره تغییرات پروفایل","Save Profile Changes")}</button></div></form></>}
      {panel==="settings" && <><div className="eyebrow">{t("بخش خصوصی مالک","PRIVATE OWNER AREA")}</div><h2>{t("تنظیمات مالک سایت","Site Owner Settings")}</h2><div className="owner-warning"><ShieldCheck/> {t("این بخش فقط برای حساب Owner قابل ویرایش است.","Only the Owner account can edit this section.")}</div>{settingsLoading ? <p className="form-hint">{t("در حال دریافت تنظیمات...","Loading settings...")}</p> : <form className="form-grid" onSubmit={e=>{e.preventDefault();saveSiteSettings();}}><label className="span-two">{t("نام فروشگاه","Store Name")}<input required maxLength={100} value={siteSettings.site_name} onChange={e=>setSiteSettings({...siteSettings,site_name:e.target.value})}/></label><label className="span-two">{t("توضیحات فروشگاه","Store Description")}<textarea rows={3} maxLength={500} value={siteSettings.site_description} onChange={e=>setSiteSettings({...siteSettings,site_description:e.target.value})}/></label><label className="span-two">{t("لینک تلگرام پشتیبانی","Support Telegram Link")}<input type="url" value={siteSettings.support_telegram} onChange={e=>setSiteSettings({...siteSettings,support_telegram:e.target.value})} placeholder="https://t.me/rpcraft_team"/></label><label className="check-label span-two"><input type="checkbox" checked={siteSettings.maintenance_mode} onChange={e=>setSiteSettings({...siteSettings,maintenance_mode:e.target.checked})}/> {t("فعال‌سازی حالت تعمیرات سایت","Enable Maintenance Mode")}</label><p className="form-hint span-two">{t("در حالت تعمیرات فقط Owner و Admin به سایت دسترسی دارند.","During maintenance, only Owner and Admin can access the site.")}</p><button className="btn primary span-two" type="submit" disabled={busy}>{busy?t("در حال ذخیره...","Saving..."):t("ذخیره تنظیمات","Save Settings")}</button></form>}</>}
      {panel==="admin" && <><div className="eyebrow">{t("مرکز کنترل RPCRAFT","RPCRAFT CONTROL CENTER")}</div><h2>{profile?.role==="owner"?t("پنل اختصاصی Owner","Owner Control Panel"):t("پنل مدیریت","Admin Panel")}</h2>
        {adminSection==="overview" && <div className="admin-overview-grid"><div><strong>{pendingProducts.length}</strong><span>{t("پلاگین در انتظار بررسی","Plugins awaiting review")}</span></div><div><strong>{sellerApplications.length}</strong><span>{t("درخواست فروشندگی","Seller applications")}</span></div><div><strong>{reports.length}</strong><span>{t("گزارش باز","Open reports")}</span></div><div><strong>{notifications.filter(item=>!item.is_read).length}</strong><span>{t("اعلان خوانده‌نشده","Unread notifications")}</span></div></div>}
        <div className="admin-section-nav">
          {[
            ["overview",t("نمای کلی","Overview")],
            ["notifications",t("اعلان‌ها","Notifications")],
            ["products",t("بررسی پلاگین‌ها","Plugin Review")],
            ["sellers",t("درخواست‌های فروشندگی","Seller Applications")],
            ["reports",t("گزارش‌ها","Reports")],
            ...(profile?.role==="owner" ? [["users",t("مدیریت کاربران","User Management")],["admins",t("مدیران و مجوزها","Admins & Permissions")]] : []),
            ...((profile?.role==="owner" || myPermissions.can_manage_users) ? [["resets",t("بازیابی رمز","Password Resets")]] : [])
          ].map(([key,label])=><button key={key} type="button" className={adminSection===key?"active":""} onClick={()=>setAdminSection(key)}>{label}</button>)}
        </div>
        {adminSection==="notifications" && <>
        <h3>{t("اعلان‌ها (","Notifications (")}{notifications.filter(item => !item.is_read).length} {t("خوانده‌نشده","unread")})</h3>
        {notifications.length ? <div className="settings-list">{notifications.map(item=><div key={item.id}>
          <b>{item.title}</b><span>{item.message}</span><small>{item.created_at}</small>
          {item.type === "maintenance_request" && profile?.role === "owner" && !item.is_read ? <div className="upload-actions"><button className="btn primary small" disabled={busy} onClick={()=>decideMaintenance(item.id,"approve")}><CheckCircle2 size={16}/> {t("تأیید و فعال‌سازی","Approve & Enable")}</button><button className="btn outline small" disabled={busy} onClick={()=>decideMaintenance(item.id,"reject")}><X size={16}/> {t("رد درخواست","Reject")}</button></div> : !item.is_read && <button className="btn outline small" onClick={()=>markNotificationRead(item.id)}>{t("علامت‌گذاری به‌عنوان خوانده‌شده","Mark as Read")}</button>}
          {item.target_type === "password_reset" && <span>{t("شناسه درخواست بازیابی: ","Password Reset Request ID: ")}{item.target_id}</span>}
        </div>)}</div> : <p className="form-hint">{t("اعلانی وجود ندارد.","No notifications.")}</p>}
        </>}
        {adminSection==="resets" && (profile?.role==="owner" || (profile?.role==="admin" && myPermissions.can_manage_users)) && <>
          <h3>{t("درخواست‌های بازیابی رمز عبور (","Password Reset Requests (")}{resetRequests.length})</h3>
          {resetRequests.length ? <div className="settings-list">{resetRequests.map(item=><div key={item.id}>
            <b>{item.username} — {item.email}</b><span>{t("تاریخ درخواست: ","Request Date: ")}{item.created_at}</span>
            <button className="btn primary small" disabled={busy} onClick={()=>issueResetCode(item.id)}>{t("ساخت کد و نمایش برای ارسال ایمیل","Generate Code for Email")}</button>
          </div>)}</div> : <p className="form-hint">{t("درخواست بازیابی در انتظاری وجود ندارد.","No pending password reset requests.")}</p>}
        </>}
        {adminSection==="admins" && profile?.role==="owner" ? <><div className="owner-warning"><ShieldCheck/> {t("مدیریت حساب‌ها و سطح دسترسی مدیران فقط در اختیار Owner است.","Only the Owner can manage accounts and administrator permissions.")}</div><h3>{t("مدیران فعال (","Active Admins (")}{adminUsers.length})</h3>
          {adminUsers.length ? <div className="settings-list">{adminUsers.filter(u=>(u.username+" "+u.id).toLowerCase().includes(ownerUserSearch.toLowerCase())).map(admin=><div key={admin.id}><b>{admin.username} {admin.role === "admin" ? "🔴 Admin" : ""} {admin.is_premium === 1 ? (admin.subscription_tier === "premium_plus" ? "💎 Premium+" : "◆ Premium") : ""}</b><span>{t("شناسه: ","ID: ")}{admin.id}</span><select className="btn outline small" disabled={busy} value={admin.subscription_tier || (admin.is_premium === 1 ? "premium" : "standard")} onChange={e=>setUserSubscription(admin, e.target.value as "standard" | "premium" | "premium_plus")}><option value="standard">Standard</option><option value="premium">◆ Premium</option><option value="premium_plus">💎 Premium+</option></select><button className="btn outline small" onClick={()=>loadAdminPermissions(admin.id)}>{t("تنظیم مجوزها","Manage Permissions")}</button><button className="btn outline small" disabled={busy} onClick={()=>demoteAdmin(admin.id)}>{t("لغو دسترسی Admin","Remove Admin Access")}</button></div>)}</div> : <p className="form-hint">{t("هنوز مدیری اضافه نشده است.","No administrators have been added yet.")}</p>}
          {selectedAdmin && <div className="settings-list"><h3>{t("مجوزهای مدیر انتخاب‌شده","Selected Admin Permissions")}</h3>
            <label><input type="checkbox" checked={adminPermissions.can_review_products} onChange={e=>setAdminPermissions({...adminPermissions,can_review_products:e.target.checked})}/> {t("بررسی و تأیید پلاگین‌ها","Review and Approve Plugins")}</label>
            <label><input type="checkbox" checked={adminPermissions.can_review_sellers} onChange={e=>setAdminPermissions({...adminPermissions,can_review_sellers:e.target.checked})}/> {t("بررسی درخواست فروشندگی","Review Seller Applications")}</label>
            <label><input type="checkbox" checked={adminPermissions.can_handle_reports} onChange={e=>setAdminPermissions({...adminPermissions,can_handle_reports:e.target.checked})}/> {t("رسیدگی به گزارش‌ها","Handle Reports")}</label>
            <label><input type="checkbox" checked={adminPermissions.can_manage_users} onChange={e=>setAdminPermissions({...adminPermissions,can_manage_users:e.target.checked})}/> {t("مدیریت کاربران","Manage Users")}</label>
            <label><input type="checkbox" checked={adminPermissions.can_handle_tickets} onChange={e=>setAdminPermissions({...adminPermissions,can_handle_tickets:e.target.checked})}/> {t("رسیدگی به تیکت‌های پشتیبانی","Handle Support Tickets")}</label>
            <button className="btn primary small" disabled={busy} onClick={saveAdminPermissions}>{t("ذخیره مجوزها","Save Permissions")}</button>
          </div>}
          <h3>{t("فروشندگان (","Sellers (")}{sellerUsers.length})</h3>
          {sellerUsers.length ? <div className="settings-list">{sellerUsers.filter(u=>(u.username+" "+u.id).toLowerCase().includes(ownerUserSearch.toLowerCase())).map(seller=><div key={seller.id}><b>{seller.username} {seller.is_premium === 1 ? (seller.subscription_tier === "premium_plus" ? "💎 Premium+" : "◆ Premium") : ""}</b><span>{t("شناسه: ","ID: ")}{seller.id}</span><select className="btn outline small" disabled={busy} value={seller.subscription_tier || (seller.is_premium === 1 ? "premium" : "standard")} onChange={e=>setUserSubscription(seller, e.target.value as "standard" | "premium" | "premium_plus")}><option value="standard">Standard</option><option value="premium">◆ Premium</option><option value="premium_plus">💎 Premium+</option></select><button className="btn outline small" disabled={busy} onClick={async()=>{if(!confirm(t("دسترسی فروشندگی این کاربر لغو شود؟","Revoke this seller's access?")))return;try{await api("/api/owner/users",{method:"PATCH",body:JSON.stringify({userId:seller.id,role:"user"})});await loadSellerUsers();await loadOrdinaryUsers();setNotice(t("دسترسی فروشندگی لغو شد.","Seller access revoked."));}catch(e:any){setNotice(e.message);}}}>{t("لغو فروشندگی","Revoke Seller")}</button><button className="btn primary small" disabled={busy} onClick={()=>promoteAdmin(seller.id)}>{t("ارتقا به Admin","Promote to Admin")}</button></div>)}</div> : <p className="form-hint">{t("فروشنده‌ای برای نمایش وجود ندارد.","No sellers to display.")}</p>}
          <h3>{t("حساب‌های تعلیق‌شده (","Suspended Accounts (")}{suspendedUsers.length})</h3>
          {suspendedUsers.filter(u=>(u.username+" "+u.id).toLowerCase().includes(ownerUserSearch.toLowerCase())).length ? <div className="settings-list">{suspendedUsers.filter(u=>(u.username+" "+u.id).toLowerCase().includes(ownerUserSearch.toLowerCase())).map(user=><div key={user.id}><b>{user.username}</b><span>{t("شناسه: ","ID: ")}{user.id}</span><button className="btn primary small" disabled={busy} onClick={async()=>{try{await api("/api/owner/users",{method:"PATCH",body:JSON.stringify({userId:user.id,role:"user"})});await loadSuspendedUsers();await loadOrdinaryUsers();setNotice(t("حساب با موفقیت فعال شد.","Account successfully restored."));}catch(e:any){setNotice(e.message);}}}>{t("رفع تعلیق و فعال‌سازی","Restore Account")}</button></div>)}</div> : <p className="form-hint">{t("حساب تعلیق‌شده‌ای وجود ندارد.","No suspended accounts.")}</p>}
          <h3>{t("کاربران عادی (","Regular Users (")}{ordinaryUsers.length})</h3>
          {ordinaryUsers.length ? <div className="settings-list">{ordinaryUsers.filter(u=>(u.username+" "+u.id).toLowerCase().includes(ownerUserSearch.toLowerCase())).map(user=><div key={user.id}><b>{user.username} {user.is_premium === 1 ? (user.subscription_tier === "premium_plus" ? "💎 Premium+" : "◆ Premium") : ""}</b><span>{t("شناسه: ","ID: ")}{user.id}</span><select className="btn outline small" disabled={busy} value={user.subscription_tier || (user.is_premium === 1 ? "premium" : "standard")} onChange={e=>setUserSubscription(user, e.target.value as "standard" | "premium" | "premium_plus")}><option value="standard">Standard</option><option value="premium">◆ Premium</option><option value="premium_plus">💎 Premium+</option></select><button className="btn primary small" disabled={busy} onClick={()=>promoteAdmin(user.id)}>{t("ارتقا به Admin","Promote to Admin")}</button><button className="btn outline small" disabled={busy} onClick={async()=>{if(!confirm(t("این حساب تعلیق شود؟","Suspend this account?")))return;try{await api("/api/owner/users",{method:"PATCH",body:JSON.stringify({userId:user.id,role:"suspended"})});await loadOrdinaryUsers();setNotice(t("حساب تعلیق شد.","Account suspended."));}catch(e:any){setNotice(e.message);}}}>{t("تعلیق حساب","Suspend Account")}</button></div>)}</div> : <p className="form-hint">{t("کاربر عادی برای نمایش وجود ندارد.","No regular users to display.")}</p>}
        </> : null}
        {adminSection==="products" && (profile?.role==="owner" || profile?.role==="admin") && <>
          <h3>{t("محصولات در انتظار بررسی (","Products Awaiting Review (")}{pendingProducts.length})</h3>
          {pendingProducts.length ? <div className="settings-list">{pendingProducts.map(product=><div key={product.id}>
            <b>{product.name} — {t("نسخه ","Version ")}{product.version}</b>
            <span>{product.description}</span>
            <span>{t("پلتفرم: ","Platform: ")}{product.platform.join(" / ")} | {t("سازنده: ","Creator: ")}{product.author_id}</span>
            <div className="top-actions">
              <button className="btn primary small" disabled={busy} onClick={()=>moderate(product.id,"approved")}>{t("تأیید و انتشار","Approve & Publish")}</button>
              <button className="btn outline small" disabled={busy} onClick={()=>moderate(product.id,"rejected")}>{t("رد محصول","Reject Product")}</button>
            </div>
          </div>)}</div> : <p className="form-hint">{t("محصولی در انتظار بررسی نیست یا دسترسی ","No products are awaiting review, or you do not have permission for ")}{t("بررسی محصولات","Product Review")}{t(" را نداری."," permission is required.")}</p>}
        </>}
        {adminSection==="sellers" && (profile?.role==="owner" || myPermissions.can_review_sellers) && <>
          <h3>{t("درخواست‌های فروشندگی (","Seller Applications (")}{sellerApplications.length})</h3>
          {sellerApplications.length ? <div className="settings-list">{sellerApplications.map(app=><div key={app.id}>
            <b>{t("درخواست فروشندگی","Seller Application")}</b><span>{t("شناسه کاربر: ","User ID: ")}{app.user_id}</span>
            <div className="top-actions">
              <button className="btn primary small" disabled={busy} onClick={()=>reviewSellerApplication(app.id,app.user_id,true)}>{t("تأیید","Approve")}</button>
              <button className="btn outline small" disabled={busy} onClick={()=>reviewSellerApplication(app.id,app.user_id,false)}>{t("رد درخواست","Reject Application")}</button>
            </div>
          </div>)}</div> : <p className="form-hint">{t("درخواست فروشندگی در انتظاری وجود ندارد.","No pending seller applications.")}</p>}
        </>}
        {adminSection==="reports" && (profile?.role==="owner" || myPermissions.can_handle_reports) && <>
          <h3>{t("گزارش‌های باز (","Open Reports (")}{reports.length})</h3>
          {reports.length ? <div className="settings-list">{reports.map(report=><div key={report.id}>
            <b>{t("گزارش #","Report #")}{report.id}</b>
            <span>{t("محصول: ","Product: ")}{report.product_id || t("نامشخص","Unknown")}</span>
            <p>{report.reason}</p>
            <div className="top-actions">
              <button className="btn primary small" disabled={busy} onClick={()=>updateReportStatus(report.id,"resolved")}>{t("حل‌شده","Resolved")}</button>
              <button className="btn outline small" disabled={busy} onClick={()=>updateReportStatus(report.id,"rejected")}>{t("رد گزارش","Reject Report")}</button>
            </div>
          </div>)}</div> : <p className="form-hint">{t("گزارش بازی وجود ندارد.","No open reports.")}</p>}
        </>}
        <button className="btn outline" onClick={()=>setPanel("none")}>{t("بستن","Close")}</button></>}
    </div></div>}
        {upgradeAnimationPhase && upgradeAnimationTier && <div className={`upgrade-cinematic ${upgradeAnimationPhase} ${upgradeAnimationTier}`} role="status" aria-live="polite">
        {upgradeAnimationPhase === "matrix" ? <>
          <div className="matrix-rain" aria-hidden="true">{Array.from({length:18},(_,i)=><span key={i}>01 ﾊ ﾐ ﾋ ﾘ ﾇ ﾎ ﾍ ﾗ ﾔ 0 1<br/>ﾂ ﾃ ﾄ ﾅ ﾆ ﾇ ﾈ ﾉ ﾊ ﾋ</span>)}</div>
          <div className="upgrade-hacker" aria-hidden="true"><div className="hacker-hood"><div className="hacker-mask"><i/><i/></div></div></div>
          <div className="upgrade-cinematic-title">SYSTEM UPGRADE</div>
          <p>INITIALIZING {upgradeAnimationTier === "premium_plus" ? "PREMIUM+" : "PREMIUM"}</p>
        </> : <div className="upgrade-burst-content">
          <div className="upgrade-burst-symbol">{upgradeAnimationTier === "premium_plus" ? "💎" : "◆"}</div>
          <h2>{upgradeAnimationTier === "premium_plus" ? "PREMIUM+ UNLOCKED" : "PREMIUM UNLOCKED"}</h2>
          <p>WELCOME TO THE NEXT LEVEL</p>
        </div>}
      </div>}
</main>;
}
