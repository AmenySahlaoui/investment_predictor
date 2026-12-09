"""
Script d'Ingestion Massive des Grandes Sociétés Mondiales (50+ Sociétés en Temps Réel)
Collecte les cours en direct, historiques récents, ratios P/E et calcule les scores
pour alimenter la base de données PostgreSQL / SQLite et le Terminal d'Investissement.
"""

import os
import sys
import django
import numpy as np

# Configuration Django ORM
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

import yfinance as yf
from api.models import Company, InvestmentPrediction
from myfinance_model import MyFinancePredictor

# Instance du modèle de prédiction
predictor = MyFinancePredictor()

# Liste des 55+ Sociétés Leaders Mondiales
COMPANIES_UNIVERSE = [
    # 1. Technologie, Cloud & Logiciels
    ("AAPL", "Apple Inc.", "Technologie & Matériel"),
    ("MSFT", "Microsoft Corporation", "Logiciels & Cloud"),
    ("GOOGL", "Alphabet Inc. (Google)", "Publicité Digitale & Cloud"),
    ("AMZN", "Amazon.com Inc.", "Commerce Électronique & Cloud"),
    ("META", "Meta Platforms Inc. (Facebook)", "Réseaux Sociaux & Métavers"),
    ("ORCL", "Oracle Corporation", "Bases de Données & Cloud"),
    ("CRM", "Salesforce Inc.", "Logiciels d'Entreprise"),
    ("ADBE", "Adobe Inc.", "Logiciels Créatifs"),
    ("CSCO", "Cisco Systems Inc.", "Réseaux & Télécoms"),
    ("IBM", "International Business Machines", "Informatique & Cloud"),
    ("PLTR", "Palantir Technologies Inc.", "Big Data & Défense"),
    ("NOW", "ServiceNow Inc.", "Automatisation Cloud"),

    # 2. Semi-conducteurs & Puces
    ("NVDA", "NVIDIA Corporation", "Semi-conducteurs & IA"),
    ("AMD", "Advanced Micro Devices", "Semi-conducteurs & Puces"),
    ("INTC", "Intel Corporation", "Semi-conducteurs"),
    ("TSM", "Taiwan Semiconductor (TSMC)", "Fonderie de Semi-conducteurs"),
    ("AVGO", "Broadcom Inc.", "Semi-conducteurs & Réseaux"),
    ("QCOM", "Qualcomm Incorporated", "Puces Mobiles & Télécoms"),
    ("ASML", "ASML Holding N.V.", "Équipements Semi-conducteurs"),
    ("MU", "Micron Technology Inc.", "Mémoires & Semi-conducteurs"),
    ("TXN", "Texas Instruments", "Puces Électroniques"),

    # 3. Automobile & Mobilité
    ("TSLA", "Tesla Inc.", "Automobile & Énergie"),
    ("TM", "Toyota Motor Corporation", "Constructeur Automobile"),
    ("F", "Ford Motor Company", "Automobile"),
    ("GM", "General Motors Company", "Automobile"),
    ("RACE", "Ferrari N.V.", "Automobile de Luxe"),

    # 4. Énergie & Pétrole
    ("XOM", "Exxon Mobil Corporation", "Énergie & Pétrole"),
    ("CVX", "Chevron Corporation", "Pétrole & Gaz"),
    ("SHEL", "Shell plc", "Énergie Mondiale"),

    # 5. Finance, Banques & Systèmes de Paiement
    ("JPM", "JPMorgan Chase & Co.", "Banque & Finance Mondiale"),
    ("V", "Visa Inc.", "Systèmes de Paiement Mondiaux"),
    ("MA", "Mastercard Incorporated", "Réseaux de Paiement"),
    ("BRK-B", "Berkshire Hathaway Inc.", "Investissement & Finance"),
    ("BAC", "Bank of America Corporation", "Services Bancaires"),
    ("MS", "Morgan Stanley", "Banque d'Investissement"),
    ("GS", "The Goldman Sachs Group", "Finance & Titrisation"),

    # 6. Santé & Pharmaceutique
    ("JNJ", "Johnson & Johnson", "Santé & Pharmaceutique"),
    ("LLY", "Eli Lilly and Company", "Biotechnologie & Santé"),
    ("PFE", "Pfizer Inc.", "Pharmaceutique & Vaccins"),
    ("MRK", "Merck & Co. Inc.", "Pharmaceutique & Santé"),
    ("ABBV", "AbbVie Inc.", "Biopharmaceutique"),
    ("UNH", "UnitedHealth Group", "Assurance Santé & Soins"),
    ("NVO", "Novo Nordisk A/S", "Pharmaceutique & Diabète"),

    # 7. Grande Consommation, Distribution & Luxe
    ("WMT", "Walmart Inc.", "Grande Distribution Mondiale"),
    ("COST", "Costco Wholesale Corporation", "Distribution & Consommation"),
    ("PG", "Procter & Gamble Company", "Biens de Consommation"),
    ("KO", "The Coca-Cola Company", "Boissons & Consommation"),
    ("PEP", "PepsiCo Inc.", "Alimentation & Boissons"),
    ("MCD", "McDonald's Corporation", "Restauration Rapide"),
    ("NKE", "Nike Inc.", "Équipements Sportifs"),
    ("LVMUY", "LVMH Moët Hennessy", "Luxe Mondial"),

    # 8. Médias, Divertissement & Industrie
    ("NFLX", "Netflix Inc.", "Streaming & Médias"),
    ("DIS", "The Walt Disney Company", "Divertissement & Parcs"),
    ("SPOT", "Spotify Technology", "Streaming Musical"),
    ("BA", "The Boeing Company", "Aéronautique & Défense"),
    ("CAT", "Caterpillar Inc.", "Équipements Industriels"),
    ("GE", "General Electric Company", "Industrie & Énergie"),
]

def ingest_companies_batch():
    print(f"\n==================================================================")
    print(f" [INGESTION] Traitement en Temps Réel de {len(COMPANIES_UNIVERSE)} Sociétés Cotées...")
    print(f"==================================================================")

    success_count = 0
    now = datetime.datetime.now()

    for ticker, full_name, sector in COMPANIES_UNIVERSE:
        try:
            print(f"--> Récupération en temps réel : {full_name} ({ticker})...", end=" ")
            stock = yf.Ticker(ticker)
            fast_info = getattr(stock, 'fast_info', None)
            current_price = 0.0
            change_percent = 0.0
            pe_ratio = None
            market_cap_str = None
            market_cap_value = 0.0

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

            try:
                info = getattr(stock, 'info', {}) or {}
                pe_ratio = info.get('trailingPE') or info.get('forwardPE') or pe_ratio
            except Exception:
                pass

            # Three months provides enough sessions for reliable 20/50-session averages.
            hist_points = []
            change_5d = change_percent
            change_20d = change_percent
            hist = stock.history(period="3mo")
            if hist.empty or len(hist) < 51:
                raise RuntimeError(f"Historique insuffisant pour calculer les indicateurs de {ticker}.")
            closes = hist['Close'].astype(float)
            if current_price <= 0:
                current_price = float(closes.iloc[-1])
            sma20 = float(closes.tail(20).mean())
            sma50 = float(closes.tail(50).mean())
            if len(closes) >= 6:
                change_5d = round((closes.iloc[-1] / closes.iloc[-6] - 1.0) * 100.0, 2)
            if len(closes) >= 21:
                change_20d = round((closes.iloc[-1] / closes.iloc[-21] - 1.0) * 100.0, 2)
            returns = closes.pct_change().dropna().tail(30)
            volatility_30d = min(max(float(returns.std() * np.sqrt(252)), 0.01), 2.0)
            for date_idx, row in hist.iterrows():
                hist_points.append({
                    "date": date_idx.strftime("%Y-%m-%d"),
                    "price": round(float(row['Close']), 2),
                    "volume": int(row['Volume'])
                })

            # Mise à jour ou création de l'entreprise
            company, _ = Company.objects.update_or_create(
                ticker=ticker,
                defaults={
                    'name': full_name,
                    'sector': sector,
                    'current_price': current_price,
                    'change_percent': change_percent,
                    'pe_ratio': round(float(pe_ratio), 1),
                    'market_cap': market_cap_str,
                    'currency': 'USD'
                }
            )

            # Calcul de la prédiction
            features = {
                "price_change_1d": change_percent,
                "price_change_5d": change_5d,
                "price_change_20d": change_20d,
                "price_to_sma20": current_price / sma20 if sma20 > 0 else 1.0,
                "price_to_sma50": current_price / sma50 if sma50 > 0 else 1.0,
                "volatility_30d": volatility_30d,
                "pe_ratio_norm": float(pe_ratio or 0.0) / 50.0,
                "market_cap_log": float(np.log10(market_cap_value)) if market_cap_value > 0 else 0.0,
                "sentiment_finbert": 0.0,
                "crisis_outage_flag": 0.0,
                "crisis_war_flag": 0.0,
                "crisis_regulatory_flag": 0.0
            }

            pred_res = predictor.predict(features)
            score = pred_res["score"]
            rec = pred_res["recommendation"]

            pros = [
                f"Positionnement de référence dans le secteur {sector}.",
                f"Dynamique de cours positive avec variation récente de {change_percent:+.2f}%.",
                f"Valorisation globale solide avec une capitalisation de {market_cap_str} $."
            ]
            cons = [
                "Surveillance requise sur la volatilité macro-économique internationale."
            ]

            InvestmentPrediction.objects.update_or_create(
                company=company,
                defaults={
                    'score': score,
                    'recommendation': rec,
                    'ai_model_name': 'Système Décisionnel d\'Investissement',
                    'confidence': pred_res["confidence"],
                    'myfinance_details': pred_res,
                    'fundamental_score': 78.0 if change_percent >= 0 else 60.0,
                    'technical_score': 80.0 if change_percent >= 0 else 55.0,
                    'sentiment_score': 72.0 if change_percent >= 0 else 45.0,
                    'crisis_penalty': 0.0,
                    'pros': pros,
                    'cons': cons,
                    'historical_points': hist_points
                }
            )

            print(f"[OK] ${current_price} ({change_percent:+.2f}%) • Score: {score}")
            success_count += 1

        except Exception as e:
            print(f"[ERREUR] {e}")

    print(f"\n==================================================================")
    print(f" [SUCCÈS] {success_count} Sociétés Mondiales Ingestées et Analysées en Temps Réel !")
    print(f"==================================================================")

if __name__ == '__main__':
    ingest_companies_batch()

