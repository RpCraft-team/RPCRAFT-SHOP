"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, Package, UserRound, Download, Crown, ArrowRight } from "lucide-react";

type User = {
  username: string;
  role: string;
  is_premium: number;
  plugin_count: number;
  total_downloads: number;
};

type Product = {
  id: string;
  name: string;
  description: string;
  version: string;
  is_free: boolean;
  price: number;
  icon_url: string | null;
  download_count: number;
  author_username: string;
};

export default function SearchPage() {
  const [language, setLanguage] = useState<"fa" | "en">("fa");
  const [mode, setMode] = useState<"plugins" | "users">("plugins");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fa = language === "fa";
  const t = (f: string, e: string) => fa ? f : e;
  const number = (n: number) =>
    new Intl.NumberFormat(fa ? "fa-IR" : "en-US").format(Number(n) || 0);

  useEffect(() => {
    const saved = localStorage.getItem("rpcraft-language");
    const initial = saved === "fa" || saved === "en" ? saved : (document.documentElement.lang === "en" ? "en" : "fa");
    setLanguage(initial);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = fa ? "rtl" : "ltr";
    localStorage.setItem("rpcraft-language", language);
    document.cookie = `rpcraft-language=${language}; path=/; max-age=31536000; samesite=lax`;
  }, [language, fa]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      try {
        const endpoint = mode === "users" ? "/api/users" : "/api/products";
        const params = new URLSearchParams({
          q: query.trim(),
          page: String(page),
          limit: "10",
          sort: "popular"
        });

        const response = await fetch(`${endpoint}?${params}`, {
          signal: controller.signal
        });
        const data = await response.json() as {
          users?: User[];
          products?: Product[];
          pagination?: { totalPages?: number };
          error?: string;
        };

        if (!response.ok) throw new Error("Search failed.");

        if (!active) return;

        if (mode === "users") setUsers(data.users || []);
        else setProducts(data.products || []);

        setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
      } catch {
        if (active) {
          if (mode === "users") setUsers([]);
          else setProducts([]);
          setTotalPages(1);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    const timer = setTimeout(load, 250);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [mode, query, page]);

  function changeMode(next: "plugins" | "users") {
    setMode(next);
    setPage(1);
  }

  return (
    <main className="global-search-page" dir={fa ? "rtl" : "ltr"}>
      <header className="global-search-header">
        <Link href="/" className="btn outline">
          <ArrowRight size={17} />
          {t("بازگشت به فروشگاه", "Back to Store")}
        </Link>
        <button className="language-toggle" onClick={() => setLanguage(fa ? "en" : "fa")}>
          {fa ? "EN" : "FA"}
        </button>
      </header>

      <section className="global-search-intro">
        <span className="eyebrow">RPCRAFT SHOP</span>
        <h1>{t("جست‌وجو", "Search")}</h1>
        <p>{t("پلاگین‌ها و اعضای جامعه RPCRAFT را پیدا کن.", "Discover plugins and members of the RPCRAFT community.")}</p>
      </section>

      <section className="global-search-box">
        <Search size={21} />
        <input
          value={query}
          onChange={event => {
            setQuery(event.target.value);
            setPage(1);
          }}
          placeholder={mode === "users"
            ? t("جست‌وجو بر اساس نام کاربری...", "Search by username...")
            : t("نام یا توضیحات پلاگین...", "Search plugin names or descriptions...")}
        />
      </section>

      <nav className="global-search-tabs">
        <button className={mode === "plugins" ? "active" : ""} onClick={() => changeMode("plugins")}>
          <Package size={17} /> {t("پلاگین‌ها", "Plugins")}
        </button>
        <button className={mode === "users" ? "active" : ""} onClick={() => changeMode("users")}>
          <UserRound size={17} /> {t("کاربران", "Users")}
        </button>
      </nav>

      <section className="global-search-results">
        {loading ? (
          <div className="empty-state">{t("در حال جست‌وجو...", "Searching...")}</div>
        ) : mode === "users" ? (
          users.length ? (
            <div className="global-user-list">
              {users.map(user => (
                <Link
                  href={`/profile/${encodeURIComponent(user.username)}`}
                  className="global-user-card"
                  key={user.username}
                >
                  <div className="global-user-avatar">
                    {user.role === "owner" ? <Crown size={24} /> : user.username.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="global-user-info">
                    <strong>
                      {user.role === "owner" ? "RpCraft" : user.username}
                      {user.role === "owner" && <span className="global-owner-badge">OWNER</span>}
                      {user.role !== "owner" && Boolean(user.is_premium) && <span className="global-premium-badge">◆ PREMIUM</span>}
                    </strong>
                    <small>
                      {number(user.plugin_count)} {t("پلاگین منتشرشده", "published plugins")}
                      {" · "}
                      {number(user.total_downloads)} {t("دانلود", "downloads")}
                    </small>
                  </div>
                  <ArrowRight size={18} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <UserRound />
              <h3>{t("کاربری پیدا نشد", "No users found")}</h3>
            </div>
          )
        ) : products.length ? (
          <div className="global-plugin-grid">
            {products.map(product => (
              <Link href={`/plugin/${product.id}`} className="global-plugin-card" key={product.id}>
                <div className="global-plugin-icon">
                  {product.icon_url
                    ? <img src={product.icon_url} alt={product.name} />
                    : <Package size={30} />}
                </div>
                <div className="global-plugin-info">
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <small>
                    {product.is_free ? t("رایگان", "Free") : `${number(product.price)} ${t("تومان", "Toman")}`}
                    {" · "}
                    {t("سازنده", "By")} {product.author_username}
                  </small>
                  <small className="global-plugin-downloads">
                    <Download size={13} /> {number(product.download_count)} {t("دانلود", "downloads")}
                  </small>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <Package />
            <h3>{t("پلاگینی پیدا نشد", "No plugins found")}</h3>
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="plugins-pagination">
            <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              {t("قبلی", "Previous")}
            </button>
            <span>{number(page)} / {number(totalPages)}</span>
            <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              {t("بعدی", "Next")}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
