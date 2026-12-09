"use client";

import { useEffect, useState, useMemo, useCallback } from 'react';

// Interfaces pour les données financières réelles
interface CompanyItem {
  name: string;
  ticker: string;
  sector: string;
  current_price: number;
  change_percent: number;
  score: number;
  recommendation: string;
}

interface GlobalAlert {
  id: number;
  title: string;
  source: string;
  url?: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  category: string;
  summary: string;
  created_at: string;
}

interface NewsArticle {
  id: number;
  title: string;
  url: string;
  content: string;
  source: string;
  sentiment_score: number;
  is_crisis_alert: boolean;
  event_category: string;
  published_at?: string;
  created_at: string;
}

interface HistoricalPoint {
  date: string;
  price: number;
  volume: number;
}

interface LiveQuote {
  ticker: string;
  price: number;
  changePercent: number;
  sourceTimestamp: string | null;
  receivedAt: string;
}

type LiveQuoteStatus = "connecting" | "live" | "missing_key" | "rate_limited" | "unavailable";

interface ModelEvaluation {
  version?: string;
  test_accuracy?: string;
  majority_class_baseline?: string;
  balanced_accuracy?: string;
  precision?: string;
  recall?: string;
  f1_score?: string;
  macro_f1?: string;
  score_mae?: number;
  train_samples?: string;
  test_samples?: string;
  target_horizon_trading_days?: number | null;
  target_definition?: string;
  test_start_date?: string | null;
  test_end_date?: string | null;
  trained_at?: string;
  validation_method?: string;
  data_source?: string;
  untrained_features?: string[];
}

interface DashboardData {
  company: {
    name: string;
    ticker: string;
    sector: string;
    current_price: number;
    change_percent: number;
    pe_ratio?: number;
    market_cap?: string;
    currency: string;
  };
  prediction: {
    score: number;
    recommendation: string;
    fundamental_score: number;
    technical_score: number;
    sentiment_score: number;
    crisis_penalty: number;
    pros: string[];
    cons: string[];
    historical_points: HistoricalPoint[];
    updated_at?: string;
    myfinance_details?: {
      feature_inputs?: Record<string, number>;
      class_probabilities?: Record<string, number>;
    };
  };
  articles: NewsArticle[];
  global_alerts: GlobalAlert[];
  companies: CompanyItem[];
  model_evaluation?: ModelEvaluation | null;
}

// Données initiales
const DEFAULT_INITIAL_DATA: DashboardData = {
  company: {
    name: "Apple Inc.",
    ticker: "AAPL",
    sector: "Technologie & Matériel",
    current_price: 347.10,
    change_percent: 1.03,
    pe_ratio: 39.8,
    market_cap: "5.07T",
    currency: "USD"
  },
  prediction: {
    score: 85.4,
    recommendation: "Achat Favorable",
    fundamental_score: 82.0,
    technical_score: 78.5,
    sentiment_score: 74.0,
    crisis_penalty: 0.0,
    pros: [
      "Croissance soutenue des revenus et marges opérationnelles solides",
      "Bilan financier robuste avec d'importantes réserves de trésorerie",
      "Dynamique boursière favorable soutenue par la demande mondiale"
    ],
    cons: [
      "Multiple de valorisation exigeant (Ratio P/E de 39.8)"
    ],
    historical_points: [
      { date: "01 Oct", price: 330.32, volume: 36300000 },
      { date: "06 Oct", price: 333.63, volume: 30400000 },
      { date: "12 Oct", price: 340.97, volume: 25900000 },
      { date: "16 Oct", price: 343.46, volume: 59900000 },
      { date: "22 Oct", price: 348.22, volume: 46800000 },
      { date: "27 Oct", price: 347.10, volume: 48200000 },
    ]
  },
  articles: [
    {
      id: 1,
      title: "Apple Inc. enregistre une forte dynamique de rentabilité portée par ses services mondiaux",
      url: "https://finance.yahoo.com",
      content: "Les investisseurs institutionnels saluent la régularité des flux de trésorerie et la hausse continue des marges bénéficiaires.",
      source: "Yahoo Finance & Reuters",
      sentiment_score: 0.45,
      is_crisis_alert: false,
      event_category: "GENERAL",
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      title: "Les flux de capitaux internationaux soutiennent les grandes valorisations technologiques",
      url: "https://news.google.com",
      content: "La stabilité macro-économique et les anticipations de taux d'intérêt renforcent l'attractivité des grandes valeurs établies.",
      source: "Bloomberg Market",
      sentiment_score: 0.32,
      is_crisis_alert: false,
      event_category: "GENERAL",
      created_at: new Date().toISOString()
    },
    {
      id: 3,
      title: "Surveillance de la logistique maritime et des chaînes d'approvisionnement industrielles",
      url: "https://reuters.com",
      content: "Les comités d'investissement surveillent les coûts de transport et la diversification des routes commerciales.",
      source: "Financial Times",
      sentiment_score: -0.12,
      is_crisis_alert: true,
      event_category: "WAR_GEOPOLITICAL",
      created_at: new Date().toISOString()
    }
  ],
  global_alerts: [
    {
      id: 1,
      title: "Tensions géopolitiques internationales et impact sur l'énergie & les composants industriels",
      source: "Reuters Global Alert",
      url: "https://www.reuters.com",
      severity: "HIGH",
      category: "WAR_GEOPOLITICAL",
      summary: "Surveillance attentive par les analystes financiers des marchés pétroliers et des approvisionnements.",
      created_at: new Date().toISOString()
    }
  ],
  companies: [
    { name: "Apple Inc.", ticker: "AAPL", sector: "Technologie & Matériel", current_price: 347.10, change_percent: 1.03, score: 85.4, recommendation: "Achat Favorable" },
    { name: "Microsoft Corporation", ticker: "MSFT", sector: "Logiciels & Cloud", current_price: 531.33, change_percent: -0.21, score: 54.2, recommendation: "À surveiller" },
    { name: "NVIDIA Corporation", ticker: "NVDA", sector: "Semi-conducteurs & IA", current_price: 217.94, change_percent: 0.67, score: 78.9, recommendation: "Achat Favorable" },
    { name: "Alphabet Inc. (Google)", ticker: "GOOGL", sector: "Publicité Digitale & Cloud", current_price: 320.58, change_percent: 0.83, score: 62.6, recommendation: "À surveiller" },
    { name: "Amazon.com Inc.", ticker: "AMZN", sector: "Commerce Électronique & Cloud", current_price: 253.10, change_percent: -0.50, score: 66.1, recommendation: "À surveiller" },
    { name: "Ferrari N.V.", ticker: "RACE", sector: "Automobile de Luxe", current_price: 389.83, change_percent: -0.79, score: 65.0, recommendation: "À surveiller" },
    { name: "LVMH Moët Hennessy", ticker: "LVMUY", sector: "Luxe Mondial", current_price: 133.50, change_percent: 0.85, score: 68.2, recommendation: "À surveiller" },
    { name: "Toyota Motor Corporation", ticker: "TM", sector: "Constructeur Automobile", current_price: 182.40, change_percent: 0.45, score: 61.0, recommendation: "À surveiller" },
    { name: "Taiwan Semiconductor (TSMC)", ticker: "TSM", sector: "Fonderie de Semi-conducteurs", current_price: 198.30, change_percent: 1.80, score: 82.5, recommendation: "Achat Favorable" },
    { name: "JPMorgan Chase & Co.", ticker: "JPM", sector: "Banque & Finance Mondiale", current_price: 335.79, change_percent: 0.42, score: 68.5, recommendation: "À surveiller" },
    { name: "Walmart Inc.", ticker: "WMT", sector: "Grande Distribution Mondiale", current_price: 119.32, change_percent: -0.67, score: 52.3, recommendation: "À surveiller" }
  ]
};

// Secteurs stratégiques de regroupement
const SECTOR_CATEGORIES = [
  { id: "ALL", label: "Toutes les Sociétés", matcher: () => true },
  { id: "TECH", label: "Tech & Cloud", matcher: (s: string) => /technologie|logiciel|cloud|publicité|digital|réseaux|informatique|données|data|entreprise/i.test(s) },
  { id: "SEMI", label: "Semi-conducteurs", matcher: (s: string) => /semi-conducteur|puce|fonderie|mémoire|équipement/i.test(s) },
  { id: "AUTO_ENERGY", label: "Automobile & Énergie", matcher: (s: string) => /automobile|énergie|pétrole|gaz|luxe/i.test(s) && !/biens|distribution/i.test(s) },
  { id: "FINANCE", label: "Banque & Finance", matcher: (s: string) => /banque|finance|paiement|titrisation|investissement|services bancaires/i.test(s) },
  { id: "HEALTH", label: "Santé & Pharma", matcher: (s: string) => /santé|pharma|biotech|vaccin|diabète|assurance/i.test(s) },
  { id: "CONSUMER", label: "Consommation & Luxe", matcher: (s: string) => /distribution|consommation|luxe|boisson|alimentation|restauration|sport/i.test(s) },
  { id: "INDUSTRY_MEDIA", label: "Industrie & Médias", matcher: (s: string) => /streaming|médias|divertissement|aéronautique|industriel/i.test(s) },
];

export default function FinancialInvestmentTerminal() {
  const [data, setData] = useState<DashboardData>(DEFAULT_INITIAL_DATA);
  const [selectedTicker, setSelectedTicker] = useState<string>("AAPL");
  const [activeTab, setActiveTab] = useState<"overview" | "calculator" | "compare" | "news" | "guide">("overview");
  const [investmentBudget, setInvestmentBudget] = useState<number>(10000);
  const [allocationPercent, setAllocationPercent] = useState<number>(10);
  const [compareTickerA, setCompareTickerA] = useState<string>("AAPL");
  const [compareTickerB, setCompareTickerB] = useState<string>("NVDA");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [tableSearch, setTableSearch] = useState<string>("");
  const [selectedSector, setSelectedSector] = useState<string>("ALL");
  const [activeRiskFilter, setActiveRiskFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState<boolean>(false);
  const [apiAvailable, setApiAvailable] = useState<boolean>(false);
  const [evaluationError, setEvaluationError] = useState<string>("");
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);
  const [lastUpdate, setLastUpdate] = useState<string>("Données de démonstration");
  const [showSearchDropdown, setShowSearchDropdown] = useState<boolean>(false);
  const [quoteState, setQuoteState] = useState<{
    ticker: string;
    quote?: LiveQuote;
    status: LiveQuoteStatus;
    error?: string;
  }>({ ticker: "", status: "connecting" });

  // Récupération des données en direct
  const fetchDashboard = useCallback(async (ticker: string) => {
    setLoading(true);
    let loaded = false;
    const candidateUrls: string[] = [
      `/api/dashboard/?ticker=${ticker}`,
      `http://127.0.0.1:8000/api/dashboard/?ticker=${ticker}`,
    ];

    if (typeof window !== "undefined") {
      const hostname = window.location.hostname || "127.0.0.1";
      if (hostname !== "127.0.0.1" && hostname !== "localhost") {
        candidateUrls.unshift(`http://${hostname}:8000/api/dashboard/?ticker=${ticker}`);
      }
    }

    for (const url of candidateUrls) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
        clearTimeout(timeoutId);
        if (res.ok) {
          const resData: DashboardData = await res.json();
          setData(resData);
          setLastUpdate(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
          loaded = true;
          break;
        }
      } catch {
        // Fallback transparent
      }
    }
    setApiAvailable(loaded);
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchDashboard(selectedTicker);
  }, [selectedTicker, fetchDashboard]);

  useEffect(() => {
    let cancelled = false;
    let retry = true;
    let retryDelay = 1000;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const pollQuote = async () => {
      controller = new AbortController();
      try {
        const response = await fetch(`/live-quote?ticker=${encodeURIComponent(selectedTicker)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();

        if (!response.ok) {
          const errorPayload = payload as { code?: string; error?: string };
          if (response.status === 503 && errorPayload.code === "missing_api_key") {
            setQuoteState({ ticker: selectedTicker, status: "missing_key" });
            retry = false;
          } else if (response.status === 429) {
            setQuoteState({
              ticker: selectedTicker,
              status: "rate_limited",
              error: errorPayload.error,
            });
            retryDelay = 5000;
          } else {
            setQuoteState({
              ticker: selectedTicker,
              status: "unavailable",
              error: errorPayload.error,
            });
            retryDelay = 10000;
          }
          return;
        }

        const quote = payload as LiveQuote;
        if (
          quote.ticker !== selectedTicker ||
          !Number.isFinite(quote.price) ||
          !Number.isFinite(quote.changePercent)
        ) {
          setQuoteState({ ticker: selectedTicker, status: "unavailable" });
          retryDelay = 10000;
          return;
        }

        setQuoteState({ ticker: selectedTicker, quote, status: "live" });
        retryDelay = 1000;
      } catch {
        if (!cancelled) {
          setQuoteState({
            ticker: selectedTicker,
            status: "unavailable",
            error: "Connexion FMP impossible.",
          });
          retryDelay = 10000;
        }
      } finally {
        if (!cancelled && retry) {
          timeoutId = setTimeout(pollQuote, retryDelay);
        }
      }
    };

    void pollQuote();
    return () => {
      cancelled = true;
      retry = false;
      if (timeoutId) clearTimeout(timeoutId);
      controller?.abort();
    };
  }, [selectedTicker]);

  const liveQuote = quoteState.ticker === selectedTicker ? quoteState.quote ?? null : null;
  const liveQuoteStatus = quoteState.ticker === selectedTicker ? quoteState.status : "connecting";

  useEffect(() => {
    const loadModelEvaluation = async () => {
      try {
        const response = await fetch("/model-evaluation", { cache: "no-store" });
        const report = await response.json();
        if (!response.ok) {
          throw new Error(report.error || `HTTP ${response.status}`);
        }
        setData((current) => ({ ...current, model_evaluation: report }));
        setEvaluationError("");
      } catch (error) {
        const message = error instanceof Error ? error.message : "Erreur inconnue";
        console.error("Impossible de charger le rapport du modèle :", error);
        setEvaluationError(message);
      }
    };
    loadModelEvaluation();
  }, []);

  // Suggestions de recherche dynamique dans la barre latérale
  const searchSuggestions = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 1) return [];
    const q = searchQuery.trim().toLowerCase();
    return (data.companies || []).filter(c => 
      c.name.toLowerCase().includes(q) || c.ticker.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [data.companies, searchQuery]);

  // Exécution de la recherche
  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    const query = searchQuery.trim().toLowerCase();
    const match = data.companies.find(c => 
      c.name.toLowerCase().includes(query) || c.ticker.toLowerCase() === query
    );

    if (match) {
      setSelectedTicker(match.ticker);
    } else {
      setSelectedTicker(query.toUpperCase());
    }
    setSearchQuery("");
    setShowSearchDropdown(false);
  };

  // Liste ordonnée de toutes les sociétés pour le menu déroulant
  const sortedCompanies = useMemo(() => {
    return [...(data.companies || [])].sort((a, b) => a.name.localeCompare(b.name));
  }, [data.companies]);

  // Filtrage combiné du tableau (Secteur + Risque + Recherche textuelle)
  const displayedCompanies = useMemo(() => {
    let list = data.companies || DEFAULT_INITIAL_DATA.companies;

    // 1. Filtre par Profil de Risque
    if (activeRiskFilter === "SAFE") list = list.filter(c => c.score >= 70);
    else if (activeRiskFilter === "MODERATE") list = list.filter(c => c.score >= 50 && c.score < 70);
    else if (activeRiskFilter === "RISKY") list = list.filter(c => c.score < 50);

    // 2. Filtre par Secteur Stratégique
    if (selectedSector !== "ALL") {
      const cat = SECTOR_CATEGORIES.find(s => s.id === selectedSector);
      if (cat) {
        list = list.filter(c => cat.matcher(c.sector));
      }
    }

    // 3. Filtre par Recherche Textuelle dans le tableau
    if (tableSearch.trim()) {
      const ts = tableSearch.trim().toLowerCase();
      list = list.filter(c => 
        c.name.toLowerCase().includes(ts) || 
        c.ticker.toLowerCase().includes(ts) ||
        c.sector.toLowerCase().includes(ts)
      );
    }

    return list;
  }, [data.companies, activeRiskFilter, selectedSector, tableSearch]);

  // Share-count estimate from a user-selected budget fraction; it is not investment advice.
  const investmentProposal = useMemo(() => {
    const price = liveQuote?.price ?? (Number(data.company.current_price) || 0);
    const proposedAmount = investmentBudget * (allocationPercent / 100);
    const sharesCount = price > 0 ? Math.floor(proposedAmount / price) : 0;
    const exactStockInvestment = sharesCount * price;
    const unallocatedCash = investmentBudget - exactStockInvestment;

    return {
      allocationPct: allocationPercent,
      proposedAmount,
      sharesCount,
      exactStockInvestment,
      unallocatedCash,
    };
  }, [data.company.current_price, investmentBudget, allocationPercent, liveQuote?.price]);

  const displayedPrice = liveQuote?.price ?? data.company.current_price;
  const displayedChangePercent = liveQuote?.changePercent ?? data.company.change_percent;

  // Données de Comparaison Directe
  const companyA = useMemo(() => {
    return data.companies.find(c => c.ticker === compareTickerA) || data.companies[0];
  }, [data.companies, compareTickerA]);

  const companyB = useMemo(() => {
    return data.companies.find(c => c.ticker === compareTickerB) || data.companies[1] || data.companies[0];
  }, [data.companies, compareTickerB]);

  // Diagramme en Bâtons de l'Historique Récent
  const barData = useMemo(() => {
    const pts = data.prediction.historical_points || [];
    if (pts.length < 3) return [];
    const prices = pts.map(p => p.price);
    const maxP = Math.max(...prices) * 1.05;
    const p1 = pts[0]?.price || 100;
    const p2 = pts[Math.floor(pts.length / 2)]?.price || 105;
    const p3 = pts[pts.length - 1]?.price || 110;

    return [
      { label: pts[0]?.date || "Début Mois", value: `$${Math.round(p1)}`, heightPct: Math.round((p1 / maxP) * 85), isHighlight: false, amount: `$${p1.toFixed(2)}` },
      { label: pts[Math.floor(pts.length / 2)]?.date || "Mi-Période", value: `$${Math.round(p2)}`, heightPct: Math.round((p2 / maxP) * 88), isHighlight: false, amount: `$${p2.toFixed(2)}` },
      { label: pts[pts.length - 1]?.date || "En direct", value: `$${Math.round(p3)}`, heightPct: 94, isHighlight: true, amount: `$${p3.toFixed(2)} (Cours Actuel)` },
    ];
  }, [data.prediction.historical_points, data.company.current_price]);

  const featureInputs = data.prediction.myfinance_details?.feature_inputs || {};
  const untrainedFeatures = data.model_evaluation?.untrained_features || [];
  const modelFeatureRows = [
    { key: "price_change_1d", label: "Variation 1 séance", format: (v: number) => `${v.toFixed(2)}%` },
    { key: "price_change_5d", label: "Variation 5 séances", format: (v: number) => `${v.toFixed(2)}%` },
    { key: "price_change_20d", label: "Variation 20 séances", format: (v: number) => `${v.toFixed(2)}%` },
    { key: "price_to_sma20", label: "Cours / moyenne 20 séances", format: (v: number) => v.toFixed(3) },
    { key: "price_to_sma50", label: "Cours / moyenne 50 séances", format: (v: number) => v.toFixed(3) },
    { key: "volatility_30d", label: "Volatilité annualisée (30j)", format: (v: number) => `${(v * 100).toFixed(1)}%` },
    { key: "pe_ratio_norm", label: "P/E normalisé", format: (v: number) => v.toFixed(2) },
    { key: "sentiment_finbert", label: "Sentiment FinBERT", format: (v: number) => v.toFixed(2) },
  ];
  const recommendationGroups = [
    { label: "Prudence", color: "bg-rose-700", count: data.companies.filter(c => /risqué|prudence/i.test(c.recommendation)).length },
    { label: "À surveiller", color: "bg-amber-500", count: data.companies.filter(c => /surveiller/i.test(c.recommendation)).length },
    { label: "Achat", color: "bg-emerald-700", count: data.companies.filter(c => /achat/i.test(c.recommendation)).length },
  ];
  const sectorDistribution = Object.entries(
    data.companies.reduce<Record<string, number>>((counts, company) => {
      const sector = company.sector || "Secteur non renseigné";
      counts[sector] = (counts[sector] || 0) + 1;
      return counts;
    }, {})
  ).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const accuracyValue = Number(data.model_evaluation?.test_accuracy?.replace("%", ""));
  const baselineValue = Number(data.model_evaluation?.majority_class_baseline?.replace("%", ""));

  return (
    <div className="min-h-screen bg-[#14171f] p-2 sm:p-4 lg:p-6 flex items-center justify-center font-sans antialiased text-[#1e2229]">
      
      {/* ========================================================================= */}
      {/* CADRE EXTÉRIEUR SOMBRE ARRONDIE (Design Luxueux & Professionnel) */}
      {/* ========================================================================= */}
      <div className="w-full max-w-[1560px] bg-[#1e222b] rounded-[28px] shadow-2xl border border-[#2d323e] flex flex-col lg:flex-row overflow-hidden min-h-[920px]">
        
        {/* ========================================================================= */}
        {/* 1. SIDEBAR DE NAVIGATION SOMBRE */}
        {/* ========================================================================= */}
        <aside className="w-full lg:w-[265px] bg-[#1a1d25] border-r border-[#2a2f3d] p-5 flex flex-col justify-between shrink-0">
          
          <div className="space-y-5">
            {/* Logo de la Plateforme d'Investissement */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-stone-800 to-emerald-950 border border-emerald-500/30 flex items-center justify-center text-white font-black shadow-inner">
                <svg className="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                </svg>
              </div>
              <div>
                <h2 className="text-white font-bold text-sm leading-tight tracking-wide">
                  FinVision Terminal
                </h2>
                <p className="text-[10px] text-stone-400 font-medium">Bourses & Marchés Mondiaux</p>
              </div>
            </div>

            {/* Menu Principal */}
            <nav className="space-y-1.5">
              {[
                { id: "overview", label: "Synthèse d'Investissement", desc: "Décision & Métriques Clés", icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" },
                { id: "calculator", label: "Calculateur d'Allocation", desc: "Combien investir ?", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" },
                { id: "compare", label: "Comparateur de Sociétés", desc: "Face-à-face entre actions", icon: "M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" },
                { id: "news", label: "Grandes Actualités & Crises", desc: "Nouveautés & Alertes", icon: "M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" },
                { id: "guide", label: "Guide & fiabilité", desc: "Comprendre les mesures", icon: "M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5S19.832 5.477 21 6.253v13C19.832 18.477 18.246 18 16.5 18s-3.332.477-4.5 1.253" },
              ].map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id as "overview" | "calculator" | "compare" | "news" | "guide")}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                      isActive 
                        ? "bg-[#272d3b] text-white shadow-sm border border-[#394254]" 
                        : "text-stone-400 hover:text-stone-200 hover:bg-[#202531]"
                    }`}
                  >
                    <svg className={`w-4 h-4 shrink-0 ${isActive ? "text-emerald-400" : "text-stone-400"}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={item.icon} />
                    </svg>
                    <div>
                      <span className="text-xs font-semibold block leading-tight">{item.label}</span>
                      <span className="text-[10px] text-stone-500 font-normal">{item.desc}</span>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* RECHERCHE UNIVERSELLE AVEC AUTO-COMPLÉTION & SUGGESTIONS DIRECTES */}
            <div className="pt-3 border-t border-[#2a2f3d] relative">
              <div className="flex items-center justify-between mb-1.5 px-1">
                <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
                  Rechercher une Société
                </span>
                <span className="text-[9px] bg-emerald-950/80 text-emerald-400 font-mono px-1.5 py-0.5 rounded border border-emerald-800/40">
                  {data.companies.length} Cotées
                </span>
              </div>

              <form onSubmit={handleSearchSubmit} className="flex gap-1.5 relative">
                <input
                  type="text"
                  placeholder="Ex: Ferrari, Toyota, Apple..."
                  value={searchQuery}
                  onFocus={() => setShowSearchDropdown(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowSearchDropdown(true);
                  }}
                  className="bg-[#232834] text-white text-xs px-2.5 py-2 rounded-lg border border-stone-700/80 w-full focus:outline-none focus:border-emerald-400 placeholder:text-stone-500"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs px-3 py-2 rounded-lg font-bold transition cursor-pointer"
                >
                  OK
                </button>
              </form>

              {/* Suggestions Flottantes Immédiates */}
              {showSearchDropdown && searchSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 bg-[#232834] border border-[#3b4252] rounded-xl shadow-2xl z-50 overflow-hidden divide-y divide-[#2d3342]">
                  {searchSuggestions.map((sug) => (
                    <button
                      key={sug.ticker}
                      onClick={() => {
                        setSelectedTicker(sug.ticker);
                        setSearchQuery("");
                        setShowSearchDropdown(false);
                      }}
                      className="w-full text-left p-2.5 hover:bg-[#2d3444] transition flex items-center justify-between cursor-pointer"
                    >
                      <div className="truncate pr-2">
                        <span className="text-white text-xs font-bold block truncate">{sug.name}</span>
                        <span className="text-[10px] text-stone-400 font-mono">{sug.ticker} • {sug.sector}</span>
                      </div>
                      <span className="text-xs font-mono font-bold text-emerald-400">${sug.current_price}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Horizon évalué par la version actuellement entraînée */}
            <div className="pt-2 border-t border-[#2a2f3d]">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider block mb-1 px-1">
                Horizon du modèle
              </span>
              <p className="px-1 text-xs text-stone-200">
                {data.model_evaluation?.target_horizon_trading_days
                  ? `${data.model_evaluation.target_horizon_trading_days} séances (~1 mois boursier)`
                  : "Non documenté"}
              </p>
            </div>

            {/* Filtre par score du modèle */}
            <div className="pt-2 border-t border-[#2a2f3d]">
              <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider block mb-2 px-1">
                Filtrer par score modèle
              </span>
              <div className="space-y-1 text-xs">
                {[
                  { id: "ALL", label: "Toutes les sociétés" },
                  { id: "SAFE", label: "Score supérieur ou égal à 70" },
                  { id: "MODERATE", label: "Score de 50 à 69" },
                  { id: "RISKY", label: "Score inférieur à 50" },
                ].map((rf) => {
                  const isAct = activeRiskFilter === rf.id;
                  return (
                    <button
                      key={rf.id}
                      onClick={() => setActiveRiskFilter(rf.id)}
                      className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-stone-400 hover:text-stone-200 cursor-pointer text-left"
                    >
                      <span className={`w-3 h-3 rounded-full border flex items-center justify-center ${
                        isAct ? "border-emerald-400 bg-emerald-500" : "border-stone-600 bg-transparent"
                      }`}>
                        {isAct && <span className="w-1.5 h-1.5 rounded-full bg-white"></span>}
                      </span>
                      <span className={isAct ? "text-white font-medium" : "text-stone-400"}>{rf.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Horodatage & Statut des Marchés */}
          <div className="pt-4 border-t border-[#2a2f3d] space-y-2">
            <div className="flex items-center justify-between text-stone-400 text-xs">
              <span className={`flex items-center gap-1.5 text-[11px] font-medium ${apiAvailable ? "text-emerald-400" : "text-amber-300"}`}>
                <span className={`w-2 h-2 rounded-full ${apiAvailable ? "bg-emerald-400 animate-pulse" : "bg-amber-300"}`}></span>
                {apiAvailable ? "API connectée" : "Mode démonstration"}
              </span>
              <button 
                onClick={() => fetchDashboard(selectedTicker)}
                className="p-1 rounded bg-[#252b38] hover:bg-[#2f3747] text-stone-300 cursor-pointer"
                title="Actualiser les cours en direct"
              >
                <svg className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </button>
            </div>
            <div className="text-[10px] text-stone-500 leading-tight">
              Dernière mise à jour : <strong className="text-stone-400">{lastUpdate}</strong>
            </div>
            <div className="text-[10px] text-stone-500 leading-tight">
              {liveQuoteStatus === "live" && liveQuote
                ? `Cours FMP reçu ${new Date(liveQuote.receivedAt).toLocaleTimeString("fr-FR")}`
                : liveQuoteStatus === "connecting"
                  ? "Connexion au flux de cotations FMP…"
                  : liveQuoteStatus === "missing_key"
                    ? "FMP_API_KEY à configurer pour les cours en direct"
                    : liveQuoteStatus === "rate_limited"
                      ? `${quoteState.error ?? "Limite FMP atteinte."} · nouvel essai dans 5 s`
                      : `${quoteState.error ?? "Flux FMP indisponible."} · nouvel essai dans 10 s`}
            </div>
          </div>

        </aside>

        {/* ========================================================================= */}
        {/* 2. ZONE PRINCIPALE DE CONTENU (Canvas Beige / Latte Exact) */}
        {/* ========================================================================= */}
        <main className="flex-1 bg-[#ede8e1] flex flex-col overflow-hidden">
          <div className="mx-4 mt-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
            <strong>Avertissement :</strong> les résultats sont des estimations automatisées, pas des conseils financiers.
            Ils peuvent être incomplets ou retardés. Vérifiez les données et les risques avant toute décision d'investissement.
          </div>
          {!apiAvailable && (
            <div className="mx-4 mt-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
              <strong>Affichage de démonstration :</strong> les exemples ci-dessous ne sont pas des cotations ni des prédictions en direct.
              Démarrez l’API Django pour afficher les données réelles.
            </div>
          )}
          
          {/* EN-TÊTE PRINCIPAL : NOM COMPLET DE L'ENTREPRISE & SÉLECTEUR GLOBAL */}
          <header className="px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-[#dfd7cc]">
            <div>
              <div className="flex items-center gap-2.5">
                {/* NOM COMPLET DE L'ENTREPRISE */}
                <h1 className="text-xl lg:text-2xl font-black text-[#1e2229] tracking-tight">
                  {data.company.name}
                </h1>
                <span className="px-2 py-0.5 rounded-md bg-[#dfd8cc] text-[10px] font-mono font-bold text-[#353b47]">
                  {data.company.ticker}
                </span>
                <span className="hidden md:inline px-2.5 py-0.5 rounded-full bg-white text-[10px] font-bold text-[#5c564c] shadow-sm">
                  {data.company.sector}
                </span>
              </div>
              <p className="text-xs text-[#6e685f] mt-0.5">
                Terminal d'Investissement Institutionnel • Analyse en temps réel des actions mondiales
              </p>
            </div>

            {/* Sélecteur de Société Rapide par Nom Complet Trié Alphabétiquement */}
            <div className="flex items-center gap-3 self-end sm:self-auto">
              <div className="relative">
                <select
                  value={selectedTicker}
                  onChange={(e) => setSelectedTicker(e.target.value)}
                  className="bg-[#f8f5ee] hover:bg-white text-xs font-bold text-[#1e2229] py-2 px-3 pr-8 rounded-xl border border-[#d8d0c2] shadow-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#232834]"
                >
                  {sortedCompanies.map((c) => (
                    <option key={c.ticker} value={c.ticker}>
                      {c.name} (${c.current_price}) • Score: {c.score}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-[#5a544c]">
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              <div className="flex items-center gap-2 pl-2 border-l border-[#dfd7cc]">
                <div className="w-8 h-8 rounded-full bg-[#1e222b] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                  INV
                </div>
                <div className="hidden md:block text-left">
                  <span className="text-xs font-bold text-[#1e2229] block leading-tight">Espace Décisionnel</span>
                  <span className="text-[10px] text-[#787167]">Investisseurs</span>
                </div>
              </div>
            </div>
          </header>

          {/* BANDEAU D'ALERTE EN CAS DE CRISE GÉOPOLITIQUE OU ÉVÉNEMENT MAJEUR */}
          {data.global_alerts && data.global_alerts.length > 0 && (
            <div className="bg-[#2a1b1f] text-rose-200 px-6 py-2 text-xs flex items-center justify-between border-b border-rose-900/40">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
                <span className="font-bold uppercase tracking-wider text-[10px] bg-rose-900/80 px-2 py-0.5 rounded text-white">
                  Alerte Risque Mondial
                </span>
                <span className="text-rose-100 font-semibold line-clamp-1">
                  {data.global_alerts[0].title}
                </span>
              </div>
              <span className="text-[11px] text-rose-300 font-mono hidden sm:inline">
                Ajustement de prudence appliqué
              </span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* CONTENU PRINCIPAL SELON L'ONGLET ACTIF */}
          {/* ========================================================================= */}
          <div className="p-4 lg:p-6 space-y-4 lg:space-y-5 overflow-y-auto max-h-[calc(920px-80px)]">

            {/* ========================================================================= */}
            {/* VUE 1 : SYNTHÈSE D'INVESTISSEMENT (Layout avec Noms Complets & Sans "IA") */}
            {/* ========================================================================= */}
            {activeTab === "overview" && (
              <>
                {/* 1. GRANDE BANNIÈRE DE VERDICT POUR LA PÉRIODE PROCHAINE */}
                <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#7a7368] block">
                      Signal du modèle pour les 20 prochaines séances (à valider par les données)
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-xl text-xs font-black uppercase tracking-wide border border-[#ded7cc] bg-[#dfd8cc] text-[#1e2229] shadow-sm">
                        {data.prediction.recommendation}
                      </span>
                      <span className="text-sm font-semibold text-[#1e2229]">
                        Score d'Opportunité : <strong className="text-base font-black">{data.prediction.score}/100</strong>
                      </span>
                    </div>
                    <p className="text-xs text-[#5c564c] mt-1 max-w-2xl">
                      {data.prediction.pros && data.prediction.pros[0]}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={() => setActiveTab("calculator")}
                      className="px-4 py-2 rounded-xl bg-[#1e222b] hover:bg-[#2d3342] text-white text-xs font-bold transition shadow-sm flex items-center gap-1.5 cursor-pointer"
                    >
                      <svg className="w-4 h-4 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Calculer combien investir &rarr;</span>
                    </button>
                    <button
                      onClick={() => setActiveTab("compare")}
                      className="px-3.5 py-2 rounded-xl bg-[#dfd8cc] hover:bg-[#d4ccbe] text-[#1e2229] text-xs font-bold transition cursor-pointer"
                    >
                      Comparer avec une autre société
                    </button>
                  </div>
                </div>

                {/* 2. LES 5 CARTES METRIQUES SUPERIEURES (AVEC SPARKLINE ANIMÉES) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3.5">
                  
                  {/* KPI 1 : Capitalisation Boursière */}
                  <div title="Valeur totale de marché des actions en circulation. Source : données de marché; N/D si absente." className="bg-[#f8f5ee] rounded-2xl p-4 border border-[#ded7cc] shadow-sm hover:shadow-md transition">
                    <span className="text-[11px] font-medium text-[#7a7368] block">Capitalisation boursière</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-2xl font-black text-[#1e2229] tracking-tight">
                        {data.company.market_cap ? `${data.company.market_cap} ${data.company.currency}` : "N/D"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                      <span>Source des données</span>
                      <span className="font-bold">yfinance</span>
                    </div>
                  </div>

                  {/* KPI 2 : Cours Réel en Direct */}
                  <div title="Cours FMP le plus récent reçu. Le score du modèle reste basé sur des variables journalières et n’est pas recalculé à chaque cotation." className="bg-[#f8f5ee] rounded-2xl p-4 border border-[#ded7cc] shadow-sm hover:shadow-md transition">
                    <span className="text-[11px] font-medium text-[#7a7368] block">Cours de l'action</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-2xl font-black text-[#1e2229] tracking-tight">
                        {displayedPrice ? `${data.company.currency} ${displayedPrice}` : "N/D"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                      <span title="Cours divisé par bénéfice par action. Non comparable entre certains secteurs.">P/E: {data.company.pe_ratio ?? "N/D"}</span>
                      <span className={`font-bold ${displayedChangePercent >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                        {displayedChangePercent >= 0 ? "▲ +" : "▼ "}{displayedChangePercent}%
                      </span>
                    </div>
                    <div className="mt-1 text-[9px] text-[#7a7368]">
                      {liveQuote
                        ? `FMP · reçu ${new Date(liveQuote.receivedAt).toLocaleTimeString("fr-FR")}${liveQuote.sourceTimestamp ? ` · cotation ${new Date(liveQuote.sourceTimestamp).toLocaleTimeString("fr-FR")}` : ""}`
                        : "Cours historique; FMP en attente"}
                    </div>
                  </div>

                  {/* KPI 3 : Score d'Opportunité */}
                  <div title="Score dérivé du rendement futur observé à 20 séances pendant l'entraînement; ce n'est pas une probabilité de gain." className="bg-[#f8f5ee] rounded-2xl p-4 border border-[#ded7cc] shadow-sm hover:shadow-md transition">
                    <span className="text-[11px] font-medium text-[#7a7368] block">Score modèle (0–100)</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-2xl font-black text-[#1e2229] tracking-tight">
                        {data.prediction.score}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                      <span>Horizon : 20 séances</span>
                      <span className="text-[#3b4252] font-bold">Sur 100</span>
                    </div>
                  </div>

                  {/* KPI 4 : Tendance et Sentiment des Marchés */}
                  <div title="Moyenne des scores de sentiment des articles trouvés; ce n'est pas le sentiment du marché entier." className="bg-[#f8f5ee] rounded-2xl p-4 border border-[#ded7cc] shadow-sm hover:shadow-md transition">
                    <span className="text-[11px] font-medium text-[#7a7368] block">Sentiment des actualités</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-2xl font-black text-[#1e2229] tracking-tight">
                        {data.articles.length ? `${data.prediction.sentiment_score}%` : "N/D"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                      <span>Actualités récentes</span>
                      <span className="font-bold">{data.articles.length ? (data.prediction.sentiment_score >= 55 ? "Plutôt positif" : data.prediction.sentiment_score <= 45 ? "Plutôt négatif" : "Neutre") : "Aucune donnée"}</span>
                    </div>
                  </div>

                  {/* KPI 5 : Niveau de Risque */}
                  <div title="Points retirés au score interne après détection d'articles d'alerte. Ce n'est pas une mesure de risque de perte ni une protection du capital." className="bg-[#f8f5ee] rounded-2xl p-4 border border-[#ded7cc] shadow-sm col-span-2 sm:col-span-1 hover:shadow-md transition">
                    <span className="text-[11px] font-medium text-[#7a7368] block">Pénalité d'alerte</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-2xl font-black text-[#1e2229] tracking-tight">
                        {data.prediction.crisis_penalty > 0 ? `-${data.prediction.crisis_penalty}` : "0"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                      <span>Points sur le score</span>
                      <span className="font-bold">Non prédictif du risque</span>
                    </div>
                  </div>

                </div>

                {/* 3. RANGÉE CENTRALE : 3 DIAGRAMMES ANIMÉS */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
                  
                  {/* Bâtons Verticaux : Trajectoire du Cours Boursier */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                        Trajectoire du Cours Récent ({data.company.name})
                      </h3>
                      <span className="text-[10px] text-[#867f74] font-medium block mt-0.5">
                        Évolution boursière sur les dernières sessions de trading
                      </span>
                    </div>

                    <div className="h-44 mt-4 pt-4 flex items-end justify-around gap-4 px-2 border-b border-[#ded7cc]">
                      {barData.length === 0 && (
                        <p className="self-center text-xs text-[#7a7368]">Historique insuffisant : aucune courbe n'est simulée.</p>
                      )}
                      {barData.map((bar, idx) => (
                        <div 
                          key={bar.label} 
                          className="flex flex-col items-center flex-1 max-w-[85px] cursor-pointer group"
                          onMouseEnter={() => setHoveredBarIndex(idx)}
                          onMouseLeave={() => setHoveredBarIndex(null)}
                        >
                          <span className="text-[11px] font-bold mb-1.5 text-[#1e2229]">
                            {bar.value}
                          </span>
                          <div 
                            className={`w-full rounded-t-xl transition-all duration-700 shadow-sm ${
                              bar.isHighlight ? "bg-[#232834]" : "bg-[#d8d0c2] group-hover:bg-[#c9c0b0]"
                            }`}
                            style={{ height: `${bar.heightPct}%` }}
                          ></div>
                          <span className="text-[11px] font-semibold text-[#5a544a] mt-2 text-center">
                            {bar.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="text-[10px] text-[#7a7368] text-center mt-2 h-4 font-mono">
                      {hoveredBarIndex !== null 
                        ? `${barData[hoveredBarIndex].label} : ${barData[hoveredBarIndex].amount}`
                        : (barData.length ? "Survolez les colonnes pour examiner le cours exact" : "Les cours historiques apparaîtront lorsque la source fournira assez de séances.")}
                    </div>
                  </div>

                  {/* Répartition descriptive des sociétés réellement chargées */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                        Sociétés par secteur
                      </h3>
                      <span className="text-[10px] text-[#867f74] font-medium block mt-0.5">
                        Nombre de sociétés dans la liste chargée
                      </span>
                    </div>

                    <div className="my-3 space-y-3">
                      {sectorDistribution.length === 0 && (
                        <p className="text-xs text-[#6e685f]">Aucune société chargée.</p>
                      )}
                      {sectorDistribution.map(([sector, count]) => (
                        <div key={sector}>
                          <div className="flex justify-between gap-2 text-xs mb-1">
                            <span className="truncate text-[#1e2229]">{sector}</span>
                            <span className="font-mono text-[#6e685f]">{count}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#ede8e1] overflow-hidden">
                            <div
                              className="h-full bg-[#545b6b]"
                              style={{ width: `${data.companies.length ? (count / data.companies.length) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-[10px] text-[#7a7368] text-center border-t border-[#ded7cc] pt-2">
                      Ceci compte les lignes suivies; ce n'est pas une allocation de portefeuille.
                    </div>
                  </div>

                  {/* Piliers d'Analyse Financière */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                        Indicateurs complémentaires (heuristiques)
                      </h3>
                      <span className="text-[10px] text-[#867f74] font-medium block mt-0.5">
                        Indicateurs séparés du score du réseau neuronal
                      </span>
                    </div>

                    <div className="space-y-3.5 my-3">
                      {[
                        { label: "Valorisation P/E (heuristique)", val: `${data.prediction.fundamental_score}%`, pct: data.prediction.fundamental_score, color: "#1e222b" },
                        { label: "Tendance Technique (Moyennes Mobiles)", val: `${data.prediction.technical_score}%`, pct: data.prediction.technical_score, color: "#545b6b" },
                        { label: "Sentiment des articles collectés", val: data.articles.length ? `${data.prediction.sentiment_score}%` : "N/D", pct: data.articles.length ? data.prediction.sentiment_score : 0, color: "#9ca3af" },
                        { label: "Pénalité d'alerte (points)", val: `-${data.prediction.crisis_penalty}`, pct: Math.min(data.prediction.crisis_penalty * 2, 100), color: "#be123c" },
                      ].map((p) => (
                        <div key={p.label}>
                          <div className="flex justify-between text-xs font-semibold mb-1 text-[#2d323e]">
                            <span>{p.label}</span>
                            <span className="font-mono">{p.val}</span>
                          </div>
                          <div className="w-full bg-[#ede8e1] h-6 rounded-full overflow-hidden p-0.5">
                            <div 
                              className="h-full rounded-full transition-all duration-700 shadow-inner"
                              style={{ width: `${Math.min(p.pct, 100)}%`, backgroundColor: p.color }}
                            ></div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-[10px] text-[#7a7368] text-center border-t border-[#ded7cc] pt-2">
                      Les barres sont des scores internes heuristiques, pas des pourcentages de rendement.
                    </div>
                  </div>

                </div>

                {/* 4. RANGÉE INFÉRIEURE : TABLEAU AMÉLIORÉ AVEC NOMS COMPLETS & FILTRES SECTORIELS */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
                  
                  {/* Tableau des 58 Sociétés Cotées (NOMS COMPLETS + FILTRES SECTORIELS) */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                            Sociétés Cotées Mondiales ({displayedCompanies.length})
                          </h3>
                          <span className="text-[10px] text-[#7a7368]">
                            Cliquez sur une ligne pour l'analyser
                          </span>
                        </div>
                        <span className="text-[10px] bg-[#dfd8cc] px-2 py-0.5 rounded font-bold text-[#1e2229]">
                          Noms Complets
                        </span>
                      </div>

                      {/* Barre de Recherche et Filtres Sectoriels dans le tableau */}
                      <div className="mt-3 space-y-2">
                        {/* Champ de recherche rapide */}
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Filtrer (ex: Ferrari, Toyota, LVMH...)"
                            value={tableSearch}
                            onChange={(e) => setTableSearch(e.target.value)}
                            className="w-full bg-white text-xs px-2.5 py-1.5 rounded-lg border border-[#ded7cc] text-[#1e2229] placeholder:text-[#999285] focus:outline-none focus:ring-1 focus:ring-[#1e222b]"
                          />
                          {tableSearch && (
                            <button
                              onClick={() => setTableSearch("")}
                              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-[#7a7368] hover:text-[#1e2229]"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Pilules de Filtrage par Secteur */}
                        <div className="flex flex-wrap gap-1">
                          {SECTOR_CATEGORIES.map((cat) => {
                            const isSel = selectedSector === cat.id;
                            return (
                              <button
                                key={cat.id}
                                onClick={() => setSelectedSector(cat.id)}
                                className={`text-[9px] font-bold px-2 py-0.5 rounded-md transition cursor-pointer ${
                                  isSel 
                                    ? "bg-[#1e222b] text-white" 
                                    : "bg-[#dfd8cc] text-[#4d473e] hover:bg-[#d4ccbe]"
                                }`}
                              >
                                {cat.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* En-tête des Colonnes */}
                      <div className="grid grid-cols-12 text-[10px] font-bold uppercase tracking-wider text-[#7a7368] mt-3 pb-2 border-b border-[#ded7cc]">
                        <span className="col-span-6">Nom de la Société</span>
                        <span className="col-span-3">Cours</span>
                        <span className="col-span-3 text-right">Score</span>
                      </div>

                      {/* Liste avec le Nom Complet de Chaque Société */}
                      <div className="divide-y divide-[#eae3d7] max-h-72 overflow-y-auto pr-1">
                        {displayedCompanies.map((comp) => {
                          const isSel = comp.ticker === selectedTicker;
                          return (
                            <div
                              key={comp.ticker}
                              onClick={() => setSelectedTicker(comp.ticker)}
                              className={`grid grid-cols-12 items-center py-2 text-xs transition cursor-pointer rounded-lg px-2 ${
                                isSel ? "bg-[#dfd8cc] font-bold text-[#1e2229]" : "hover:bg-[#eae3d7]/60 text-[#3b362f]"
                              }`}
                            >
                              {/* Nom complet + Ticker discret */}
                              <div className="col-span-6 flex flex-col pr-1 truncate">
                                <span className="font-bold text-xs truncate text-[#1e2229]">
                                  {comp.name}
                                </span>
                                <span className="text-[10px] text-[#7a7368] font-mono truncate">
                                  {comp.ticker} • {comp.sector}
                                </span>
                              </div>

                              <span className="col-span-3 text-xs font-mono font-bold">
                                ${comp.current_price}
                                <span className={`block text-[10px] font-semibold ${comp.change_percent >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                                  {comp.change_percent >= 0 ? "+" : ""}{comp.change_percent}%
                                </span>
                              </span>

                              <div className="col-span-3 text-right font-black font-mono">
                                <span className={`px-2 py-0.5 rounded text-xs ${
                                  comp.score >= 70 ? "bg-emerald-100 text-emerald-800" : (comp.score >= 50 ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800")
                                }`}>
                                  {comp.score}
                                </span>
                                <span className="mt-1 block text-[9px] font-medium text-[#6e685f]">{comp.recommendation}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[#ded7cc] flex items-center justify-between text-xs text-[#7a7368]">
                      <span>{displayedCompanies.length} sur {data.companies.length} affichées</span>
                      <span className={apiAvailable ? "text-emerald-700 font-bold" : "text-amber-700 font-bold"}>
                        {apiAvailable ? "API" : "Démo"}
                      </span>
                    </div>
                  </div>

                  {/* Facteurs Clés d'Analyse Financière */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                        Variables utilisées pour cette prédiction
                      </h3>
                      <span className="text-[10px] text-[#867f74] font-medium block mt-0.5">
                        Valeurs réelles transmises au modèle, pas des pondérations
                      </span>
                    </div>

                    <div className="space-y-2.5 my-3">
                      {modelFeatureRows.map((feature) => {
                        const rawValue = featureInputs[feature.key];
                        const unavailable = untrainedFeatures.includes(feature.key);
                        return (
                        <div key={feature.key} className="flex items-center justify-between gap-2 text-xs border-b border-[#eae3d7] pb-1.5">
                          <span className="font-medium text-[#1e2229] text-[10px]">
                            {feature.label}
                          </span>
                          <span className={`font-mono font-bold text-[10px] ${unavailable ? "text-amber-700" : "text-[#3b4252]"}`}>
                            {unavailable ? "Non entraîné" : (typeof rawValue === "number" ? feature.format(rawValue) : "N/D")}
                          </span>
                        </div>
                        );
                      })}
                    </div>

                    <div className="text-[10px] text-[#7a7368] text-center border-t border-[#ded7cc] pt-2">
                      Une feature est « Non entraîné » si l'historique d'apprentissage ne permet pas de l'évaluer.
                    </div>
                  </div>

                  {/* Distribution des Recommandations du Marché */}
                  <div className="bg-[#f8f5ee] rounded-2xl p-5 border border-[#ded7cc] shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-[#1e2229] leading-tight">
                        Distribution Globale des Recommandations
                      </h3>
                      <span className="text-[10px] text-[#867f74] font-medium block mt-0.5">
                        Répartition de la liste affichée ({data.companies.length} sociétés)
                      </span>
                    </div>

                    <div className="my-3 space-y-3">
                      {recommendationGroups.map((group) => {
                        const percentage = data.companies.length
                          ? Math.round((group.count / data.companies.length) * 100)
                          : 0;
                        return (
                          <div key={group.label}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-semibold text-[#1e2229]">{group.label}</span>
                              <span className="text-[#6e685f]">{group.count} ({percentage}%)</span>
                            </div>
                            <div className="h-2 rounded-full bg-[#ede8e1] overflow-hidden">
                              <div className={`h-full ${group.color}`} style={{ width: `${percentage}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="border-t border-[#ded7cc] pt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-[#554e44] font-medium">
                      Comptage descriptif des signaux du modèle, pas une recommandation de portefeuille.
                    </div>
                  </div>

                </div>
              </>
            )}

            {/* ========================================================================= */}
            {/* VUE 2 : CALCULATEUR DE BUDGET & PROPOSITION D'INVESTISSEMENT */}
            {/* ========================================================================= */}
            {activeTab === "calculator" && (
              <div className="space-y-5">
                <div className="bg-[#f8f5ee] rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <div className="max-w-3xl">
                    <h2 className="text-xl font-black text-[#1e2229]">
                      Simuler un ordre sur {data.company.name} ({data.company.ticker})
                    </h2>
                    <p className="text-xs text-[#6e685f] mt-1">
                      Choisissez vous-même une part du budget : l'outil estime le nombre d'actions entières au dernier cours connu. Cette simulation ne recommande pas un montant et ne fixe pas de seuil de risque.
                    </p>
                  </div>

                  {/* Saisie interactive du montant */}
                  <div className="my-6 bg-[#ede8e1] p-5 rounded-2xl border border-[#ded7cc] flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="w-full md:w-auto">
                      <label className="text-xs font-bold text-[#1e2229] uppercase tracking-wider block mb-1">
                        Budget de simulation ({data.company.currency}) :
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-black text-[#1e2229]">$</span>
                        <input
                          type="number"
                          step="500"
                          min="100"
                          value={investmentBudget}
                          onChange={(e) => setInvestmentBudget(Math.max(100, Number(e.target.value)))}
                          className="bg-white text-2xl font-black text-[#1e2229] px-4 py-2 rounded-xl border border-[#ded7cc] shadow-inner w-48 font-mono focus:outline-none focus:ring-2 focus:ring-[#1e222b]"
                        />
                      </div>
                    </div>

                    {/* Boutons de montants rapides */}
                    <div className="flex flex-wrap items-center gap-2">
                      {[1000, 5000, 10000, 25000, 50000, 100000].map((amt) => (
                        <button
                          key={amt}
                          onClick={() => setInvestmentBudget(amt)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                            investmentBudget === amt 
                              ? "bg-[#1e222b] text-white" 
                              : "bg-[#dfd8cc] text-[#1e2229] hover:bg-white"
                          }`}
                        >
                          ${amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mb-6 flex items-center gap-3">
                    <label htmlFor="allocation-percent" className="text-xs font-bold text-[#1e2229]">
                      Part du budget à simuler (%)
                    </label>
                    <input
                      id="allocation-percent"
                      type="number"
                      min="0"
                      max="100"
                      value={allocationPercent}
                      onChange={(e) => setAllocationPercent(Math.min(100, Math.max(0, Number(e.target.value))))}
                      className="w-24 rounded-lg border border-[#ded7cc] bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>

                  {/* Estimation arithmétique, non une proposition d'investissement */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    
                    {/* Carte 1 : Montant Suggéré */}
                    <div className="bg-white rounded-xl p-5 border border-[#ded7cc] shadow-sm">
                      <span className="text-[11px] font-bold text-[#7a7368] uppercase block">
                        Montant correspondant
                      </span>
                      <div className="text-3xl font-black text-[#1e2229] mt-2 font-mono">
                        {data.company.currency} {investmentProposal.exactStockInvestment.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 mt-1 block">
                        Part choisie : {investmentProposal.allocationPct}% du budget
                      </span>
                      <p className="text-[11px] text-[#7a7368] mt-3 pt-3 border-t border-[#eae3d7]">
                        Estimation de <strong>{investmentProposal.sharesCount} actions {data.company.ticker}</strong> au cours de {data.company.currency} {data.company.current_price}.
                      </p>
                    </div>

                    {/* Carte 2 : Réserve de Sécurité */}
                    <div className="bg-white rounded-xl p-5 border border-[#ded7cc] shadow-sm">
                      <span className="text-[11px] font-bold text-[#7a7368] uppercase block">
                        Budget non utilisé
                      </span>
                      <div className="text-3xl font-black text-[#545b6b] mt-2 font-mono">
                        {data.company.currency} {investmentProposal.unallocatedCash.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                      </div>
                      <span className="text-xs font-semibold text-[#545b6b] mt-1 block">
                        {100 - investmentProposal.allocationPct}% du budget, plus le reliquat d'une action
                      </span>
                      <p className="text-[11px] text-[#7a7368] mt-3 pt-3 border-t border-[#eae3d7]">
                        Différence entre le budget et le coût des actions entières; n'inclut ni frais ni taxes.
                      </p>
                    </div>

                    {/* Carte 3 : Objectif de Cours & Protection */}
                    <div className="bg-white rounded-xl p-5 border border-[#ded7cc] shadow-sm">
                      <span className="text-[11px] font-bold text-[#7a7368] uppercase block">
                        Détails du calcul
                      </span>
                      <div className="space-y-1.5 mt-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-[#6e685f]">Cours utilisé :</span>
                          <span className="font-bold text-[#1e2229] font-mono">{data.company.currency} {displayedPrice}</span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-[#6e685f]">Actions entières estimées :</span>
                          <span className="font-bold text-[#1e2229] font-mono">{investmentProposal.sharesCount}</span>
                        </div>
                        <div className="flex justify-between text-xs pt-1 border-t border-[#eae3d7]">
                          <span className="text-[#6e685f]">Frais / fiscalité :</span>
                          <span className="font-bold text-amber-700 font-mono">Non inclus</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-[#7a7368] mt-2 pt-2 border-t border-[#eae3d7]">
                        Le prix peut varier entre l'affichage et l'exécution; un ordre réel peut coûter davantage.
                      </p>
                    </div>

                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* VUE 3 : COMPARATEUR DIRECT ENTRE DEUX SOCIÉTÉS */}
            {/* ========================================================================= */}
            {activeTab === "compare" && (
              <div className="space-y-5">
                <div className="bg-[#f8f5ee] rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <h2 className="text-xl font-black text-[#1e2229]">
                    Comparaison Directe entre Deux Sociétés Cotées
                  </h2>
                  <p className="text-xs text-[#6e685f] mt-1">
                    Comparez les mesures disponibles côte à côte. Un score plus élevé ne garantit ni un meilleur rendement ni un risque plus faible.
                  </p>

                  {/* Sélecteurs de Comparaison par NOMS COMPLETS */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 my-6">
                    
                    {/* Société A */}
                    <div className="bg-white p-5 rounded-2xl border-2 border-emerald-500/40 shadow-sm">
                      <span className="text-xs font-bold uppercase text-emerald-800 block mb-2">Société A :</span>
                      <select
                        value={compareTickerA}
                        onChange={(e) => setCompareTickerA(e.target.value)}
                        className="w-full bg-[#f8f5ee] font-black text-sm text-[#1e2229] p-2.5 rounded-xl border border-[#ded7cc]"
                      >
                        {sortedCompanies.map((c) => (
                          <option key={c.ticker} value={c.ticker}>
                            {c.name} (${c.current_price})
                          </option>
                        ))}
                      </select>

                      <div className="mt-4 space-y-2.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Nom Complet :</span>
                          <span className="font-bold text-[#1e2229]">{companyA.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Symbole Boursier :</span>
                          <span className="font-mono font-bold text-[#1e2229]">{companyA.ticker}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Score d'Opportunité :</span>
                          <span className="font-black text-base text-[#1e2229]">{companyA.score}/100</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Cours de l'Action :</span>
                          <span className="font-bold text-[#1e2229]">${companyA.current_price}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Secteur d'Activité :</span>
                          <span className="font-medium text-[#1e2229]">{companyA.sector}</span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[#eae3d7]">
                          <span className="text-[#7a7368]">Verdict :</span>
                          <span className="font-bold text-emerald-700">{companyA.recommendation}</span>
                        </div>
                      </div>
                    </div>

                    {/* Société B */}
                    <div className="bg-white p-5 rounded-2xl border-2 border-stone-400/40 shadow-sm">
                      <span className="text-xs font-bold uppercase text-[#545b6b] block mb-2">Société B :</span>
                      <select
                        value={compareTickerB}
                        onChange={(e) => setCompareTickerB(e.target.value)}
                        className="w-full bg-[#f8f5ee] font-black text-sm text-[#1e2229] p-2.5 rounded-xl border border-[#ded7cc]"
                      >
                        {sortedCompanies.map((c) => (
                          <option key={c.ticker} value={c.ticker}>
                            {c.name} (${c.current_price})
                          </option>
                        ))}
                      </select>

                      <div className="mt-4 space-y-2.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Nom Complet :</span>
                          <span className="font-bold text-[#1e2229]">{companyB.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Symbole Boursier :</span>
                          <span className="font-mono font-bold text-[#1e2229]">{companyB.ticker}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Score d'Opportunité :</span>
                          <span className="font-black text-base text-[#1e2229]">{companyB.score}/100</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Cours de l'Action :</span>
                          <span className="font-bold text-[#1e2229]">${companyB.current_price}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-[#7a7368]">Secteur d'Activité :</span>
                          <span className="font-medium text-[#1e2229]">{companyB.sector}</span>
                        </div>
                        <div className="flex justify-between pt-1 border-t border-[#eae3d7]">
                          <span className="text-[#7a7368]">Verdict :</span>
                          <span className="font-bold text-emerald-700">{companyB.recommendation}</span>
                        </div>
                      </div>
                    </div>

                  </div>

                  {/* Synthèse Comparative */}
                  <div className="bg-[#ede8e1] p-4 rounded-xl border border-[#ded7cc] text-center">
                    <span className="text-xs font-bold text-[#7a7368] uppercase tracking-wider block">
                      Synthèse Comparative d'Investissement
                    </span>
                    <p className="text-sm font-bold text-[#1e2229] mt-1">
                      {companyA.score === companyB.score
                        ? `Les deux scores sont identiques (${companyA.score}/100). Comparez aussi les données fondamentales et la volatilité, qui ne sont pas entièrement capturées ici.`
                        : `${companyA.score > companyB.score ? companyA.name : companyB.name} a le score de modèle le plus élevé (${Math.max(companyA.score, companyB.score)} contre ${Math.min(companyA.score, companyB.score)}). Ce n'est pas une prévision de rendement garanti.`}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* ========================================================================= */}
            {/* VUE 4 : GRANDES ACTUALITÉS EN GRANDS TITRES POUR LES INVESTISSEURS */}
            {/* ========================================================================= */}
            {activeTab === "news" && (
              <div className="space-y-4">
                <div className="bg-[#f8f5ee] rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h2 className="text-xl font-black text-[#1e2229]">
                        Grandes Actualités Financières & Nouveautés en Direct
                      </h2>
                      <p className="text-xs text-[#6e685f]">
                        Flux continu d'actualités pour informer les investisseurs des décisions stratégiques et des mouvements de marché
                      </p>
                    </div>
                    <span className="text-xs font-bold bg-[#dfd8cc] px-3 py-1 rounded-full text-[#1e2229]">
                      {data.articles.length} actualités récentes
                    </span>
                  </div>

                  {/* Liste des Actualités en GRANDS TITRES LISIBLES */}
                  <div className="space-y-3.5">
                    {data.articles.length === 0 && (
                      <p className="rounded-xl border border-[#ded7cc] bg-white p-5 text-sm text-[#6e685f]">
                        Aucun article vérifié n'est disponible pour cette société. Les actualités ne sont pas fabriquées en remplacement.
                      </p>
                    )}
                    {data.articles.map((art) => (
                      <div 
                        key={art.id} 
                        className={`p-4 rounded-xl border transition hover:shadow-md ${
                          art.is_crisis_alert 
                            ? "bg-rose-50/80 border-rose-300" 
                            : "bg-white border-[#ded7cc]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                art.sentiment_score > 0.1 
                                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300" 
                                  : (art.sentiment_score < -0.1 ? "bg-rose-100 text-rose-800 border border-rose-300" : "bg-stone-100 text-stone-700 border border-stone-300")
                              }`}>
                                {art.sentiment_score > 0.1 ? "Favorable" : (art.sentiment_score < -0.1 ? "Alerte Risque" : "Neutre")}
                              </span>
                              <span className="text-[11px] text-[#7a7368] font-medium">
                                Source : {art.source}
                              </span>
                            </div>

                            {/* GRAND TITRE VISIBLE */}
                            <h3 className="text-base font-bold text-[#1e2229] leading-snug hover:text-emerald-700">
                              <a href={art.url} target="_blank" rel="noreferrer">
                                {art.title}
                              </a>
                            </h3>

                            <p className="text-xs text-[#5c564c] line-clamp-2">
                              {art.content}
                            </p>
                          </div>

                          <a
                            href={art.url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#ede8e1] hover:bg-[#dfd8cc] text-xs font-bold text-[#1e2229] shrink-0 transition"
                          >
                            Lire l'article &rarr;
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === "guide" && (
              <div className="space-y-5">
                <section className="bg-white rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <h2 className="text-xl font-black text-[#1e2229]">Guide de lecture & fiabilité du modèle</h2>
                  <p className="mt-2 text-sm text-[#5c564c]">
                    Les chiffres décrivent des données de marché et une expérience de machine learning. Ils ne constituent pas une recommandation personnalisée, une probabilité de profit ou une garantie de protection.
                  </p>
                </section>

                <section className="bg-[#f8f5ee] rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-black text-[#1e2229]">Quelle est l'exactitude mesurée ?</h3>
                      <p className="text-xs text-[#6e685f] mt-1">
                        L'exactitude est la part des signaux de classe correctement prédits sur la période de test tenue à l'écart de l'entraînement.
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                      {data.model_evaluation ? "Mesure expérimentale" : "Non évalué"}
                    </span>
                  </div>
                  {data.model_evaluation ? (
                    <>
                      {Number.isFinite(accuracyValue) && Number.isFinite(baselineValue) && (
                        <p className={`mt-4 rounded-lg border p-3 text-xs font-semibold ${
                          accuracyValue > baselineValue + 1
                            ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                            : (accuracyValue > baselineValue ? "border-amber-300 bg-amber-50 text-amber-950" : "border-rose-300 bg-rose-50 text-rose-900")
                        }`}>
                          {accuracyValue <= baselineValue + 1
                            ? `Le modèle ne montre pas d'avantage convaincant sur la référence naïve (${data.model_evaluation.test_accuracy} contre ${data.model_evaluation.majority_class_baseline}). L'écart est inférieur ou égal à 1 point de pourcentage.`
                            : `Le modèle dépasse de plus d'un point la référence naïve (${data.model_evaluation.test_accuracy} contre ${data.model_evaluation.majority_class_baseline}), mais cela ne suffit pas à démontrer une rentabilité exploitable.`}
                        </p>
                      )}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">
                        {[
                          { label: "Exactitude test", value: data.model_evaluation.test_accuracy ?? "N/D", help: "Part des 4 classes prédites correctement." },
                          { label: "Référence naïve", value: data.model_evaluation.majority_class_baseline ?? "N/D", help: "Exactitude obtenue en prédisant toujours la classe la plus fréquente." },
                          { label: "Exactitude équilibrée", value: data.model_evaluation.balanced_accuracy ?? "N/D", help: "Moyenne des rappels par classe; utile si les classes sont déséquilibrées." },
                          { label: "F1 macro", value: data.model_evaluation.macro_f1 ?? "N/D", help: "Moyenne du F1 par classe, sans favoriser les classes majoritaires." },
                          { label: "Précision pondérée", value: data.model_evaluation.precision ?? "N/D", help: "Parmi les classes prédites, proportion correcte, pondérée par leur fréquence." },
                          { label: "Rappel pondéré", value: data.model_evaluation.recall ?? "N/D", help: "Part des exemples réels détectés, pondérée par leur fréquence." },
                          { label: "F1 pondéré", value: data.model_evaluation.f1_score ?? "N/D", help: "Moyenne harmonique de la précision et du rappel, pondérée par classe." },
                          { label: "Erreur du score", value: typeof data.model_evaluation.score_mae === "number" ? `${data.model_evaluation.score_mae.toFixed(2)} pts` : "N/D", help: "Erreur absolue moyenne du score cible 0–100; ce n'est pas une erreur de prix." },
                        ].map((metric) => (
                          <div key={metric.label} title={metric.help} className="rounded-xl border border-[#ded7cc] bg-white p-3">
                            <span className="block text-[10px] font-semibold text-[#6e685f]">{metric.label}</span>
                            <strong className="mt-1 block text-xl font-black text-[#1e2229]">{metric.value}</strong>
                          </div>
                        ))}
                      </div>
                      <dl className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-[#5c564c]">
                        <div><dt className="font-bold text-[#1e2229]">Observations</dt><dd>{data.model_evaluation.train_samples ?? "N/D"} apprentissage · {data.model_evaluation.test_samples ?? "N/D"} test</dd></div>
                        <div><dt className="font-bold text-[#1e2229]">Période de test</dt><dd>{data.model_evaluation.test_start_date || "N/D"} – {data.model_evaluation.test_end_date || "N/D"}</dd></div>
                        <div><dt className="font-bold text-[#1e2229]">Horizon / définition de la cible</dt><dd>{data.model_evaluation.target_definition || `${data.model_evaluation.target_horizon_trading_days ?? "N/D"} séances; classes dérivées du rendement futur observé.`}</dd></div>
                        <div><dt className="font-bold text-[#1e2229]">Méthode / source</dt><dd>{data.model_evaluation.validation_method || "N/D"} · {data.model_evaluation.data_source || "N/D"}</dd></div>
                        <div><dt className="font-bold text-[#1e2229]">Entraînement du modèle</dt><dd>{data.model_evaluation.trained_at || "N/D"} · v{data.model_evaluation.version || "N/D"}</dd></div>
                      </dl>
                      {data.prediction.myfinance_details?.class_probabilities && (
                        <div className="mt-4 rounded-xl border border-[#ded7cc] bg-white p-4">
                          <strong className="text-xs text-[#1e2229]">Probabilités de classe affichées par le modèle</strong>
                          <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#5c564c]">
                            {Object.entries(data.prediction.myfinance_details.class_probabilities).map(([label, probability]) => (
                              <span key={label}>{label}: <strong>{probability.toFixed(1)}%</strong></span>
                            ))}
                          </div>
                          <p className="mt-2 text-[10px] text-[#7a7368]">Ces probabilités softmax ne sont pas calibrées et ne correspondent pas à l'exactitude historique du modèle.</p>
                        </div>
                      )}
                      <p className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                        Comparez toujours l'exactitude à la référence naïve. Une mesure proche de la référence, ou sous celle-ci, ne montre pas que le modèle ajoute de la valeur. Cette validation ne remplace pas un backtest de stratégie incluant frais, glissement et risque.
                      </p>
                    </>
                  ) : (
                    <p className="mt-4 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">
                      Aucun rapport d'évaluation chargé. {evaluationError || "Entraînez le modèle puis actualisez la page pour publier les mesures."} Aucune exactitude n'est supposée.
                    </p>
                  )}
                  {untrainedFeatures.length > 0 && (
                    <p className="mt-3 text-xs text-amber-900">
                      Features désactivées car absentes des exemples d'entraînement : {untrainedFeatures.join(", ")}.
                    </p>
                  )}
                </section>

                <section className="bg-white rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <h3 className="text-lg font-black text-[#1e2229]">Comprendre les variables du modèle</h3>
                  <div className="mt-4 divide-y divide-[#eae3d7]">
                    {[
                      ["Variations 1 / 5 / 20 séances", "Changement du cours sur la période, exprimé en pourcentage. Une hausse passée n'implique pas une hausse future."],
                      ["Cours / moyenne mobile 20 ou 50 séances", "Ratio du dernier cours sur la moyenne récente. Au-dessus de 1 signifie que le cours est supérieur à sa moyenne."],
                      ["Volatilité annualisée", "Dispersion historique des rendements, annualisée. Ce n'est pas la probabilité de perte."],
                      ["P/E normalisé", "Prix/bénéfice divisé par 50 pour l'entrée du modèle. Un P/E absent ou négatif doit être interprété avec prudence."],
                      ["Sentiment & drapeaux de crise", "Le modèle actuel ne les a pas appris à partir d'exemples historiques fiables; ils sont désactivés et ne doivent pas influencer le signal."],
                      ["Capitalisation boursière", "Valeur de marché indicative de l'entreprise; T = milliers de milliards, B = milliards. Elle ne mesure pas à elle seule la qualité."],
                      ["Variation du jour", "Changement de prix rapporté par la source. Marché fermé ou données retardées peuvent affecter sa fraîcheur."],
                    ].map(([label, explanation]) => (
                      <div key={label} className="grid grid-cols-1 md:grid-cols-[230px_1fr] gap-2 py-3 text-xs">
                        <strong className="text-[#1e2229]">{label}</strong>
                        <span className="text-[#5c564c]">{explanation}</span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="bg-[#f8f5ee] rounded-2xl p-6 border border-[#ded7cc] shadow-sm">
                  <h3 className="text-lg font-black text-[#1e2229]">Que signifient les pages ?</h3>
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    {[
                      ["Synthèse", "Cours et variation : marché. Le score continu et l'étiquette de classe sont deux sorties distinctes du réseau et peuvent diverger. Sentiment : moyenne des articles collectés. Pénalité : points internes retirés à la suite d'alertes; ce n'est pas un niveau de risque."],
                      ["Calculateur", "Simulation arithmétique : budget × pourcentage choisi par vous, puis nombre d'actions entières au cours affiché. Frais, fiscalité et variation du cours ne sont pas inclus."],
                      ["Comparateur", "Met en regard les cours, secteurs et scores des deux sociétés sélectionnées. Un score plus élevé ne garantit ni meilleur rendement ni moindre risque."],
                      ["Actualités", "Articles réellement collectés et leur score de sentiment automatique (-1 négatif, 0 neutre, +1 positif). Les erreurs de classification restent possibles."],
                      ["Bandeau d'alerte mondiale", "Événement détecté dans les flux macro collectés, classé par type et gravité heuristique. Vérifiez la source, la date et l'article original; la détection peut manquer ou mal classer un événement."],
                    ].map(([label, explanation]) => (
                      <div key={label} className="rounded-xl border border-[#ded7cc] bg-white p-4">
                        <strong className="block text-[#1e2229]">{label}</strong>
                        <p className="mt-1 text-[#5c564c]">{explanation}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

          </div>

        </main>

      </div>

    </div>
  );
}
