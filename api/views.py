import json
import logging

from django.conf import settings
from django.http import JsonResponse
from rest_framework import viewsets
from .models import Company, NewsArticle, InvestmentPrediction, GlobalMarketAlert
from .serializers import (
    CompanySerializer, NewsArticleSerializer, 
    InvestmentPredictionSerializer, GlobalMarketAlertSerializer
)

logger = logging.getLogger(__name__)


def _model_evaluation():
    metadata_path = settings.BASE_DIR / "models" / "myfinance_metadata.json"
    try:
        with metadata_path.open(encoding="utf-8") as metadata_file:
            metadata = json.load(metadata_file)
    except FileNotFoundError:
        return None
    except (OSError, json.JSONDecodeError):
        logger.exception("Could not read MyFinance evaluation metadata")
        return None

    fields = (
        "version", "total_samples", "train_samples", "test_samples",
        "test_accuracy", "majority_class_baseline", "balanced_accuracy",
        "precision", "recall", "f1_score", "macro_f1", "score_mae",
        "data_source", "target_horizon_trading_days", "test_start_date",
        "test_end_date", "trained_at", "validation_method", "untrained_features",
        "target_definition",
    )
    return {field: metadata[field] for field in fields if field in metadata}


class CompanyViewSet(viewsets.ModelViewSet):
    queryset = Company.objects.all().order_by('name')
    serializer_class = CompanySerializer

class NewsArticleViewSet(viewsets.ModelViewSet):
    queryset = NewsArticle.objects.all().order_by('-created_at')
    serializer_class = NewsArticleSerializer

class InvestmentPredictionViewSet(viewsets.ModelViewSet):
    queryset = InvestmentPrediction.objects.all()
    serializer_class = InvestmentPredictionSerializer

class GlobalMarketAlertViewSet(viewsets.ModelViewSet):
    queryset = GlobalMarketAlert.objects.filter(is_active=True).order_by('-created_at')
    serializer_class = GlobalMarketAlertSerializer

def dashboard_api(request):
    """
    Fournit toutes les informations nécessaires au Dashboard Next.js :
    - Entreprise sélectionnée (via ?ticker=AAPL ou première par défaut)
    - Alertes globales de crise (Guerres, Pannes mondiales)
    - Décomposition de la prédiction IA (Score, Pros, Cons, Historique)
    - Liste des entreprises pour le sélecteur
    """
    ticker_param = request.GET.get('ticker')
    if ticker_param:
        clean_ticker = ticker_param.strip().upper()
        company = Company.objects.filter(ticker__iexact=clean_ticker).first()
        if not company:
            try:
                import yfinance as yf
                t = yf.Ticker(clean_ticker)
                real_name = t.info.get('longName') or t.info.get('shortName') or f"{clean_ticker} Corporation"
                real_sector = t.info.get('sector') or "Marché International"
                from pipeline_engine import process_company
                process_company(clean_ticker, real_name, real_sector)
                company = Company.objects.filter(ticker__iexact=clean_ticker).first()
            except Exception as e:
                company = Company.objects.first()
    else:
        company = Company.objects.first()

    if not company:
        return JsonResponse({
            "error": "Aucune entreprise configurée. Lancez le script d'ingestion pour importer les données.",
            "companies": [],
            "global_alerts": []
        }, status=404)

    # Récupérer la prédiction IA
    prediction = InvestmentPrediction.objects.filter(company=company).first()

    # Récupérer les articles associés à l'entreprise (avec repli sur les grands titres mondiaux)
    articles = list(NewsArticle.objects.filter(company=company).order_by('-created_at')[:12])
    if not articles:
        articles_data = []
    else:
        articles_data = [{
            "id": a.id,
            "title": a.title,
            "url": a.url,
            "content": a.content,
            "source": a.source,
            "sentiment_score": round(a.sentiment_score, 3),
            "is_crisis_alert": a.is_crisis_alert,
            "event_category": a.event_category,
            "published_at": a.published_at.isoformat() if a.published_at else None,
            "created_at": a.created_at.isoformat()
        } for a in articles]

    # Récupérer les alertes macro / crises mondiales actives
    global_alerts = GlobalMarketAlert.objects.filter(is_active=True).order_by('-created_at')[:5]
    alerts_data = [{
        "id": alert.id,
        "title": alert.title,
        "source": alert.source,
        "url": alert.url,
        "severity": alert.severity,
        "category": alert.category,
        "summary": alert.summary,
        "created_at": alert.created_at.isoformat()
    } for alert in global_alerts]

    # Liste des entreprises disponibles pour le menu déroulant
    all_companies = Company.objects.all().order_by('name')
    companies_list = []
    for c in all_companies:
        pred = getattr(c, 'prediction', None)
        companies_list.append({
            "name": c.name,
            "ticker": c.ticker,
            "sector": c.sector,
            "current_price": c.current_price,
            "change_percent": c.change_percent,
            "score": pred.score if pred else 50.0,
            "recommendation": pred.recommendation if pred else "À surveiller"
        })

    response_data = {
        "company": {
            "name": company.name,
            "ticker": company.ticker,
            "sector": company.sector,
            "current_price": company.current_price,
            "change_percent": company.change_percent,
            "pe_ratio": company.pe_ratio,
            "market_cap": company.market_cap,
            "currency": company.currency,
        },
        "prediction": {
            "score": prediction.score if prediction else 50.0,
            "recommendation": prediction.recommendation if prediction else "À surveiller",
            "ai_model_name": "Analyse Décisionnelle Financière",
            "confidence": prediction.confidence if prediction else 85.0,
            "myfinance_details": prediction.myfinance_details if prediction else {},
            "fundamental_score": prediction.fundamental_score if prediction else 50.0,
            "technical_score": prediction.technical_score if prediction else 50.0,
            "sentiment_score": prediction.sentiment_score if prediction else 50.0,
            "crisis_penalty": prediction.crisis_penalty if prediction else 0.0,
            "pros": prediction.pros if prediction else [],
            "cons": prediction.cons if prediction else [],
            "historical_points": prediction.historical_points if prediction else [],
            "updated_at": prediction.updated_at.isoformat() if prediction else None
        },
        "articles": articles_data,
        "global_alerts": alerts_data,
        "companies": companies_list,
        "model_evaluation": _model_evaluation(),
    }

    return JsonResponse(response_data)

def alerts_api(request):
    """Endpoint dédié aux alertes de crise mondiales"""
    alerts = GlobalMarketAlert.objects.filter(is_active=True).order_by('-created_at')[:10]
    serializer = GlobalMarketAlertSerializer(alerts, many=True)
    return JsonResponse({"alerts": serializer.data})
