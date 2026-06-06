# Nolyrics

Nolyrics est une application web interactive proposant plusieurs modes de jeux musicaux (ALLyrics, FILLyrics, et un mode Blind Test multijoueur). L'objectif de ce projet était dans un premier temps pour répondre à un besoin personnel (ALLyrics). Puis, il s'est developpé en me permettant d'explorer une stack technique nouvelle.

## Architecture et Choix Techniques

Pour ce projet, la volonté principale était d'explorer de nouvelles technologies et d'assembler la stack la plus pertinente possible. Pas de préférence particulière, les choix ci-dessous se sont faits pour leur cohérence.

### Frontend : React, Vite et TypeScript
* **Vite & React :** Le choix de Vite s'est imposé pour sa rapidité de compilation et sa popularité.
* **TypeScript :** Dans la logique au vu des technologies du projet.
* **Framer Motion & Tailwind CSS :** L'interface d'un jeu nécessite un retour visuel immédiat et satisfaisant. Tailwind a permis des interfaces rapides, tandis que Framer Motion a été utilisé pour gérer les animations complexes (transitions de vues, effets d'impact, notifications).

### Backend et Base de données : Supabase
Le choix de passer par Supabase plutôt qu'une solution 100% locale repose sur la stabilité et le confort de cette solution. Sur plusieurs points comme le multijoueurs, l'authentification et d'autres, Supabase a permis une grande facilitation.
![SchemaBDD.png](Images/SchemaBDD.png)
## Utilisation de l'Intelligence Artificielle 👀

L'intelligence artificielle a été utilisée sur plusieurs aspects de ce projet. Elle m'a aidé à me décider à choisir pour certaines, les technologies adaptées au projet. Elle a permis la création de composants graphiques et d'animations via Framer Motion. Étant dans un nouvel environnement, elle a permis l'apprentissage du fonctionnement de différents outils comme vercel ou supabase.

Pour la vision du produit, les règles du jeu et l'UX globale sont restées des choix humains.

## Accès

Il vous suffit d'accéder à l'url suivante : https://nolyrics.vercel.app/ (En priant pour que la BDD soit encore UP 🙏)
Pas de guide d'utilisation, je laisse l'expérience utilisateur, si je l'ai bien faite, faire le travail.