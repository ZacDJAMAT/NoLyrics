# 🎵 NoLyrics

> *Met tes connaissances musicales à rude épreuve.*

🎮 **Jouer maintenant :** [https://vercel.nolyrics.app](https://vercel.nolyrics.app)

NoLyrics est une application web interactive et compétitive dédiée aux passionnés de musique. Testez votre culture musicale et votre mémoire à travers différents modes de jeu allant de la complétion de paroles au Blind Test multijoueur en temps réel.

---

## 📸 Aperçu du jeu

*(Remplace les liens de ces images par les chemins vers tes propres captures d'écran pour donner vie à ce README)*

<p align="center">
  <img src="https://via.placeholder.com/800x400.png?text=Capture+d'écran:+Menu+Principal" alt="Menu Principal NoLyrics" width="100%" />
</p>

<p align="center">
  <img src="https://via.placeholder.com/400x300.png?text=Capture+d'écran:+FILLyrics" alt="Mode FILLyrics" width="49%" />
  <img src="https://via.placeholder.com/400x300.png?text=Capture+d'écran:+BLINDLyrics+Multi" alt="Mode BLINDLyrics Multi" width="49%" />
</p>

---

## 🕹️ Les 3 Modes de Jeu

### 1. 🎤 ALLyrics (Mode Solo)
Le défi ultime pour la mémoire ! Choisis la musique de ton choix dans la base de données et tente de **remplir l'intégralité des paroles** de cette chanson. Chaque mot compte !

### 2. 🎧 FILLyrics (Mode Solo)
Sélectionne tes artistes préférés ou lance une partie basée sur des recommandations personnalisées. Le jeu te fait écouter le début des paroles d'une musique, et ton objectif est de **terminer la phrase**. Un mode parfait pour réviser ses classiques.

### 3. 🔥 BLINDLyrics (Solo & Multijoueur)
Le mode phare de NoLyrics. Après avoir défini une sélection d'artistes, tu n'entends qu'un **très court extrait** de la musique. Devine le titre le plus vite possible !
* **Système d'indices :** Achète du temps d'écoute supplémentaire (+0.5s) en l'échange d'une réduction de tes points potentiels.
* **Multijoueur "Live" (façon Kahoot) :** Joue en temps réel avec tes amis. Le chronomètre est synchronisé mondialement par le serveur.
* **Top 5 en direct :** Un leaderboard dynamique affiche la position et les points de tous les joueurs en temps réel entre chaque round.
* **Fast-Forward :** Si tout le monde répond vite, le chrono est zappé pour ne jamais casser le rythme !
* **Système de Revanche :** Relancez un match instantanément avec les mêmes adversaires et les mêmes artistes, mais avec une nouvelle playlist générée dynamiquement.

---

## 🛠️ Stack Technique

* **Frontend :** React, TypeScript, Vite
* **Styling :** Tailwind CSS, Lucide React (Icônes)
* **Backend & Base de données :** Supabase (PostgreSQL)
* **Temps Réel :** Supabase Realtime (Synchronisation des joueurs et du chronomètre maître)
* **Déploiement :** Vercel

---

## 🚀 Installation & Développement en local

Si tu souhaites faire tourner le projet sur ta machine locale :

### Prérequis
* Node.js (version 16 ou supérieure recommandée)
* `npm` (inclus avec Node.js)

### Étapes d'installation

1. **Cloner le dépôt :**
   ```bash
   git clone <URL_DU_DEPOT>
   cd nolyrics
   ```

2. **Installer les dépendances :**
   ```bash
   npm install
   ```

3. **Configuration des variables d'environnement :**
   Crée un fichier `.env.local` à la racine du projet et ajoute tes clés Supabase :
   ```env
   VITE_SUPABASE_URL=[https://jszxluwshzbdlwuimves.supabase.co](https://jszxluwshzbdlwuimves.supabase.co)
   VITE_SUPABASE_ANON_KEY=ton_token_jwt_anonyme_ici
   ```

4. **Lancer le serveur de développement :**
   ```bash
   npm run dev
   ```
   L'application sera accessible sur `http://localhost:5173`.

---

## 🔒 Résilience & Sécurité

L'application a été conçue pour offrir une expérience fluide, même face aux comportements inattendus des joueurs (notamment en multijoueur) :

* **Anti-F5 :** La progression du joueur (vies, musique en cours, statut de la réponse) est sauvegardée via `sessionStorage` et couplée à la base de données. Un rafraîchissement de la page ne fait pas perdre la partie.
* **Gestion des abandons :** Si un joueur quitte brutalement, la partie continue pour les autres. S'il n'y a plus aucun joueur en vie, le serveur clôture la partie automatiquement.

---

## 👨‍💻 Auteur & Crédits

* **Créé par :** Zac DJAMAT
* **Remerciements spéciaux :** Un immense merci à *Gemini Pro* pour son aide précieuse dans la structuration du code, le refactoring et le développement de l'architecture multijoueur synchrone en temps réel.
* **Licence :** Projet Privé.

---
*Prêt à tester ta culture musicale ? Rendez-vous sur [NoLyrics](https://vercel.nolyrics.app) !*