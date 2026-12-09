from rest_framework import serializers
from .models import Company, NewsArticle, InvestmentPrediction, GlobalMarketAlert

class GlobalMarketAlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = GlobalMarketAlert
        fields = ['id', 'title', 'source', 'url', 'severity', 'category', 'summary', 'is_active', 'created_at']

class NewsArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsArticle
        fields = [
            'id', 'title', 'url', 'content', 'source', 
            'sentiment_score', 'is_crisis_alert', 'event_category', 
            'metadata', 'published_at', 'created_at'
        ]

class InvestmentPredictionSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvestmentPrediction
        fields = [
            'score', 'recommendation', 'ai_model_name', 'confidence', 'myfinance_details',
            'fundamental_score', 'technical_score', 'sentiment_score', 'crisis_penalty',
            'pros', 'cons', 'historical_points', 'updated_at'
        ]

class CompanySerializer(serializers.ModelSerializer):
    articles = NewsArticleSerializer(many=True, read_only=True)
    prediction = InvestmentPredictionSerializer(read_only=True)

    class Meta:
        model = Company
        fields = [
            'id', 'name', 'ticker', 'sector', 
            'current_price', 'change_percent', 'pe_ratio', 'market_cap', 'currency',
            'created_at', 'updated_at', 'articles', 'prediction'
        ]
