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

# Configuration Django ORM
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from pyspark.sql import SparkSession
from pyspark.sql.functions import col, udf, regexp_replace, lower, when
from pyspark.sql.types import FloatType, StringType, BooleanType
import feedparser
from bs4 import BeautifulSoup
from transformers import pipeline

# 1. Initialisation du modèle FinBERT pour l'analyse de sentiment
print("--- Chargement du modèle IA FinBERT ---")
try:
    sentiment_pipeline = pipeline("sentiment-analysis", model="ProsusAI/finbert")
except Exception as exc:
    print(f"(!) FinBERT indisponible : {exc}")
    sentiment_pipeline = None

def analyze_sentiment(text):
    if not text or len(text.strip()) == 0:
        return 0.0
    if sentiment_pipeline is None:
        return 0.0
    try:
        res = sentiment_pipeline(text[:512])[0]
        label = res['label'].lower()
        score = res['score']
        if label == 'positive':
            return float(score)
        elif label == 'negative':
            return float(-score)
        return 0.0
    except:
        return 0.0

# User Defined Function (UDF) PySpark pour exécuter l'IA
sentiment_udf = udf(analyze_sentiment, FloatType())

def detect_crisis_udf(text):
    if not text:
        return "GENERAL"
    t = text.lower()
    if any(k in t for k in ['war', 'invasion', 'military', 'missiles', 'sanctions']):
        return "WAR_GEOPOLITICAL"
    if any(k in t for k in ['outage', 'shutdown', 'crash', 'critical bug', 'cyberattack', 'down']):
        return "TECH_OUTAGE_BUG"
    if any(k in t for k in ['antitrust', 'sec probe', 'investigation', 'lawsuit', 'fraud']):
        return "REGULATORY_LEGAL"
    return "GENERAL"

crisis_udf = udf(detect_crisis_udf, StringType())

def run_spark_pipeline():
    print("--- Initialisation de la Session Apache Spark (Big Data Engine) ---")
    spark = SparkSession.builder \
        .appName("FinancialNewsBigDataProcessor") \
        .master("local[*]") \
        .config("spark.driver.bindAddress", "127.0.0.1") \
        .config("spark.driver.host", "127.0.0.1") \
        .getOrCreate()

    # 2. Collecte des données brutes (Flux RSS)
    rss_urls = [
        "https://finance.yahoo.com/news/rssindex",
        "https://news.google.com/rss/search?q=Apple+stock+market&hl=en-US&gl=US&ceid=US:en"
    ]
    
    raw_data = []
    
    for rss_url in rss_urls:
        try:
            feed = feedparser.parse(rss_url)
            for entry in feed.entries[:10]:
                title = entry.get('title', '')
                summary = BeautifulSoup(entry.get('summary', ''), "html.parser").get_text()
                link = entry.get('link', '')
                if title and link:
                    raw_data.append((title, summary, link))
        except Exception as e:
            print(f"(!) Erreur flux RSS {rss_url}: {e}")

    # 3. Création du DataFrame Spark (Moteur Big Data)
    df = spark.createDataFrame(raw_data, ["title", "summary", "url"]).dropDuplicates(["url"])
    print(f"Total d'articles uniques importés dans Spark : {df.count()}")

    # 4. Traitement & Nettoyage Big Data avec Spark SQL
    df_cleaned = df.withColumn("clean_summary", regexp_replace(col("summary"), "[^a-zA-Z0-9 .,!?-]", " ")) \
                   .filter(col("title").isNotNull())

    # 5. Détection distribuée des crises & sentiment FinBERT
    print("--- Traitement IA distribué avec Spark UDF ---")
    df_analyzed = df_cleaned \
        .withColumn("sentiment_score", sentiment_udf(col("title"))) \
        .withColumn("event_category", crisis_udf(col("title"))) \
        .withColumn("is_crisis_alert", when(col("event_category") != "GENERAL", True).otherwise(False))

    # Affichage des métriques Spark dans le terminal
    df_analyzed.select("title", "sentiment_score", "event_category", "is_crisis_alert").show(5, truncate=False)

    # 6. Sauvegarde des résultats dans PostgreSQL via Django ORM
    from api.models import Company, NewsArticle, InvestmentPrediction
    
    company, _ = Company.objects.get_or_create(
        ticker="AAPL",
        defaults={
            "name": "Apple Inc.", 
            "sector": "Technologie",
            "current_price": 0.0,
            "change_percent": 0.0,
            "pe_ratio": None,
            "market_cap": ""
        }
    )

    collected_rows = df_analyzed.collect()
    new_articles = 0

    for row in collected_rows:
        if not NewsArticle.objects.filter(url=row['url']).exists():
            NewsArticle.objects.create(
                company=company,
                title=row['title'],
                url=row['url'],
                content=row['clean_summary'],
                source='Yahoo Finance RSS',
                sentiment_score=row['sentiment_score'],
                event_category=row['event_category'],
                is_crisis_alert=row['is_crisis_alert']
            )
            new_articles += 1

    print(f"[OK] Pipeline Spark terminé : {new_articles} nouveaux articles enregistrés dans PostgreSQL")

    # Mise à jour de la prédiction globale
    articles = company.articles.all()
    if articles.exists():
        avg_score = sum([a.sentiment_score for a in articles]) / articles.count()
        score_pct = round((avg_score + 1) * 50, 1)
        crisis_count = articles.filter(is_crisis_alert=True).count()
        rec = "Fort Achat" if score_pct >= 75 and crisis_count == 0 else ("Achat Favorable" if score_pct >= 60 else ("À surveiller" if score_pct >= 40 else "Risqué / Prudence"))
        
        InvestmentPrediction.objects.update_or_create(
            company=company,
            defaults={
                'score': score_pct, 
                'recommendation': rec,
                'sentiment_score': score_pct,
                'pros': ["Analyse distribuée Spark complétée avec succès."],
                'cons': [f"{crisis_count} alerte(s) de crise détectée(s)"] if crisis_count > 0 else []
            }
        )
        print(f"[OK] Score calculé avec Spark : {score_pct}% ({rec})")

    spark.stop()

if __name__ == '__main__':
    run_spark_pipeline()