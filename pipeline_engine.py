"""
Financial Ingestion & AI Investment Decision Engine
Collecte les données financières (yfinance), les actualités ouvertes (RSS/Google News),
détecte les crises (guerres, pannes, bugs majeurs) et calcule un score d'investissement multi-facteurs explicable.
"""

import os
import sys

# Ensure UTF-8 output on Windows console
try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

import django
import datetime
import numpy as np
from typing import Dict, List, Tuple
import feedparser
from bs4 import BeautifulSoup

# Initialisation Django ORM
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

import yfinance as yf
from api.models import Company, NewsArticle, InvestmentPrediction, GlobalMarketAlert
from myfinance_model import MyFinancePredictor

# Instance globale du modèle MyFinance
myfinance_engine = MyFinancePredictor()

# Définition des mots-clés d'événements critiques (Guerres, Pannes, Scandales)
CRISIS_KEYWORDS = {
    'WAR_GEOPOLITICAL': [
        'war', 'invasion', 'military', 'missiles', 'sanctions', 
        'geopolitical', 'conflict', 'embargo', 'guerre', 'frappe'
    ],
    'TECH_OUTAGE_BUG': [
        'outage', 'shutdown', 'crash', 'critical bug', 'security breach', 
        'cyberattack', 'ransomware', 'down', 'disruption', 'panne', 'faille'
    ],
    'REGULATORY_LEGAL': [
        'antitrust', 'sec probe', 'investigation', 'lawsuit', 'fraud', 
        'indictment', 'fine', 'procès', 'amende'
    ],
    'EARNINGS_FINANCIAL': [
        'record revenue', 'earnings beat', 'profit surge', 'guidance cut', 
        'revenue drop', 'bénéfice', 'dividende'
    ]
}

# Initialisation du modèle IA FinBERT (avec fallback léger si nécessaire)
_finbert_pipeline = None

def get_finbert_pipeline():
    global _finbert_pipeline
    if _finbert_pipeline is None:
        try:
            print("--> Chargement du modèle IA FinBERT (ProsusAI/finbert)...")
            from transformers import pipeline
            _finbert_pipeline = pipeline("sentiment-analysis", model="ProsusAI/finbert")
            print("[OK] Modèle FinBERT opérationnel.")
        except Exception as e:
            print(f"(!) Impossible de charger FinBERT en local ({e}). Utilisation du classificateur de sentiment heuristique.")
            _finbert_pipeline = "HEURISTIC"
    return _finbert_pipeline

def analyze_sentiment(text: str) -> float:
    """Analyse le sentiment financier d'un titre / texte (-1.0 négatif à +1.0 positif)"""
    if not text or len(text.strip()) == 0:
        return 0.0
    
    pipe = get_finbert_pipeline()
    if pipe != "HEURISTIC" and pipe is not None:
        try:
            res = pipe(text[:512])[0]
            label = res['label'].lower()
            score = float(res['score'])
            if label == 'positive':
                return round(score, 3)
            elif label == 'negative':
                return round(-score, 3)
            return 0.0
        except Exception:
            pass

    # Heuristique rapide de secours si FinBERT indisponible
    lower = text.lower()
    positive_words = ['record', 'surge', 'growth', 'profit', 'boost', 'upgrade', 'jump', 'gain', 'strong']
    negative_words = ['drop', 'fall', 'outage', 'loss', 'war', 'crash', 'decline', 'plunge', 'bug', 'risk']
    pos = sum(1 for w in positive_words if w in lower)
    neg = sum(1 for w in negative_words if w in lower)
    if pos > neg:
        return 0.65
    elif neg > pos:
        return -0.65
    return 0.0

def detect_crisis(text: str) -> Tuple[bool, str, str]:
    """Détecte si le texte mentionne une crise (Guerre, Panne / Bug, Régulation)"""
    lower = text.lower()
    for cat, keywords in CRISIS_KEYWORDS.items():
        for kw in keywords:
            if kw in lower:
                severity = "CRITICAL" if cat in ['WAR_GEOPOLITICAL', 'TECH_OUTAGE_BUG'] else "HIGH"
                return True, cat, severity
    return False, 'GENERAL', 'MEDIUM'

def fetch_macro_global_alerts():
    """Collecte les alertes macro-économiques et géopolitiques mondiales (Guerres, Crises)"""
    print("\n--- Collecte des Alertes Mondiales (Guerres / Pannes / Macro) ---")
    macro_feeds = [
        ("BBC World News", "http://feeds.bbci.co.uk/news/world/rss.xml"),
        ("Yahoo Finance Top News", "https://finance.yahoo.com/news/rssindex"),
    ]

    detected_alerts = 0
    for source_name, feed_url in macro_feeds:
        try:
            feed = feedparser.parse(feed_url)
            for entry in feed.entries[:10]:
                title = entry.get('title', '')
                summary = BeautifulSoup(entry.get('summary', ''), "html.parser").get_text()
                link = entry.get('link', '')

                is_crisis, cat, severity = detect_crisis(title + " " + summary)
                if is_crisis and cat in ['WAR_GEOPOLITICAL', 'TECH_OUTAGE_BUG']:
                    alert, created = GlobalMarketAlert.objects.get_or_create(
                        title=title,
                        defaults={
                            'source': source_name,
                            'url': link,
                            'severity': severity,
                            'category': cat,
                            'summary': summary[:400],
                            'is_active': True
                        }
                    )
                    if created:
                        print(f"  [ALERTE MONDIALE DÉTECTÉE] [{cat}] {title[:70]}...")
                        detected_alerts += 1
        except Exception as e:
            print(f"(!) Erreur flux macro {source_name}: {e}")

def process_company(ticker: str, company_name: str, sector: str):
    """Collecte les cours de bourse, les fondamentaux, les news et calcule la prédiction IA pour une entreprise"""
    print(f"\n=======================================================")
    print(f"  Traitement de l'entreprise : {company_name} ({ticker})")
    print(f"=======================================================")

    # 1. Récupération des données financières avec yfinance
    current_price = 0.0
    change_percent = 0.0
    pe_ratio = None
    market_cap_str = None
    change_5d = change_percent
    change_20d = change_percent
    hist_points = []
    sma20 = 0.0
    sma50 = 0.0
    sma30 = 0.0
    volatility_30d = 0.0
    market_cap_value = 0.0

    try:
        stock = yf.Ticker(ticker)
        fast_info = getattr(stock, 'fast_info', None)
        if fast_info:
            current_price = round(float(getattr(fast_info, 'last_price', 0.0) or 0.0), 2)
            prev_close = float(getattr(fast_info, 'previous_close', current_price) or current_price)
            if prev_close > 0:
                change_percent = round(((current_price - prev_close) / prev_close) * 100, 2)
            mcap = getattr(fast_info, 'market_cap', 0) or 0
            market_cap_value = float(mcap) if float(mcap) > 0 else market_cap_value
            if mcap >= 1e12:
                market_cap_str = f"{round(mcap / 1e12, 2)}T"
            elif mcap >= 1e9:
                market_cap_str = f"{round(mcap / 1e9, 2)}B"

        info = getattr(stock, 'info', {}) or {}
        pe_ratio = info.get('trailingPE') or info.get('forwardPE')

        # Three months provides enough sessions for reliable 20/50-session averages.
        hist = stock.history(period="3mo")
        if hist.empty or len(hist) < 51:
            raise RuntimeError(f"Historique insuffisant pour calculer les moyennes et la volatilité de {ticker}.")
        closes = hist['Close'].astype(float)
        if current_price <= 0:
            current_price = float(closes.iloc[-1])
        sma30 = float(closes.mean())
        sma20 = float(closes.tail(20).mean())
        sma50 = float(closes.tail(50).mean())
        if len(closes) >= 6:
            change_5d = round((closes.iloc[-1] / closes.iloc[-6] - 1.0) * 100.0, 2)
        if len(closes) >= 21:
            change_20d = round((closes.iloc[-1] / closes.iloc[-21] - 1.0) * 100.0, 2)
        returns = closes.pct_change().dropna().tail(30)
        import math
        volatility_30d = min(max(float(returns.std() * math.sqrt(252)), 0.01), 2.0)
        for date_idx, row in hist.iterrows():
            hist_points.append({
                "date": date_idx.strftime("%Y-%m-%d"),
                "price": round(float(row['Close']), 2),
                "volume": int(row['Volume'])
            })
        print(f"[OK] Données boursières ({ticker}) : Prix=${current_price} ({change_percent:+0.2f}%), P/E={pe_ratio}, Cap={market_cap_str}")
    except Exception as e:
        raise RuntimeError(f"Impossible d'obtenir des données de marché valides pour {ticker}: {e}") from e

    # Mise à jour ou création de l'entreprise dans PostgreSQL
    company, _ = Company.objects.update_or_create(
        ticker=ticker,
        defaults={
            'name': company_name,
            'sector': sector,
            'current_price': current_price,
            'change_percent': change_percent,
            'pe_ratio': round(float(pe_ratio), 1) if pe_ratio else None,
            'market_cap': market_cap_str,
            'currency': 'USD'
        }
    )

    # 2. Collecte des actualités récentes via RSS & Google News
    rss_queries = [
        f"https://news.google.com/rss/search?q={ticker}+{company_name.split()[0]}+stock+finance&hl=en-US&gl=US&ceid=US:en",
        "https://finance.yahoo.com/news/rssindex"
    ]

    collected_articles = []
    for url in rss_queries:
        try:
            feed = feedparser.parse(url)
            for entry in feed.entries[:8]:
                title = entry.get('title', '')
                summary = BeautifulSoup(entry.get('summary', ''), "html.parser").get_text()
                link = entry.get('link', '')
                if title and link:
                    collected_articles.append((title, summary, link))
        except Exception:
            pass

    # Do not fabricate news. Persisting synthetic headlines would corrupt sentiment and crisis metrics.
    if not collected_articles:
        print(f"[INFO] Aucun article financier vérifié disponible pour {ticker}.")

    # 3. Analyse IA (FinBERT) & Détection de Crises (Bugs, Guerres, Pannes)
    sentiment_scores = []
    crisis_count = 0
    crisis_details = []

    for title, summary, link in collected_articles:
        sentiment = analyze_sentiment(title)
        sentiment_scores.append(sentiment)

        is_crisis, category, severity = detect_crisis(title + " " + summary)
        if is_crisis and category in ['TECH_OUTAGE_BUG', 'WAR_GEOPOLITICAL']:
            crisis_count += 1
            crisis_details.append(title[:80])

        NewsArticle.objects.update_or_create(
            url=link,
            defaults={
                'company': company,
                'title': title,
                'content': summary[:1000],
                'source': 'Financial RSS / Google',
                'sentiment_score': sentiment,
                'is_crisis_alert': is_crisis,
                'event_category': category,
                'metadata': {'severity': severity}
            }
        )

    # 4. Modèle Multi-Facteurs de Prédiction d'Investissement
    # Pilier A : Sentiment des médias (FinBERT)
    avg_sentiment = sum(sentiment_scores) / len(sentiment_scores) if sentiment_scores else 0.0
    sentiment_pillar = round((avg_sentiment + 1) * 50, 1) # normalisé 0 à 100

    # Pilier B : Tendance Technique (Prix vs Moyenne Mobile 30j)
    trend_ratio = (current_price / sma30) if sma30 > 0 else 1.0
    technical_pillar = round(min(max(50 + (trend_ratio - 1.0) * 200, 20.0), 95.0), 1)

    # Pilier C : Santé Fondamentale (P/E rationnel)
    fundamental_pillar = 70.0
    if pe_ratio:
        if 15.0 <= pe_ratio <= 35.0:
            fundamental_pillar = 80.0
        elif pe_ratio < 15.0:
            fundamental_pillar = 85.0 # Valeur sous-évaluée
        else:
            fundamental_pillar = 55.0 # Potentiellement surévalué

    # Pilier D : Pénalité de Crise (Guerre, Panne / Bug majeur)
    crisis_penalty = 0.0
    if crisis_count > 0:
        crisis_penalty = min(crisis_count * 15.0, 35.0)

    # Score Global d'Investissement
    final_score = round(
        (0.35 * fundamental_pillar) + 
        (0.30 * technical_pillar) + 
        (0.25 * sentiment_pillar) - 
        crisis_penalty, 
        1
    )
    final_score = max(min(final_score, 100.0), 0.0)

    # Détermination de la Recommandation
    if final_score >= 75.0 and crisis_penalty == 0:
        recommendation = "Fort Achat"
    elif final_score >= 60.0 and crisis_penalty < 20:
        recommendation = "Achat Favorable"
    elif final_score >= 45.0:
        recommendation = "À surveiller"
    else:
        recommendation = "Risqué / Prudence"

    # Justifications explicables (Pros & Cons)
    pros = []
    cons = []

    if technical_pillar >= 60.0:
        pros.append(f"Tendance boursière haussière : cours au-dessus de la moyenne mobile (${round(sma30, 2)})")
    else:
        cons.append(f"Tendance boursière sous pression : cours sous sa moyenne (${round(sma30, 2)})")

    if avg_sentiment > 0.2:
        pros.append(f"Sentiment médiatique très positif selon FinBERT (+{round(avg_sentiment, 2)})")
    elif avg_sentiment < -0.1:
        cons.append(f"Couverture médiatique prudente ou négative (score FinBERT {round(avg_sentiment, 2)})")

    if pe_ratio and pe_ratio < 35.0:
        pros.append(f"Ratio P/E sain ({round(pe_ratio, 1)}), valorisation solide")
    elif pe_ratio and pe_ratio >= 35.0:
        cons.append(f"Ratio P/E élevé ({round(pe_ratio, 1)}), multiple de valorisation exigeant")

    if crisis_penalty > 0:
        cons.append(f"ALERTE RISQUE : {crisis_count} actualité(s) de crise / bug / panne détectée(s)")

    if not pros:
        pros.append("Solidité sectorielle et positionnement de marché établi.")

    # Inférence du Modèle Deep Learning MyFinance
    myfinance_features = {
        "price_change_1d": change_percent,
        "price_change_5d": change_5d,
        "price_change_20d": change_20d,
        "price_to_sma20": (current_price / sma20) if sma20 > 0 else 1.0,
        "price_to_sma50": (current_price / sma50) if sma50 > 0 else 1.0,
        "volatility_30d": volatility_30d,
        "pe_ratio_norm": float(pe_ratio or 0.0) / 50.0,
        "market_cap_log": float(np.log10(market_cap_value)) if market_cap_value > 0 else 0.0,
        "sentiment_finbert": avg_sentiment,
        "crisis_outage_flag": 1.0 if crisis_count > 0 else 0.0,
        "crisis_war_flag": 1.0 if any(c == 'WAR_GEOPOLITICAL' for _, c, _ in [detect_crisis(t) for t, _, _ in collected_articles]) else 0.0,
        "crisis_regulatory_flag": 1.0 if any(c == 'REGULATORY_LEGAL' for _, c, _ in [detect_crisis(t) for t, _, _ in collected_articles]) else 0.0,
    }
    myfinance_res = myfinance_engine.predict(myfinance_features)
    
    # Utilisation de la prédiction MyFinance
    final_score = myfinance_res["score"]
    recommendation = myfinance_res["recommendation"]
    confidence = myfinance_res["confidence"]

    InvestmentPrediction.objects.update_or_create(
        company=company,
        defaults={
            'score': final_score,
            'recommendation': recommendation,
            'ai_model_name': myfinance_res["model_name"],
            'confidence': confidence,
            'myfinance_details': myfinance_res,
            'fundamental_score': fundamental_pillar,
            'technical_score': technical_pillar,
            'sentiment_score': sentiment_pillar,
            'crisis_penalty': crisis_penalty,
            'pros': pros,
            'cons': cons,
            'historical_points': hist_points
        }
    )

    print(f"[OK] Résultat Prédiction MyFinance : {final_score}/100 [{recommendation}] (Confiance: {confidence}%)")
    print(f"  (Fondamentaux: {fundamental_pillar}, Technique: {technical_pillar}, Sentiment: {sentiment_pillar}, Pénalité: -{crisis_penalty})")

def run_full_pipeline():
    """Lance le pipeline complet pour un panier d'entreprises majeures"""
    print("=================================================================")
    print("   DÉMARRAGE DU PIPELINE IA & BIG DATA D'INVESTISSEMENT")
    print("=================================================================")

    # 1. Alertes mondiales / crises
    fetch_macro_global_alerts()

    # 2. Panier diversifié de 17 entreprises mondiales multi-secteurs (Big Data Universe)
    companies = [
        # Tech, IA & Cloud
        ("AAPL", "Apple Inc.", "Technologie & Matériel"),
        ("MSFT", "Microsoft Corporation", "Logiciel & Cloud IA"),
        ("NVDA", "NVIDIA Corporation", "Semi-conducteurs & IA"),
        ("GOOGL", "Alphabet Inc.", "Publicité Digitale & Cloud"),
        ("AMZN", "Amazon.com Inc.", "E-Commerce & Cloud AWS"),
        ("META", "Meta Platforms Inc.", "Réseaux Sociaux & IA"),
        ("TSLA", "Tesla Inc.", "Automobile & Énergie"),
        ("AMD", "Advanced Micro Devices", "Semi-conducteurs & Puces"),
        ("NFLX", "Netflix Inc.", "Streaming & Médias"),

        # Finance & Systèmes Bancaires
        ("JPM", "JPMorgan Chase & Co.", "Banque & Finance Mondiale"),
        ("V", "Visa Inc.", "Réseaux de Paiement"),
        ("BRK-B", "Berkshire Hathaway Inc.", "Investissement & Finance"),

        # Santé, Énergie & Grande Distribution
        ("JNJ", "Johnson & Johnson", "Santé & Pharmaceutique"),
        ("LLY", "Eli Lilly and Company", "Biotechnologie & Santé"),
        ("XOM", "Exxon Mobil Corporation", "Énergie & Pétrole"),
        ("WMT", "Walmart Inc.", "Grande Distribution"),
        ("COST", "Costco Wholesale", "Distribution & Consommation"),
    ]

    for ticker, name, sector in companies:
        try:
            process_company(ticker, name, sector)
        except Exception as e:
            print(f"(!) Erreur lors du traitement de {ticker}: {e}")

    print("[OK] PIPELINE TERMINE AVEC SUCCES : Donnees pretes pour le Dashboard !")

if __name__ == '__main__':
    run_full_pipeline()
