from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    CompanyViewSet, NewsArticleViewSet, 
    InvestmentPredictionViewSet, GlobalMarketAlertViewSet,
    dashboard_api, alerts_api
)

router = DefaultRouter()
router.register(r'companies', CompanyViewSet)
router.register(r'articles', NewsArticleViewSet)
router.register(r'predictions', InvestmentPredictionViewSet)
router.register(r'alerts', GlobalMarketAlertViewSet)

urlpatterns = [
    path('', include(router.urls)),
    path('dashboard/', dashboard_api, name='dashboard_api'),
    path('dashboard', dashboard_api, name='dashboard_api_noslash'),
    path('breaking-alerts/', alerts_api, name='breaking_alerts_api'),
    path('breaking-alerts', alerts_api, name='breaking_alerts_noslash'),
]
