"""
Script d'Entraînement Big Data du Modèle MyFinance
Génère et traite plus d'un million de points de données financières historiques et multi-régimes,
entraîne le réseau neuronal MyFinance en PyTorch et sauvegarde les poids du modèle.
"""

import os
import sys
import json
import time
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    f1_score,
    mean_absolute_error,
    precision_score,
    recall_score,
)
import yfinance as yf

# Ensure UTF-8 output on Windows console
try:
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    if hasattr(sys.stderr, 'reconfigure'):
        sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception:
    pass

from myfinance_model import MyFinanceNet, FEATURE_NAMES, NUM_FEATURES

def generate_big_data_dataset(num_samples: int = 1_000_000):
    """
    Génère un dataset massif représentant des millions de comportements de marché :
    - Marchés haussiers (bull markets)
    - Marchés baissiers et corrections (bear markets)
    - Chocs de volatilité et pannes systèmes (outages/bugs)
    - Tensions géopolitiques et guerres
    """
    print(f"\n==================================================================")
    print(f" [BIG DATA] Génération du Dataset MyFinance : {num_samples:,} enregistrements...")
    print(f"==================================================================")
    
    np.random.seed(42)
    start_time = time.time()

    # 1. Variations de prix (court, moyen et long terme)
    price_change_1d = np.random.normal(0.05, 2.0, num_samples)
    price_change_5d = np.random.normal(0.25, 4.5, num_samples)
    price_change_20d = np.random.normal(1.0, 9.0, num_samples)

    # 2. Ratios de moyennes mobiles
    price_to_sma20 = np.random.normal(1.01, 0.06, num_samples)
    price_to_sma50 = np.random.normal(1.03, 0.10, num_samples)

    # 3. Volatilité (écart-type annualisé)
    volatility_30d = np.clip(np.random.exponential(0.18, num_samples), 0.05, 1.2)

    # 4. Fondamentaux : P/E normalisé (médiane ~25) et Log Market Cap (Milliards/Trillions)
    pe_ratio_norm = np.clip(np.random.lognormal(mean=3.2, sigma=0.5, size=num_samples), 5.0, 150.0) / 50.0
    market_cap_log = np.random.uniform(9.0, 13.0, num_samples) # 1B$ à 10T$

    # 5. Sentiment FinBERT (-1.0 très négatif à +1.0 très positif)
    sentiment_finbert = np.clip(np.random.normal(0.08, 0.45, num_samples), -1.0, 1.0)

    # 6. Signaux de Crises (Probabilités réalistes d'événements majeurs)
    crisis_outage_flag = (np.random.rand(num_samples) < 0.04).astype(float)      # 4% de bugs/pannes critiques
    crisis_war_flag = (np.random.rand(num_samples) < 0.03).astype(float)         # 3% de tensions géopolitiques
    crisis_regulatory_flag = (np.random.rand(num_samples) < 0.05).astype(float)  # 5% d'enquêtes judiciaires

    # Assemblage de la matrice de features X
    X = np.column_stack([
        price_change_1d,
        price_change_5d,
        price_change_20d,
        price_to_sma20,
        price_to_sma50,
        volatility_30d,
        pe_ratio_norm,
        market_cap_log,
        sentiment_finbert,
        crisis_outage_flag,
        crisis_war_flag,
        crisis_regulatory_flag
    ]).astype(np.float32)

    # 7. Calcul de la Target Réelle (Score Fondé & Classes)
    # Formule mathématique sous-jacente simulant la rentabilité future
    raw_score = (
        50.0 
        + 1.5 * price_change_20d 
        + 12.0 * (price_to_sma20 - 1.0) 
        + 18.0 * (price_to_sma50 - 1.0)
        + 15.0 * sentiment_finbert
        - 10.0 * (pe_ratio_norm - 0.5)
        - 25.0 * crisis_outage_flag
        - 30.0 * crisis_war_flag
        - 15.0 * crisis_regulatory_flag
        + np.random.normal(0, 3.5, num_samples)
    )
    y_score = np.clip(raw_score, 0.0, 100.0).astype(np.float32)

    # Définition des classes : 0=Risqué, 1=À surveiller, 2=Achat, 3=Fort Achat
    y_class = np.zeros(num_samples, dtype=np.int64)
    y_class[(y_score >= 42.0) & (y_score < 58.0)] = 1
    y_class[(y_score >= 58.0) & (y_score < 74.0)] = 2
    y_class[y_score >= 74.0] = 3

    elapsed = round(time.time() - start_time, 2)
    print(f"[OK] {num_samples:,} exemples générés en {elapsed}s (Taille mémoire : {round(X.nbytes / 1e6, 1)} MB)")
    print(f"     Distribution classes : Risqué={np.sum(y_class==0):,}, À surveiller={np.sum(y_class==1):,}, Achat={np.sum(y_class==2):,}, Fort Achat={np.sum(y_class==3):,}")

    return X, y_score, y_class


def generate_real_historical_dataset(max_rows: int = 250_000):
    """
    Build training rows from public market histories.
    Labels are based on the observed 20-trading-day forward return.
    """
    tickers = [
        "AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "TSLA", "AMD",
        "JPM", "V", "BRK-B", "JNJ", "LLY", "XOM", "WMT", "COST",
        "NFLX", "TM", "F", "GM", "CVX", "BAC", "PFE", "KO", "MCD",
    ]
    rows = []
    print(f"\n[DATA] Téléchargement des historiques réels : {len(tickers)} sociétés...")

    for ticker in tickers:
        try:
            stock = yf.Ticker(ticker)
            hist = stock.history(period="5y", auto_adjust=True)
            if hist is None or len(hist) < 80 or "Close" not in hist:
                continue

            close = hist["Close"].astype(float)
            for i in range(49, len(close) - 20):
                c1 = float(close.iloc[i - 1])
                c5 = float(close.iloc[i - 5])
                c20 = float(close.iloc[i - 20])
                cnow = float(close.iloc[i])
                if c1 <= 0 or c5 <= 0 or c20 <= 0 or cnow <= 0:
                    continue

                sma20 = float(close.iloc[i - 19:i + 1].mean())
                sma50 = float(close.iloc[i - 49:i + 1].mean())
                volatility = float(close.iloc[i - 29:i + 1].pct_change().std() * np.sqrt(252))
                if not np.isfinite(volatility):
                    volatility = 0.20

                change_1d = (cnow / c1 - 1.0) * 100.0
                change_5d = (cnow / c5 - 1.0) * 100.0
                change_20d = (cnow / c20 - 1.0) * 100.0
                forward_return = (float(close.iloc[i + 20]) / cnow - 1.0) * 100.0
                score = float(np.clip(50.0 + forward_return * 2.0, 0.0, 100.0))

                features = [
                    change_1d,
                    change_5d,
                    change_20d,
                    cnow / sma20,
                    cnow / sma50,
                    np.clip(volatility, 0.01, 2.0),
                    0.0,
                    0.0,
                    0.0,
                    0.0,
                    0.0,
                    0.0,
                ]
                if np.all(np.isfinite(features)):
                    rows.append((close.index[i].strftime("%Y-%m-%d"), ticker, features, score))
        except Exception as exc:
            print(f"(!) Historique indisponible pour {ticker}: {exc}")

    if not rows:
        raise RuntimeError(
            "Aucun historique réel disponible. Vérifiez la connexion et yfinance."
        )

    rows.sort(key=lambda row: row[0])
    rows = rows[-max_rows:]
    X = np.asarray([row[2] for row in rows], dtype=np.float32)
    y_score = np.asarray([row[3] for row in rows], dtype=np.float32)
    y_class = np.zeros(len(rows), dtype=np.int64)
    y_class[(y_score >= 42.0) & (y_score < 58.0)] = 1
    y_class[(y_score >= 58.0) & (y_score < 74.0)] = 2
    y_class[y_score >= 74.0] = 3
    dates = np.asarray([row[0] for row in rows])
    print(f"[DATA] {len(rows):,} observations historiques réelles chargées.")
    return X, y_score, y_class, dates

def train_myfinance(num_samples: int = 250_000, epochs: int = 8, batch_size: int = 1024, use_real_data: bool = True):
    torch.manual_seed(42)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"\n--> Utilisation du matériel d'accélération : {device}")

    # 1. Préparation des données
    test_start_date = None
    test_end_date = None
    if use_real_data:
        X, y_score, y_class, sample_dates = generate_real_historical_dataset(num_samples)
        unique_dates = np.unique(sample_dates)
        split_date_index = int(len(unique_dates) * 0.8)
        if split_date_index <= 20 or split_date_index >= len(unique_dates):
            raise RuntimeError("Historique insuffisant pour une validation chronologique avec intervalle de purge.")
        test_start_date = str(unique_dates[split_date_index])
        train_end_date = str(unique_dates[split_date_index - 20])
        train_mask = sample_dates < train_end_date
        test_mask = sample_dates >= test_start_date
        X_train, X_test = X[train_mask], X[test_mask]
        score_train, score_test = y_score[train_mask], y_score[test_mask]
        class_train, class_test = y_class[train_mask], y_class[test_mask]
        test_end_date = str(unique_dates[-1])
    else:
        X, y_score, y_class = generate_big_data_dataset(num_samples)
        X_train, X_test, score_train, score_test, class_train, class_test = train_test_split(
            X, y_score, y_class, test_size=0.20, random_state=42, stratify=y_class
        )

    feature_mean = X_train.mean(axis=0).astype(np.float32)
    feature_std = X_train.std(axis=0).astype(np.float32)
    feature_std = np.where(feature_std < 1e-6, 1.0, feature_std).astype(np.float32)
    X_train = (X_train - feature_mean) / feature_std
    X_test = (X_test - feature_mean) / feature_std

    train_dataset = TensorDataset(
        torch.tensor(X_train), 
        torch.tensor(score_train).unsqueeze(1), 
        torch.tensor(class_train)
    )
    test_dataset = TensorDataset(
        torch.tensor(X_test), 
        torch.tensor(score_test).unsqueeze(1), 
        torch.tensor(class_test)
    )

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True, drop_last=True)
    test_loader = DataLoader(test_dataset, batch_size=batch_size, shuffle=False)

    # 2. Instanciation du Réseau MyFinance
    model = MyFinanceNet().to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=0.002, weight_decay=1e-4)
    criterion_score = nn.MSELoss()
    criterion_class = nn.CrossEntropyLoss()

    print(f"\n==================================================================")
    print(f" [ENTRAÎNEMENT] Lancement du Deep Learning MyFinance ({epochs} Époques)...")
    print(f"==================================================================")

    total_start = time.time()
    for epoch in range(1, epochs + 1):
        model.train()
        train_loss = 0.0
        
        for batch_x, batch_score, batch_class in train_loader:
            batch_x = batch_x.to(device)
            batch_score = batch_score.to(device)
            batch_class = batch_class.to(device)

            optimizer.zero_grad()
            pred_score, pred_logits = model(batch_x)

            loss_s = criterion_score(pred_score, batch_score)
            loss_c = criterion_class(pred_logits, batch_class)
            total_loss = loss_s * 0.05 + loss_c  # Combinaison multi-tâches

            total_loss.backward()
            optimizer.step()
            train_loss += total_loss.item()

        avg_loss = train_loss / len(train_loader)
        print(f"  Époque {epoch:02d}/{epochs:02d} | Perte (Loss) d'entraînement : {avg_loss:.4f}")

    train_duration = round(time.time() - total_start, 2)
    print(f"\n[OK] Entraînement terminé en {train_duration} secondes !")

    # 3. Évaluation sur l'ensemble de Test (200,000 échantillons)
    print("\n--- Évaluation des Performances sur le Jeu de Test ---")
    model.eval()
    all_preds = []
    all_targets = []
    all_score_preds = []
    all_score_targets = []
    
    with torch.no_grad():
        for batch_x, batch_score, batch_class in test_loader:
            batch_x = batch_x.to(device)
            pred_score, pred_logits = model(batch_x)
            preds = torch.argmax(pred_logits, dim=1).cpu().numpy()
            all_preds.extend(preds)
            all_targets.extend(batch_class.numpy())
            all_score_preds.extend(pred_score.cpu().numpy().reshape(-1))
            all_score_targets.extend(batch_score.numpy().reshape(-1))

    all_preds = np.array(all_preds)
    all_targets = np.array(all_targets)

    acc = accuracy_score(all_targets, all_preds)
    prec = precision_score(all_targets, all_preds, average='weighted')
    rec = recall_score(all_targets, all_preds, average='weighted')
    f1 = f1_score(all_targets, all_preds, average='weighted')
    macro_f1 = f1_score(all_targets, all_preds, average='macro', zero_division=0)
    balanced_acc = balanced_accuracy_score(all_targets, all_preds)
    score_mae = mean_absolute_error(all_score_targets, all_score_preds)
    majority_baseline = float(np.max(np.bincount(all_targets)) / len(all_targets))

    print(f"==================================================================")
    print(f"   RÉSULTATS DU MODÈLE MYFINANCE SUR LE JEU DE TEST ({len(all_targets):,} EXEMPLES)")
    print(f"==================================================================")
    print(f"  ✓ Précision Globale (Accuracy) : {acc * 100:.2f}%")
    print(f"  ✓ Précision Pondérée (Precision) : {prec * 100:.2f}%")
    print(f"  ✓ Rappel (Recall)               : {rec * 100:.2f}%")
    print(f"  ✓ Score F1                      : {f1 * 100:.2f}%")
    print(f"  ✓ F1 macro                      : {macro_f1 * 100:.2f}%")
    print(f"  ✓ Exactitude équilibrée         : {balanced_acc * 100:.2f}%")
    print(f"  ✓ Référence classe majoritaire  : {majority_baseline * 100:.2f}%")
    print(f"  ✓ Erreur absolue moyenne Score  : {score_mae:.2f} points")
    print(f"==================================================================")

    # 4. Sauvegarde du modèle entraîné et de ses métadonnées
    os.makedirs("models", exist_ok=True)
    model_path = "models/myfinance_model.pth"
    torch.save(model.state_dict(), model_path)
    print(f"[OK] Poids du modèle MyFinance sauvegardés dans : {model_path}")

    metadata = {
        "model_name": "MyFinance Neural Network",
        "version": "1.1.0",
        "total_samples": f"{len(X):,}",
        "train_samples": f"{len(X_train):,}",
        "test_samples": f"{len(X_test):,}",
        "epochs": epochs,
        "test_accuracy": f"{acc * 100:.2f}%",
        "precision": f"{prec * 100:.2f}%",
        "recall": f"{rec * 100:.2f}%",
        "f1_score": f"{f1 * 100:.2f}%",
        "macro_f1": f"{macro_f1 * 100:.2f}%",
        "balanced_accuracy": f"{balanced_acc * 100:.2f}%",
        "majority_class_baseline": f"{majority_baseline * 100:.2f}%",
        "score_mae": round(float(score_mae), 4),
        "data_source": "yfinance historical prices; 20-trading-day forward-return target" if use_real_data else "synthetic smoke dataset",
        "target_horizon_trading_days": 20 if use_real_data else None,
        "target_definition": (
            "Score = clip(50 + 2 x 20-session forward return in %, 0, 100); classes: <42 prudent, 42-<58 watch, 58-<74 buy, >=74 strong buy."
            if use_real_data else None
        ),
        "test_start_date": test_start_date,
        "test_end_date": test_end_date,
        "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "validation_method": "chronological holdout with 20-trading-day purge gap" if use_real_data else "stratified random split; synthetic data only",
        "untrained_features": [
            "pe_ratio_norm",
            "market_cap_log",
            "sentiment_finbert",
            "crisis_outage_flag",
            "crisis_war_flag",
            "crisis_regulatory_flag",
        ] if use_real_data else [],
        "feature_normalization": {
            "mean": feature_mean.tolist(),
            "std": feature_std.tolist()
        },
        "features": FEATURE_NAMES,
        "training_time_seconds": train_duration,
        "created_at": time.strftime("%Y-%m-%d %H:%M:%S")
    }

    metadata_path = "models/myfinance_metadata.json"
    with open(metadata_path, 'w', encoding='utf-8') as f:
        json.dump(metadata, f, indent=2, ensure_ascii=False)
    print(f"[OK] Métadonnées et métriques d'évaluation sauvegardées dans : {metadata_path}")

if __name__ == '__main__':
    train_myfinance(num_samples=250_000, epochs=6, batch_size=1024, use_real_data=True)
