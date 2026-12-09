<<<<<<< HEAD
<<<<<<< HEAD
# 📈 FinVision AI - Plateforme IA & Big Data d'Aide à l'Investissement

Plateforme complète d'ingestion de données financières ouvertes, d'analyse de sentiments par Deep Learning (FinBERT), de détection d'alertes de crises mondiales (guerres, pannes et bugs majeurs), et de prédiction d'investissement multi-facteurs avec tableau de bord interactif en temps réel.

---

## 🏗️ Architecture du Projet

```mermaid
flowchart TD
    subgraph DataSources["Sources Ouvertes"]
        YF["yfinance API<br/>Cours réels, P/E, Cap, SMA 30j"]
        RSS["Flux RSS Financiers<br/>Yahoo Finance & Google News"]
        MACRO["Flux Mondiaux & Crises<br/>BBC World, Reuters"]
    end

    subgraph Intelligence["Moteur IA & Traitement"]
        FB["ProsusAI/FinBERT<br/>Sentiment financier (-1.0 à +1.0)"]
        CD["Classificateur de Crises<br/>Détection pannes, bugs, guerres"]
        SC["Moteur Décisionnel Multi-Facteurs<br/>Score sur 100 & Explicabilité"]
        SPK["Apache Spark (PySpark)<br/>Nettoyage et traitement distribué"]
    end

    subgraph Storage["Base de Données"]
        PG[("PostgreSQL (Docker)<br/>Modèles relationnels + JSONB")]
    end

    subgraph App["Couche Applicative"]
        DJ["Django REST Framework<br/>API Endpoints"]
        NX["Next.js (React + Tailwind CSS)<br/>Tableau de Bord Décisionnel"]
    end

    DataSources --> Intelligence
    Intelligence --> PG
    PG --> DJ
    DJ --> NX
```

---

## 🚀 Démarrage Rapide

### 0. Configurer les variables locales
Copiez le modèle vers `.env` à la racine du projet et remplacez le mot de passe par une valeur aléatoire longue. `.env` est ignoré par Git.
```powershell
Copy-Item .env.example .env
```

### 1. Lancer la Base de Données PostgreSQL
```bash
docker-compose up -d
```

### 2. Lancer le Pipeline d'Ingestion & IA
Exécute la collecte des cours boursiers en direct (`yfinance`), des actualités ouvertes, l'analyse FinBERT et le calcul des scores :
```bash
.\venv\Scripts\python pipeline_engine.py
```
*(Optionnel pour démonstration Big Data académique)* :
```bash
.\venv\Scripts\python spark_processor.py
```

### 3. Démarrer le Backend Django (API)
```bash
.\venv\Scripts\python manage.py runserver
```
L'API REST est disponible sur `http://127.0.0.1:8000/api/dashboard/`

### 4. Démarrer le Frontend Next.js (Dashboard)
Dans un nouveau terminal :
```bash
cd frontend
npm run dev
```
Ouvrez votre navigateur sur **`http://localhost:3000`**.

---

## 🎯 Fonctionnalités Clés Implémentées

1. **🚨 Bandeau d'Alerte Mondiale (Crises & Pannes)** :
   - Détection en temps réel des événements critiques : **Guerres / Conflits**, **Pannes systèmes / Bugs majeurs**, **Enquêtes judiciaires**.
   - Affichage immédiat d'une bannière d'alerte en haut du tableau de bord.

2. **📊 Données de Marché (`Financial Modeling Prep` + `yfinance`)** :
   - Le cours et sa variation peuvent être interrogés côté serveur auprès de FMP environ une fois par seconde.
   - Les données affichent l'heure de réception et l'horodatage de la cotation quand le fournisseur le transmet. La fréquence réelle dépend du flux FMP, des échanges et de la disponibilité de transactions.
   - Le P/E, la capitalisation et l'historique du modèle restent des données journalières issues du pipeline existant.
   - Support multi-entreprises : **Apple (`AAPL`)**, **Microsoft (`MSFT`)**, **NVIDIA (`NVDA`)**, **Tesla (`TSLA`)**, **Alphabet (`GOOGL`)**.

3. **🧠 Diagnostic IA Explicable** :
   - Score global de **0 à 100** avec décomposition en 4 piliers transparents :
     - *Santé Fondamentale (35%)*
     - *Tendance Technique (30%)*
     - *Sentiment FinBERT (25%)*
     - *Pénalité Alerte Crise (-15 à -35 pts)*
   - Liste des points forts (`pros`) et des facteurs de risque (`cons`).

4. **📈 Graphique Historique 30 Jours** :
   - Tracé interactif SVG avec survol des cours et calcul des amplitudes.

5. **📰 Flux d'Actualités Filtrable** :
   - Filtres instantanés : *Tous*, *Crises & Pannes*, *Positifs*, *Négatifs*.
   - Badges de sentiment FinBERT et liens vers les sources originales.

---

## Fiabilité du modèle et interprétation

- L'horizon actuellement entraîné est de **20 séances de bourse**. Le score est une transformation du rendement futur observé, pas une probabilité de profit.
- Après l'entraînement, le rapport `models/myfinance_metadata.json` contient l'exactitude, une référence de classe majoritaire, le F1, l'erreur du score, la taille et la période du jeu de test.
- Le tableau de bord expose ces mesures dans **Guide & fiabilité**. Comparez l'exactitude à la référence naïve; ne présentez pas un score de test isolé comme preuve de rentabilité.
- Les données fondamentales historisées ainsi que le sentiment/crises ne sont pas encore validés comme variables d'entraînement et sont donc exclus de l'inférence du modèle.
- Les cotations FMP en direct sont séparées du modèle : le réseau reste entraîné sur des données journalières et un horizon de 20 séances. Un nouveau cours intrajournalier met à jour le prix affiché et le calculateur, mais ne réentraîne pas le modèle et ne modifie pas son score.
- Pour activer les cotations FMP, copier `frontend/env.local.example` vers `frontend/.env.local`, remplacer le texte d'exemple par votre clé privée, puis redémarrer Next.js. Le fichier `.env.local` est ignoré par Git. Ne jamais utiliser un préfixe `NEXT_PUBLIC_` ni exposer cette clé au navigateur. Sans clé, le dashboard conserve le dernier cours enregistré et indique que FMP est indisponible. Ne commitez jamais de clé réelle; si une clé a déjà été publiée, révoquez-la et créez-en une nouvelle.
- Pour générer un nouveau rapport à partir d'historiques publics :

```powershell
.\venv\Scripts\python.exe train_myfinance.py
```

Le calculateur du site ne détermine pas une allocation recommandée : il estime uniquement le nombre d'actions entières pour le pourcentage de budget choisi par l'utilisateur.

=======
# investment_predictor
Projet BigData
>>>>>>> 3ae93a64e95e80addb25cd29ea4fc6abdcfdc1e7
=======

>>>>>>> origin/main
