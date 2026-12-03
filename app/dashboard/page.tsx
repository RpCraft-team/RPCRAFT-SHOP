"use client";

import { useEffect, useState } from "react";
import { Package, Download, CheckCircle, Clock, XCircle, Plus, ArrowLeft } from "lucide-react";

type Stats = {
  total: number;
  downloads: number;
  approved: number;
  pending: number;
  rejected: number;
};

type Product = {
  id: string;
  name: string;
  status: string;
  version: string;
  created_at: string;
};

export default function CreatorDashboard() {
  const [stats, setStats] = useState<Stats>({ total: 0, downloads: 0, approved: 0, pending: 0, rejected: 0 });
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [jarFile, setJarFile] = useState<File | null>(null);
  const [jarLoading, setJarLoading] = useState(false);
  const [jarReport, setJarReport] = useState("");
  const [jarError, setJarError] = useState("");
  const [descName, setDescName] = useState("");
  const [descFeatures, setDescFeatures] = useState("");
  const [descVersion, setDescVersion] = useState("1.0.0");
  const [descPlatform, setDescPlatform] = useState("Paper, Spigot, Purpur");
  const [description, setDescription] = useState("");
  const [descLoading, setDescLoading] = useState(false);
  const [descError, setDescError] = useState("");
  const [translationInput, setTranslationInput] = useState("");
  const [translationOutput, setTranslationOutput] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("Persian");
  const [translationLoading, setTranslationLoading] = useState(false);
  const [translationError, setTranslationError] = useState("");
  const [performanceReport, setPerformanceReport] = useState("");
  const [performanceLoading, setPerformanceLoading] = useState(false);
  const [performanceError, setPerformanceError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch("/api/seller/dashboard"),
      fetch("/api/seller/products")
    ]).then(async ([statsResponse, productsResponse]) => {
      if (!statsResponse.ok || !productsResponse.ok) throw new Error("Seller access required.");
      const statsData = await statsResponse.json() as { stats: Stats };
      const productsData = await productsResponse.json() as { products: Product[] };

      if (active) {
        setStats(statsData.stats);
        setProducts(productsData.products || []);
      }
    }).catch(() => {
      if (active) setError("Could not load your creator dashboard. Please sign in with a seller account.");
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, []);

  async function analyzeJar(event: React.FormEvent) {
    event.preventDefault();
    if (!jarFile || jarLoading) return;
    setJarLoading(true);
    setJarError("");
    setJarReport("");
    try {
      const form = new FormData();
      form.append("file", jarFile);
      const response = await fetch("/api/ai/analyze-jar", {
        method: "POST",
        body: form
      });
      const data = await response.json() as { report?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Analysis failed.");
      setJarReport(data.report || "No report returned.");
    } catch (err) {
      setJarError(err instanceof Error ? err.message : "Could not analyze this JAR.");
    } finally {
      setJarLoading(false);
    }
  }

  async function generateDescription(event: React.FormEvent) {
    event.preventDefault();
    if (descLoading) return;
    setDescLoading(true);
    setDescError("");
    setDescription("");
    try {
      const response = await fetch("/api/ai/description", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: descName,
          features: descFeatures,
          version: descVersion,
          platform: descPlatform,
          language: "en"
        })
      });
      const data = await response.json() as { description?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Description generation failed.");
      setDescription(data.description || "");
    } catch (err) {
      setDescError(err instanceof Error ? err.message : "Could not generate description.");
    } finally {
      setDescLoading(false);
    }
  }

  async function translateMinecraftText(event: React.FormEvent) {
    event.preventDefault();
    if (translationLoading) return;
    setTranslationLoading(true);
    setTranslationError("");
    setTranslationOutput("");
    try {
      const response = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: translationInput, targetLanguage })
      });
      const data = await response.json() as { translation?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Translation failed.");
      setTranslationOutput(data.translation || "");
    } catch (err) {
      setTranslationError(err instanceof Error ? err.message : "Could not translate this text.");
    } finally {
      setTranslationLoading(false);
    }
  }

  async function analyzePerformance() {
    if (performanceLoading) return;
    setPerformanceLoading(true);
    setPerformanceError("");
    setPerformanceReport("");
    try {
      const response = await fetch("/api/ai/performance", { method: "POST" });
      const data = await response.json() as { report?: string; error?: string };
      if (!response.ok) throw new Error(data.error || "Analysis failed.");
      setPerformanceReport(data.report || "");
    } catch (err) {
      setPerformanceError(err instanceof Error ? err.message : "Could not analyze performance.");
    } finally {
      setPerformanceLoading(false);
    }
  }

  const cards = [
    { label: "Total Plugins", value: stats.total, icon: Package },
    { label: "Total Downloads", value: stats.downloads, icon: Download },
    { label: "Approved", value: stats.approved, icon: CheckCircle },
    { label: "Pending Review", value: stats.pending, icon: Clock },
    { label: "Rejected", value: stats.rejected, icon: XCircle }
  ];

  return (
    <main className="creator-dashboard" dir="auto">
      <header className="plugins-header">
        <a className="brand" href="/">
          <span className="brand-mark">RP</span>
          <span>RPCRAFT <b>SHOP</b><small>Creator Dashboard</small></span>
        </a>
        <a className="btn ghost small" href="/"><ArrowLeft size={16}/> Home</a>
      </header>

      <section className="creator-dashboard-intro">
        <div className="eyebrow">CREATOR STUDIO</div>
        <h1>Creator Dashboard</h1>
        <p>Manage your plugins and track their real performance.</p>
        <a className="btn primary" href="/upload"><Plus size={18}/> Upload Plugin</a>
      </section>

      {loading ? <div className="plugins-empty">Loading dashboard...</div> :
        error ? <div className="plugins-empty">{error}</div> : <>
          <section className="creator-stats">
            {cards.map(({ label, value, icon: Icon }) => (
              <article className="creator-stat-card" key={label}>
                <Icon size={22}/>
                <span>{label}</span>
                <strong>{new Intl.NumberFormat("en-US").format(value || 0)}</strong>
              </article>
            ))}
          </section>

          <section className="creator-products">
            <div className="creator-products-heading">
              <div><h2>RP AI Performance Insights</h2><p>Get recommendations based on your real plugin statistics.</p></div>
              <button className="btn primary" type="button" onClick={analyzePerformance} disabled={performanceLoading}>{performanceLoading ? "Analyzing..." : "Analyze Performance"}</button>
            </div>
            {performanceError && <p className="rpai-error">{performanceError}</p>}
            {performanceReport && <pre className="rpai-jar-report">{performanceReport}</pre>}
          </section>

          <section className="creator-products">
            <div className="creator-products-heading">
              <div><h2>RP AI Minecraft Translator</h2><p>Translate plugin messages while preserving technical syntax and code.</p></div>
            </div>
            <form className="rpai-description-form" onSubmit={translateMinecraftText}>
              <select value={targetLanguage} onChange={e => setTargetLanguage(e.target.value)}>
                <option value="Persian">Persian</option>
                <option value="English">English</option>
                <option value="German">German</option>
                <option value="Spanish">Spanish</option>
                <option value="French">French</option>
                <option value="Russian">Russian</option>
                <option value="Turkish">Turkish</option>
                <option value="Arabic">Arabic</option>
              </select>
              <textarea value={translationInput} onChange={e => setTranslationInput(e.target.value)} maxLength={12000} required placeholder="Paste plugin messages, YAML, JSON or documentation..." />
              <button className="btn primary" type="submit" disabled={translationLoading || !translationInput.trim()}>{translationLoading ? "Translating..." : "Translate"}</button>
            </form>
            {translationError && <p className="rpai-error">{translationError}</p>}
            {translationOutput && <><textarea className="rpai-description-output" value={translationOutput} onChange={e => setTranslationOutput(e.target.value)} /><button className="btn ghost small" type="button" onClick={() => navigator.clipboard.writeText(translationOutput)}>Copy Translation</button></>}
          </section>

          <section className="creator-products">
            <div className="creator-products-heading">
              <div><h2>RP AI Description Pro</h2><p>Create professional, factual plugin descriptions.</p></div>
            </div>
            <form className="rpai-description-form" onSubmit={generateDescription}>
              <input value={descName} onChange={e => setDescName(e.target.value)} maxLength={120} required placeholder="Plugin name" />
              <input value={descVersion} onChange={e => setDescVersion(e.target.value)} maxLength={40} placeholder="Version" />
              <input value={descPlatform} onChange={e => setDescPlatform(e.target.value)} maxLength={120} placeholder="Platforms" />
              <textarea value={descFeatures} onChange={e => setDescFeatures(e.target.value)} maxLength={4000} required placeholder="Describe the real features, commands, dependencies and requirements..." />
              <button className="btn primary" type="submit" disabled={descLoading}>{descLoading ? "Generating..." : "Generate Description"}</button>
            </form>
            {descError && <p className="rpai-error">{descError}</p>}
            {description && <><textarea className="rpai-description-output" value={description} onChange={e => setDescription(e.target.value)} /><button className="btn ghost small" type="button" onClick={() => navigator.clipboard.writeText(description)}>Copy Description</button></>}
          </section>

          <section className="creator-products">
            <div className="creator-products-heading">
              <div><h2>RP AI Plugin Analyzer</h2><p>Review plugin metadata, dependencies and potential risk indicators.</p></div>
            </div>
            <form onSubmit={analyzeJar} className="rpai-jar-form">
              <input type="file" accept=".jar,application/java-archive" onChange={event => setJarFile(event.target.files?.[0] || null)} />
              <button className="btn primary" type="submit" disabled={!jarFile || jarLoading}>{jarLoading ? "Analyzing..." : "Analyze with RP AI"}</button>
            </form>
            {jarError && <p className="rpai-error">{jarError}</p>}
            {jarReport && <pre className="rpai-jar-report">{jarReport}</pre>}
            <small>Maximum file size: 10 MB. AI analysis is advisory and does not guarantee plugin safety.</small>
          </section>

          <section className="creator-products">
            <div className="creator-products-heading">
              <div><h2>Your Plugins</h2><p>Your latest submissions and publication status.</p></div>
              <a className="btn ghost small" href="/plugins">Browse Marketplace</a>
            </div>

            {products.length === 0 ? <div className="plugins-empty"><Package size={30}/><h3>No plugins yet</h3><p>Upload your first plugin to start building your creator profile.</p></div> :
              <div className="creator-product-list">
                {products.map(product => (
                  <article className="creator-product-row" key={product.id}>
                    <div><h3>{product.name}</h3><small>Version {product.version}</small></div>
                    <span className={`creator-status status-${product.status}`}>{product.status}</span>
                    <a className="btn ghost small" href={`/plugin/${product.id}`}>View</a>
                  </article>
                ))}
              </div>}
          </section>
        </>}
    </main>
  );
}
