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

## Utilisation de l'Intelligence Artificielle 👀

L'intelligence artificielle a été utilisée sur plusieurs aspects de ce projet. Elle m'a aidé à me décider à choisir pour certaines, les technologies adaptées au projet. Elle a permis la création de composants graphiques et d'animations via Framer Motion. Étant dans un nouvel environnement, elle a permis l'apprentissage du fonctionnement de différents outils comme vercel ou supabase.

Pour la vision du produit, les règles du jeu et l'UX globale sont restées des choix humains.

## Accès

Il vous suffit d'accéder à l'url suivante : https://nolyrics.vercel.app/ (En priant pour que la BDD soit encore UP 🙏)
Pas de guide d'utilisation, je laisse l'expérience utilisateur, si je l'ai bien faite, faire le travail.

### Schema de la BDD

## Table `profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `uuid` | Primary |
| `username` | `text` |  Nullable Unique |
| `is_public` | `bool` |  Nullable |
| `created_at` | `timestamptz` |  |

## Table `game_history`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `used_hint` | `bool` |  Nullable |
| `missing_words` | `_text` |  Nullable |
| `user_id` | `uuid` |  |
| `song_id` | `text` |  |
| `song_title` | `text` |  |
| `artist_name` | `text` |  |
| `score_percentage` | `int4` |  |
| `status` | `text` |  |
| `time_left` | `int4` |  |
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |

## Table `user_favorites`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` |  |
| `item_type` | `text` |  |
| `item_id` | `text` |  |
| `item_name` | `text` |  |
| `image_url` | `text` |  Nullable |
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |

## Table `history_fillyrics`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` |  Nullable |
| `session_id` | `uuid` |  Nullable |
| `song_id` | `text` |  |
| `song_title` | `text` |  |
| `artist_name` | `text` |  |
| `points` | `int4` |  |
| `contract_threshold` | `int4` |  |
| `target_words` | `int4` |  |
| `status` | `text` |  |
| `id` | `uuid` | Primary |
| `round_index` | `int4` |  |
| `speed_multiplier` | `float4` |  |
| `created_at` | `timestamptz` |  Nullable |

## Table `songs`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `id` | `text` | Primary |
| `title` | `text` |  |
| `artist_name` | `text` |  |
| `genre` | `text` |  Nullable |
| `bpm` | `int4` |  Nullable |
| `difficulty_score` | `float8` |  Nullable |
| `created_at` | `timestamptz` |  Nullable |

## Table `user_events`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` |  Nullable |
| `song_id` | `text` |  Nullable |
| `action_type` | `text` |  |
| `duration_ms` | `int4` |  |
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  Nullable |
| `artist_name` | `text` |  Nullable |

## Table `user_affinity_profiles`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `user_id` | `uuid` |  Nullable |
| `artist_name` | `text` |  |
| `id` | `uuid` | Primary |
| `global_affinity_score` | `float8` |  Nullable |
| `last_updated_at` | `timestamptz` |  Nullable |

## Table `history_blindtest`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `session_id` | `text` |  |
| `user_id` | `uuid` |  |
| `song_id` | `text` |  |
| `song_title` | `text` |  |
| `artist_name` | `text` |  |
| `round_index` | `int4` |  |
| `status` | `text` |  |
| `time_left` | `int4` |  |
| `points_earned` | `int4` |  |
| `id` | `uuid` | Primary |
| `created_at` | `timestamptz` |  |
| `artist_id` | `text` |  Nullable |
| `artist_image` | `text` |  Nullable |

## Table `blindtest_sessions`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `session_id` | `text` | Primary |
| `user_id` | `uuid` |  |
| `selected_artists` | `jsonb` |  |
| `created_at` | `timestamptz` |  |

## Table `multiplayer_matches`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `players` | `jsonb` |  |
| `artists_selection` | `jsonb` |  |
| `started_at` | `timestamptz` |  Nullable |
| `sync_round_index` | `int4` |  |
| `sync_round_status` | `text` |  |
| `sync_round_ends_at` | `timestamptz` |  Nullable |
| `id` | `text` | Primary |
| `host_id` | `uuid` |  |
| `playlist` | `jsonb` |  |
| `status` | `text` |  |
| `created_at` | `timestamptz` |  |
| `rematch_id` | `text` |  Nullable |

## Table `lyrics_cache`

### Columns

| Name | Type | Constraints |
|------|------|-------------|
| `artist_name` | `text` |  |
| `title` | `text` |  |
| `lyrics_text` | `text` |  Nullable |
| `id` | `uuid` | Primary |
| `has_lyrics` | `bool` |  |
| `created_at` | `timestamptz` |  |

