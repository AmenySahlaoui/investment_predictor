"""
MyFinance: Modèle de Deep Learning Propriétaire d'Aide à l'Investissement
Architecturé en PyTorch pour le traitement multi-facteurs (Technique, Fondamental, Sentiment FinBERT, Signaux de Crise).
"""

import os
import json
import torch
import torch.nn as nn
import torch.nn.functional as F
import numpy as np


class FeatureValidationError(ValueError):
    """Raised when live model features cannot be validated safely."""

FEATURE_NAMES = [
    "price_change_1d",       # Variation sur 1 jour (%)
    "price_change_5d",       # Variation sur 5 jours (%)
    "price_change_20d",      # Variation sur 20 jours (%)
    "price_to_sma20",        # Ratio Prix / Moyenne Mobile 20j
    "price_to_sma50",        # Ratio Prix / Moyenne Mobile 50j
    "volatility_30d",        # Volatilité historique sur 30 jours
    "pe_ratio_norm",         # Ratio P/E normalisé
    "market_cap_log",        # Logarithme de la capitalisation boursière
    "sentiment_finbert",     # Score de sentiment FinBERT (-1 à 1)
    "crisis_outage_flag",    # Alerte panne système / bug majeur (0 ou 1)
    "crisis_war_flag",       # Alerte conflit / géopolitique (0 ou 1)
    "crisis_regulatory_flag" # Alerte judiciaire / régulation (0 ou 1)
]

NUM_FEATURES = len(FEATURE_NAMES)

class MyFinanceNet(nn.Module):
    """
    Réseau de neurones profond MyFinance pour la prédiction d'opportunités d'investissement.
    Combine un bloc résiduel avec normalisation par batch et têtes de sortie multi-tâches.
    """
    def __init__(self, input_dim: int = NUM_FEATURES):
        super(MyFinanceNet, self).__init__()
        
        # Couche d'entrée
        self.fc_in = nn.Linear(input_dim, 128)
        self.bn_in = nn.BatchNorm1d(128)
        
        # Bloc d'extraction de représentations latentes
        self.fc1 = nn.Linear(128, 128)
        self.bn1 = nn.BatchNorm1d(128)
        self.drop1 = nn.Dropout(0.2)
        
        self.fc2 = nn.Linear(128, 64)
        self.bn2 = nn.BatchNorm1d(64)
        self.drop2 = nn.Dropout(0.2)
        
        self.fc3 = nn.Linear(64, 32)
        self.bn3 = nn.BatchNorm1d(32)
        
        # Tête 1 : Score continu d'investissement (0 à 100)
        self.score_head = nn.Sequential(
            nn.Linear(32, 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid()  # Produit un float entre 0 et 1 (multiplié par 100)
        )
        
        # Tête 2 : Classification de Recommandation (0=Risqué, 1=À surveiller, 2=Achat, 3=Fort Achat)
        self.class_head = nn.Linear(32, 4)

    def forward(self, x):
        h = F.leaky_relu(self.bn_in(self.fc_in(x)), negative_slope=0.1)
        h = self.drop1(F.leaky_relu(self.bn1(self.fc1(h)), negative_slope=0.1)) + h  # Connexion résiduelle
        h = self.drop2(F.leaky_relu(self.bn2(self.fc2(h)), negative_slope=0.1))
        h = F.leaky_relu(self.bn3(self.fc3(h)), negative_slope=0.1)
        
        score = self.score_head(h) * 100.0
        logits = self.class_head(h)
        return score, logits

class MyFinancePredictor:
    """Wrapper pour charger le modèle MyFinance pré-entraîné et exécuter l'inférence"""
    _instance = None

    def __init__(self, model_path: str = "models/myfinance_model.pth", metadata_path: str = "models/myfinance_metadata.json"):
        self.model = MyFinanceNet()
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model.to(self.device)
        self.is_loaded = False
        self.metadata = {}

        if not os.path.exists(model_path):
            print(f"(!) Modèle MyFinance absent : {model_path}. L'inférence est désactivée.")
        else:
            try:
                try:
                    state_dict = torch.load(model_path, map_location=self.device, weights_only=True)
                except TypeError:
                    state_dict = torch.load(model_path, map_location=self.device)
                self.model.load_state_dict(state_dict)
                self.model.eval()
                self.is_loaded = True
                print(f"[OK] Modèle MyFinance chargé avec succès depuis {model_path}")
            except Exception as e:
                print(f"(!) Erreur chargement modèle MyFinance: {e}")

        if os.path.exists(metadata_path):
            try:
                with open(metadata_path, 'r', encoding='utf-8') as f:
                    self.metadata = json.load(f)
            except Exception:
                pass

    def predict(self, feature_dict: dict) -> dict:
        """
        Prend un dictionnaire de métriques financières et produit la prédiction MyFinance.
        """
        if not self.is_loaded:
            raise RuntimeError("Modèle MyFinance non chargé. Lancez l'entraînement avant l'inférence.")

        if not isinstance(feature_dict, dict):
            raise FeatureValidationError("Les features doivent être fournies sous forme de dictionnaire.")

        features = []
        for name in FEATURE_NAMES:
            if name not in feature_dict or feature_dict[name] is None:
                raise FeatureValidationError(f"Feature obligatoire absente : {name}")
            try:
                val = float(feature_dict[name])
            except (TypeError, ValueError):
                raise FeatureValidationError(f"Feature invalide : {name}")
            if not np.isfinite(val):
                raise FeatureValidationError(f"Feature non finie : {name}")
            features.append(val)

        normalization = self.metadata.get("feature_normalization", {})
        for name in self.metadata.get("untrained_features", []):
            if name in FEATURE_NAMES:
                features[FEATURE_NAMES.index(name)] = 0.0
        effective_features = list(features)
        means = normalization.get("mean")
        stds = normalization.get("std")
        if means is not None and stds is not None:
            means = np.asarray(means, dtype=np.float32)
            stds = np.asarray(stds, dtype=np.float32)
            if len(means) != NUM_FEATURES or len(stds) != NUM_FEATURES:
                raise RuntimeError("Les paramètres de normalisation du modèle sont incomplets.")
            if np.any(stds <= 0) or not np.all(np.isfinite(means)) or not np.all(np.isfinite(stds)):
                raise RuntimeError("Les paramètres de normalisation du modèle sont invalides.")
            features = (np.asarray(features, dtype=np.float32) - means) / stds
        
        feature_array = np.asarray([features], dtype=np.float32)
        x_tensor = torch.from_numpy(feature_array).to(self.device)
        
        self.model.eval()
        with torch.no_grad():
            score_pred, logits_pred = self.model(x_tensor)
            probs = F.softmax(logits_pred, dim=1).cpu().numpy()[0]
            score = float(score_pred.item())
            class_idx = int(np.argmax(probs))
            confidence = float(probs[class_idx]) * 100.0

        rec_labels = ["Risqué / Prudence", "À surveiller", "Achat Favorable", "Fort Achat"]
        recommendation = rec_labels[class_idx]

        return {
            "model_name": f"{self.metadata.get('model_name', 'MyFinance Neural Network')} v{self.metadata.get('version', '2.0.0')}",
            "score": round(score, 1),
            "recommendation": recommendation,
            "confidence": round(confidence, 1),
            "class_probabilities": {
                "Risqué": round(float(probs[0]) * 100, 1),
                "À surveiller": round(float(probs[1]) * 100, 1),
                "Achat": round(float(probs[2]) * 100, 1),
                "Fort Achat": round(float(probs[3]) * 100, 1),
            },
            "training_samples": self.metadata.get("total_samples"),
            "test_accuracy": self.metadata.get("test_accuracy"),
            "feature_inputs": dict(zip(FEATURE_NAMES, effective_features)),
        }
