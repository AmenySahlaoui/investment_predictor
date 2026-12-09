from django.db import models

class Company(models.Model):
    name = models.CharField(max_length=255, unique=True)
    ticker = models.CharField(max_length=20, unique=True, null=True, blank=True, db_index=True) # Ex: AAPL, TSLA, NVDA
    sector = models.CharField(max_length=100, blank=True, null=True)
    current_price = models.FloatField(default=0.0)
    change_percent = models.FloatField(default=0.0)
    pe_ratio = models.FloatField(null=True, blank=True)
    market_cap = models.CharField(max_length=50, blank=True, null=True)
    currency = models.CharField(max_length=10, default='USD')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} ({self.ticker})"

class GlobalMarketAlert(models.Model):
    """Alertes macro mondiales : Guerres, Bugs / Outages majeurs, Crises énergétiques"""
    SEVERITY_CHOICES = [
        ('CRITICAL', 'Critique'),
        ('HIGH', 'Élevée'),
        ('MEDIUM', 'Moyenne'),
    ]
    CATEGORY_CHOICES = [
        ('WAR_GEOPOLITICAL', 'Guerre / Géopolitique'),
        ('TECH_OUTAGE_BUG', 'Bug / Panne Système'),
        ('MACRO_CRISIS', 'Crise Macro-économique'),
        ('REGULATORY_LEGAL', 'Régulation / Justice'),
    ]

    title = models.CharField(max_length=500)
    source = models.CharField(max_length=100, default='News Alert')
    url = models.URLField(max_length=1000, blank=True, null=True)
    severity = models.CharField(max_length=20, choices=SEVERITY_CHOICES, default='HIGH')
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='WAR_GEOPOLITICAL')
    summary = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"[{self.severity}] {self.title[:60]}"

class NewsArticle(models.Model):
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name='articles', null=True, blank=True)
    title = models.CharField(max_length=500)
    url = models.URLField(max_length=1000, unique=True)
    content = models.TextField(blank=True)
    source = models.CharField(max_length=100, default='Yahoo Finance')
    sentiment_score = models.FloatField(default=0.0) # Score FinBERT (-1 à 1)
    is_crisis_alert = models.BooleanField(default=False)
    event_category = models.CharField(max_length=50, default='GENERAL')
    metadata = models.JSONField(default=dict, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-published_at', '-created_at']

    def __str__(self):
        return self.title

class InvestmentPrediction(models.Model):
    company = models.OneToOneField(Company, on_delete=models.CASCADE, related_name='prediction')
    score = models.FloatField(default=50.0) # 0 à 100
    recommendation = models.CharField(max_length=50, default='À surveiller') # Fort Achat, Achat, À surveiller, Risque Élevé
    ai_model_name = models.CharField(max_length=100, default='MyFinance Deep Learning v1.0')
    confidence = models.FloatField(default=85.0)
    myfinance_details = models.JSONField(default=dict, blank=True)
    
    # Décomposition explicable de la prédiction
    fundamental_score = models.FloatField(default=50.0) # Santé financière (P/E, croissance)
    technical_score = models.FloatField(default=50.0)   # Tendance de marché & moyennes mobiles
    sentiment_score = models.FloatField(default=50.0)   # Sentiment FinBERT des actualités
    crisis_penalty = models.FloatField(default=0.0)     # Pénalité en cas d'alerte guerre/outage
    
    # Justifications IA (explicabilité)
    pros = models.JSONField(default=list, blank=True)
    cons = models.JSONField(default=list, blank=True)
    
    # Points historiques pour le graphique du dashboard
    historical_points = models.JSONField(default=list, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.company.ticker} - {self.score}/100 ({self.recommendation})"
