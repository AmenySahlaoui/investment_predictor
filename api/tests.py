import numpy as np
from django.test import TestCase

from myfinance_model import MyFinancePredictor, FeatureValidationError


class MyFinancePredictorTests(TestCase):
    def test_missing_model_never_returns_a_fake_prediction(self):
        predictor = MyFinancePredictor(model_path="missing.pth", metadata_path="missing.json")
        with self.assertRaises(RuntimeError):
            predictor.predict({})

    def test_missing_feature_is_rejected_instead_of_replaced_by_zero(self):
        predictor = MyFinancePredictor(model_path="missing.pth", metadata_path="missing.json")
        predictor.is_loaded = True
        with self.assertRaises(FeatureValidationError):
            predictor.predict({})

    def test_non_finite_feature_is_rejected(self):
        predictor = MyFinancePredictor(model_path="missing.pth", metadata_path="missing.json")
        predictor.is_loaded = True
        features = {
            "price_change_1d": 0.0,
            "price_change_5d": 0.0,
            "price_change_20d": 0.0,
            "price_to_sma20": 1.0,
            "price_to_sma50": 1.0,
            "volatility_30d": 0.2,
            "pe_ratio_norm": 0.5,
            "market_cap_log": 12.0,
            "sentiment_finbert": 0.0,
            "crisis_outage_flag": 0.0,
            "crisis_war_flag": 0.0,
            "crisis_regulatory_flag": np.nan,
        }
        with self.assertRaises(FeatureValidationError):
            predictor.predict(features)
