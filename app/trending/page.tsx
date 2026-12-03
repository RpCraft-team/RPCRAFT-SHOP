"use client";

import { useEffect, useState } from "react";
import { Search, Package, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  is_free: boolean;
  version: string;
  minecraft_versions: string[];
  platform: string[];
  category: string;
  icon_url: string | null;
  download_count: number;
};

export default function PluginsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState("popular");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          q: query,
          type,
          sort,
          page: String(page),
          limit: "10"
        });
        const response = await fetch(`/api/products?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Could not load plugins.");
        const data = await response.json() as {
          products: Product[];
          pagination: { totalPages: number };
        };
        if (active) {
          setProducts(data.products || []);
          setTotalPages(Math.max(1, data.pagination?.totalPages || 1));
        }
      } catch (e) {
        if (active && !(e instanceof DOMException && e.name === "AbortError")) {
          setError("Could not load plugins. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 250);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [query, type, sort, page]);

  const formatDownloads = (value: number) => new Intl.NumberFormat().format(value || 0);

  return (
    <main className="plugins-page" dir="auto">
      <header className="plugins-header">
        <a className="brand" href="/"><span className="brand-mark">RP</span><span>RPCRAFT <b>SHOP</b><small>Minecraft Plugin Marketplace</small></span></a>
        <a className="btn ghost small" href="/plugins">All Plugins</a>
      </header>
      <section className="plugins-intro">
        <div className="eyebrow">DISCOVER • DOWNLOAD • CREATE</div>
        <h1>Trending Plugins</h1>
        <p>Discover the most downloaded Minecraft plugins in RPCRAFT SHOP, ranked by real download statistics.</p>
        <div className="plugins-search"><Search size={20}/><input value={query} onChange={e => {setQuery(e.target.value);setPage(1);}} placeholder="Search trending plugins..."/></div>
      </section>
      <section className="plugins-content">
        <div className="plugins-toolbar">
          <div className="plugins-types">
            {["all", "free", "paid"].map(value => <button key={value} className={type === value ? "active" : ""} onClick={() => {setType(value);setPage(1);}}>{value === "all" ? "All" : value === "free" ? "Free" : "Paid"}</button>)}
          </div>
          <label className="plugins-sort"><ArrowUpDown size={16}/><select value={sort} onChange={e => {setSort(e.target.value);setPage(1);}}><option value="popular">Most downloaded</option><option value="newest">Newest</option></select></label>
        </div>
        {loading ? <div className="plugins-empty">Loading plugins...</div> :
          error ? <div className="plugins-empty">{error}</div> :
          products.length === 0 ? <div className="plugins-empty"><Package size={32}/><h2>No plugins found</h2><p>Try changing your search or filters.</p></div> :
          <div className="plugins-grid">{products.map((product, index) => <a className="product-card plugins-card" href={`/plugin/${product.id}`} key={product.id}>
            <div className="product-icon"><span className="trending-rank">#{index + 1 + (page - 1) * 10}</span>{product.icon_url ? <img src={product.icon_url} alt=""/> : <Package size={30}/>}<span>{product.is_free ? "FREE" : "PREMIUM"}</span></div>
            <div className="product-meta"><span>{product.category}</span><span>{product.platform.join(" / ")}</span></div>
            <h3>{product.name}</h3><p>{product.description}</p>
            <div className="product-bottom"><div><small>Version {product.version}</small><b>{product.is_free ? "Free" : `${new Intl.NumberFormat("en-US").format(product.price)} Toman`}</b></div><span className="mc-version">↓ {formatDownloads(product.download_count)}</span></div>
          </a>)}</div>}
        <nav className="plugins-pagination" aria-label="Plugin pages">
          <button disabled={page <= 1 || loading} onClick={() => setPage(p => p - 1)}><ChevronLeft size={17}/> Previous</button>
          {Array.from({length: totalPages}, (_, i) => i + 1).filter(n => n === 1 || n === totalPages || Math.abs(n - page) <= 2).map((n, i, arr) => <span key={n}>{i > 0 && n - arr[i - 1] > 1 ? <i>…</i> : null}<button className={page === n ? "active" : ""} onClick={() => setPage(n)}>{n}</button></span>)}
          <button disabled={page >= totalPages || loading} onClick={() => setPage(p => p + 1)}>Next <ChevronRight size={17}/></button>
        </nav>
      </section>
    </main>
  );
}
