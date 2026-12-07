"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Package, Download, ArrowRight, ShieldCheck, Heart, Bookmark, UserPlus, Settings, Save, UploadCloud, Plus, X } from "lucide-react";

type Product = {
  id: string; name: string; description: string; price: number;
  is_free: boolean; version: string; minecraft_versions: string[];
  platform: string[]; category: string; icon_url: string | null;
  author_id: string; author_username?: string; download_count: number;
};
type Version = { id: string; version: string; changelog: string; created_at: string };

const money = (n: number, fa: boolean) =>
  new Intl.NumberFormat(fa ? "fa-IR" : "en-US").format(n) + (fa ? " تومان" : " Toman");

export default function PluginDetails() {
  const params = useParams();
  const id = String(params.id);
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const fa = language === "fa";
  const t = (f: string, e: string) => fa ? f : e;

  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
    document.cookie = `rpcraft-language=${initial}; path=/; max-age=31536000; samesite=lax`;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = fa ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language, fa]);
  const [product, setProduct] = useState<Product | null>(null);
  const [author, setAuthor] = useState("Creator");
  const [authorUsername, setAuthorUsername] = useState("");
  const [userId, setUserId] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [following, setFollowing] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editPrice, setEditPrice] = useState("0");
  const [editFree, setEditFree] = useState(true);
  const [newVersion, setNewVersion] = useState("");
  const [changelog, setChangelog] = useState("");
  const [versionFile, setVersionFile] = useState<File | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const response = await fetch(`/api/products/${encodeURIComponent(id)}`, {
          credentials: "same-origin"
        });
        const result: any = await response.json();

        if (!response.ok || !result.product) {
          throw new Error(result.error || "Plugin not found.");
        }
        if (!active) return;

        const item = result.product as Product;
        setProduct(item);
        setEditName(item.name);
        setEditDescription(item.description || "");
        setEditCategory(item.category || "");
        setEditPrice(String(item.price || 0));
        setEditFree(item.is_free);
        setAuthor(item.author_username || "Creator");
        setAuthorUsername(item.author_username || "");
        setUserId(result.userId || "");
        setIsOwner(Boolean(result.isOwner));
        setLiked(Boolean(result.liked));
        setSaved(Boolean(result.saved));
        setFollowing(Boolean(result.following));
        setLikeCount(Number(result.likeCount || 0));
        setVersions((result.versions || []) as Version[]);
      } catch {
        if (active) {
          setNotice("PLUGIN_LOAD_ERROR");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => { active = false; };
  }, [id]);

  async function downloadPlugin() {
    if (!product?.id || !product.is_free) return;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(`/api/products/${encodeURIComponent(product.id)}/download`, {
        method: "POST",
        credentials: "same-origin"
      });
      const result: any = await response.json();
      if (!response.ok || !result.downloadUrl) {
        setNotice(result.error || t("ساخت لینک دانلود ناموفق بود. لطفاً دوباره تلاش کن.", "Could not create the download link. Please try again."));
        return;
      }
      setProduct(current => current ? {
        ...current,
        download_count: result.downloadCount ?? (current.download_count || 0) + 1
      } : current);
      window.location.assign(result.downloadUrl);
    } catch {
      setNotice(t("ارتباط با سرور برای آماده‌سازی دانلود ناموفق بود.", "Could not connect to the server to prepare the download."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleSocial(table: "plugin_likes" | "saved_plugins", active: boolean, setter: (v: boolean) => void) {
    if (!product) return;
    if (!userId) {
      setNotice(t("برای استفاده از این قابلیت ابتدا وارد حساب کاربری شو.", "Please sign in to use this feature."));
      return;
    }
    setBusy(true);
    try {
      const endpoint = `/api/products/${encodeURIComponent(product.id)}/${table === "plugin_likes" ? "like" : "save"}`;
      const response = await fetch(endpoint, {
        method: active ? "DELETE" : "POST",
        credentials: "same-origin"
      });
      const result: any = await response.json();
      if (!response.ok) {
        setNotice(result.error || t("عملیات انجام نشد.", "The operation could not be completed."));
      } else {
        setter(!active);
        if (table === "plugin_likes") setLikeCount(result.likes ?? likeCount + (active ? -1 : 1));
      }
    } catch {
      setNotice(t("ارتباط با سرور ناموفق بود.", "Server connection failed."));
    } finally {
      setBusy(false);
    }
  }

  async function toggleFollow() {
    if (!product) return;
    if (!userId) {
      setNotice(t("برای دنبال‌کردن سازنده ابتدا وارد حساب کاربری شو.", "Please sign in to follow this creator."));
      return;
    }
    if (isOwner || !authorUsername) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/creators/${encodeURIComponent(authorUsername)}/follow`, {
        method: following ? "DELETE" : "POST",
        credentials: "same-origin"
      });
      const result: any = await response.json();
      if (!response.ok) setNotice(result.error || t("عملیات دنبال‌کردن انجام نشد.", "Could not follow this creator."));
      else setFollowing(!following);
    } catch {
      setNotice(t("ارتباط با سرور ناموفق بود.", "Server connection failed."));
    } finally {
      setBusy(false);
    }
  }

  async function saveProductChanges() {
    if (!product || !isOwner) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/seller/products/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          name: editName.trim(),
          description: editDescription.trim(),
          category: editCategory.trim(),
          price: editFree ? 0 : Number(editPrice),
          isFree: editFree,
          version: product.version,
          minecraftVersions: product.minecraft_versions || [],
          platform: product.platform || []
        })
      });
      const result: any = await response.json();
      if (!response.ok) {
        setNotice(result.error || t("ذخیره تغییرات ناموفق بود.", "Could not save changes."));
        return;
      }
      setProduct({
        ...product,
        name: editName.trim(),
        description: editDescription.trim(),
        category: editCategory.trim(),
        price: editFree ? 0 : Number(editPrice),
        is_free: editFree
      });
      setEditOpen(false);
      setNotice(result.status === "pending"
        ? t("تغییرات ثبت شد و برای بررسی مدیر ارسال شد.", "Changes submitted for administrator review.")
        : t("اطلاعات پلاگین با موفقیت به‌روزرسانی شد.", "Plugin details updated successfully."));
    } catch {
      setNotice(t("ارتباط با سرور برای ذخیره تغییرات ناموفق بود.", "Could not connect to the server to save changes."));
    } finally {
      setBusy(false);
    }
  }

  async function publishVersion() {
    if (!product || !isOwner || !newVersion.trim() || !versionFile) {
      setNotice(t("نسخه جدید و فایل JAR را وارد کن.", "Enter the new version and select its JAR file."));
      return;
    }
    if (!versionFile.name.toLowerCase().endsWith(".jar") || versionFile.size > 100 * 1024 * 1024) {
      setNotice(t("فایل باید JAR و حداکثر ۱۰۰ مگابایت باشد.", "The file must be a JAR and no larger than 100 MB."));
      return;
    }

    setBusy(true);
    setNotice("");
    try {
      const form = new FormData();
      form.append("kind", "jar");
      form.append("productId", product.id);
      form.append("file", versionFile);

      const uploadResponse = await fetch("/api/storage/upload", {
        method: "POST",
        credentials: "same-origin",
        body: form
      });
      const uploadResult: any = await uploadResponse.json();
      if (!uploadResponse.ok || !uploadResult.fileKey) {
        setNotice(uploadResult.error || t("آپلود فایل نسخه جدید ناموفق بود.", "Failed to upload the new version file."));
        return;
      }

      const response = await fetch(`/api/seller/products/${encodeURIComponent(product.id)}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          version: newVersion.trim(),
          changelog: changelog.trim(),
          fileKey: uploadResult.fileKey
        })
      });
      const result: any = await response.json();
      if (!response.ok) {
        setNotice(result.error || t("ثبت نسخه انجام نشد.", "Could not publish the version."));
        return;
      }

      setProduct({ ...product, version: newVersion.trim() });
      setNotice(t("نسخه جدید با موفقیت منتشر شد.", "New version published successfully."));
      setVersionOpen(false);
      setNewVersion("");
      setChangelog("");
      setVersionFile(null);

      const historyResponse = await fetch(
        `/api/seller/products/${encodeURIComponent(product.id)}/versions`,
        { credentials: "same-origin" }
      );
      if (historyResponse.ok) {
        const history: any = await historyResponse.json();
        setVersions((history.versions || []) as Version[]);
      }
    } catch {
      setNotice(t("ارتباط با سرور برای انتشار نسخه ناموفق بود.", "Could not connect to the server to publish the version."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main dir={fa ? "rtl" : "ltr"} className="plugin-details"><p>{t("در حال دریافت اطلاعات پلاگین...", "Loading plugin details...")}</p></main>;
  if (!product) return <main dir={fa ? "rtl" : "ltr"} className="plugin-details"><div className="flex justify-between items-center gap-3"><Link href="/" className="btn outline"><ArrowRight size={18}/> {t("بازگشت به فروشگاه", "Back to Store")}</Link><button className="language-toggle" onClick={() => setLanguage(fa ? "en" : "fa")}>{fa ? "EN" : "FA"}</button></div><div className="empty-state"><Package/><h2>{t("پلاگین پیدا نشد", "Plugin Not Found")}</h2><p>{notice === "PLUGIN_LOAD_ERROR" ? t("پلاگین موردنظر پیدا نشد یا دریافت اطلاعات آن ناموفق بود.", "The requested plugin could not be found or its details could not be loaded.") : notice}</p></div></main>;

  return (
    <main dir={fa ? "rtl" : "ltr"} className="plugin-details">
      <div className="flex justify-between items-center gap-3"><Link href="/" className="btn outline"><ArrowRight size={18}/> {t("بازگشت به فروشگاه", "Back to Store")}</Link><button className="language-toggle" onClick={() => setLanguage(fa ? "en" : "fa")}>{fa ? "EN" : "FA"}</button></div>
      <section className="plugin-detail-card">
        <div className="plugin-detail-heading">
          <div className="plugin-detail-icon">{product.icon_url ? <img src={product.icon_url} alt={product.name}/> : <Package size={48}/>}</div>
          <div>
            <span className="plugin-detail-category">{product.category}</span>
            <h1>{product.name}</h1>
            <p>{t("ساخته‌شده توسط", "Created by")} <Link href={authorUsername ? `/profile/${encodeURIComponent(authorUsername)}` : "/"}><strong>{author}</strong></Link></p>
          </div>
        </div>

        <div className="plugin-detail-info">
          <div><small>{t("نسخه پلاگین", "Plugin Version")}</small><b>{product.version}</b></div>
          <div><small>{t("قیمت", "Price")}</small><b>{product.is_free ? t("رایگان", "Free") : money(product.price, fa)}</b></div>
          <div><small>{t("نوع انتشار", "Listing Type")}</small><b>{product.is_free ? "FREE" : "PREMIUM"}</b></div>
          <div><small>{t("تعداد دانلود", "Downloads")}</small><b>{new Intl.NumberFormat(fa ? "fa-IR" : "en-US").format(product.download_count || 0)}</b></div>
        </div>

        <div className="plugin-social-actions">
          <button className={liked ? "social-action active" : "social-action"} onClick={() => toggleSocial("plugin_likes", liked, setLiked)} disabled={busy}><Heart size={17} fill={liked ? "currentColor" : "none"}/> {t("پسندیدن", "Like")} <b>{new Intl.NumberFormat(fa ? "fa-IR" : "en-US").format(likeCount)}</b></button>
          <button className={saved ? "social-action active" : "social-action"} onClick={() => toggleSocial("saved_plugins", saved, setSaved)} disabled={busy}><Bookmark size={17} fill={saved ? "currentColor" : "none"}/>{saved ? t("ذخیره‌شده", "Saved") : t("ذخیره پلاگین", "Save Plugin")}</button>
          {!isOwner && <button className={following ? "social-action active" : "social-action"} onClick={toggleFollow} disabled={busy}><UserPlus size={17}/>{following ? t("دنبال می‌کنی", "Following") : t("دنبال‌کردن سازنده", "Follow Creator")}</button>}
        </div>

        {isOwner && <div className="owner-tools">
          <div><Settings size={18}/><strong>{t("مدیریت پلاگین شما", "Manage Your Plugin")}</strong></div>
          <button className="btn outline small" onClick={() => setEditOpen(!editOpen)}><Settings size={15}/> {t("ویرایش اطلاعات", "Edit Details")}</button>
          <button className="btn primary small" onClick={() => setVersionOpen(!versionOpen)}><UploadCloud size={15}/> {t("انتشار نسخه جدید", "Publish New Version")}</button>
        </div>}

        {editOpen && isOwner && <section className="plugin-owner-panel">
          <h2>{t("ویرایش اطلاعات پلاگین", "Edit Plugin Details")}</h2>
          <label>{t("نام پلاگین", "Plugin Name")}<input value={editName} onChange={e => setEditName(e.target.value)} /></label>
          <label>{t("دسته‌بندی", "Category")}<input value={editCategory} onChange={e => setEditCategory(e.target.value)} /></label>
          <label>{t("توضیحات", "Description")}<textarea value={editDescription} onChange={e => setEditDescription(e.target.value)} rows={5}/></label>
          <label className="owner-check"><input type="checkbox" checked={editFree} onChange={e => setEditFree(e.target.checked)}/> {t("این پلاگین رایگان است", "This plugin is free")}</label>
          {!editFree && <label>{t("قیمت به تومان", "Price in Toman")}<input type="number" min="0" value={editPrice} onChange={e => setEditPrice(e.target.value)}/></label>}
          <button className="btn primary" onClick={saveProductChanges} disabled={busy}><Save size={16}/> {t("ذخیره تغییرات", "Save Changes")}</button>
        </section>}

        {versionOpen && isOwner && <section className="plugin-owner-panel">
          <h2>{t("انتشار نسخه جدید", "Publish New Version")}</h2>
          <label>{t("شماره نسخه", "Version Number")}<input value={newVersion} onChange={e => setNewVersion(e.target.value)} placeholder={t("مثلاً 2.1.0", "e.g. 2.1.0")}/></label>
          <label>{t("تغییرات این نسخه", "Version Changelog")}<textarea value={changelog} onChange={e => setChangelog(e.target.value)} rows={4} placeholder={t("ویژگی‌های جدید و رفع مشکلات...", "New features and bug fixes...")}/></label>
          <label>{t("فایل JAR نسخه جدید", "New Version JAR File")}<input type="file" accept=".jar" onChange={e => setVersionFile(e.target.files?.[0] || null)}/></label>
          <button className="btn primary" onClick={publishVersion} disabled={busy}><UploadCloud size={16}/> {t("انتشار نسخه", "Publish Version")}</button>
        </section>}

        <div className="plugin-detail-section">
          <h2>{t("توضیحات پلاگین", "Plugin Description")}</h2>
          <p className="plugin-full-description">{product.description}</p>
        </div>
        <div className="plugin-detail-section">
          <h2>{t("نسخه‌های سازگار Minecraft", "Compatible Minecraft Versions")}</h2>
          <div className="plugin-tags">{(product.minecraft_versions || []).map(v => <span key={v}>{v}</span>)}</div>
        </div>
        <div className="plugin-detail-section">
          <h2>{t("پلتفرم‌های پشتیبانی‌شده", "Supported Platforms")}</h2>
          <div className="plugin-tags">{(product.platform || []).map(v => <span key={v}>{v}</span>)}</div>
        </div>

        <div className="plugin-detail-section">
          <h2>{t("تاریخچه نسخه‌ها", "Version History")}</h2>
          {versions.length ? <div className="plugin-version-list">{versions.map(v => <article key={v.id}><div><b>{t("نسخه", "Version")} {v.version}</b><small>{new Date(v.created_at).toLocaleDateString(fa ? "fa-IR" : "en-US")}</small></div><p>{v.changelog || t("بدون توضیحات تغییرات", "No changelog provided")}</p></article>)}</div> : <p className="plugin-muted">{t("هنوز تاریخچه نسخه‌ای ثبت نشده است.", "No version history available yet.")}</p>}
        </div>

        <div className="plugin-detail-download">
          {product.is_free ? <button className="btn primary" onClick={downloadPlugin} disabled={busy}><Download size={18}/>{busy ? t("در حال آماده‌سازی...", "Preparing...") : t("دانلود رایگان پلاگین", "Download Free Plugin")}</button> : <button className="btn primary" disabled>{t("خرید این پلاگین به‌زودی فعال می‌شود", "Purchasing this plugin will be available soon")}</button>}
          <span><ShieldCheck size={16}/> {t("فایل‌ها از فضای امن فروشگاه ارائه می‌شوند.", "Files are delivered through the marketplace secure storage.")}</span>
        </div>
        {notice && <p className="plugin-detail-notice">{notice}</p>}
      </section>
    </main>
  );
}
