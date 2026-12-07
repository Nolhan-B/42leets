# 42leets

Statistiques et outils pour les étudiants de 42, avec connexion par le compte de l'intra.

- **Mes stats** : niveau, blackhole, wallet, points de correction, heatmap de présence sur un an (série, record, total par mois), évaluations faites et reçues, courbe de niveau reconstituée, et ta vitesse sur chaque projet (de l'inscription à la validation) comparée à la durée moyenne.
- **Comparer** : tes stats à côté de celles d'un autre étudiant (niveau, logtime, évaluations, projets validés), vos projets en commun et qui les a validés en premier.
- **Calculateur d'XP** : niveau atteint après tes prochains projets, avec note (jusqu'à 125), bonus coalition et projets ajoutés à la main. Le plan est sauvegardé dans le navigateur.
- **RNCP** : progression vers les titres RNCP 6 et 7. Clique sur un projet d'une catégorie pour l'ajouter à la simulation et voir le niveau atteint ; le plan est partagé avec le calculateur.

Thème clair ou sombre au choix (bouton dans l'en-tête), sinon celui du système.

## Lancer en local

Prérequis : Node 22.

1. Crée une application sur <https://profile.intra.42.fr/oauth/applications/new> :
   - scope : `public` uniquement ;
   - Redirect URI : `http://localhost:3000/api/auth/callback/42`.
2. Copie `.env.example` en `.env.local` et remplis-le :
   ```sh
   cp .env.example .env.local
   openssl rand -base64 32   # valeur de SESSION_SECRET
   ```
   Sans Upstash, le cache reste en mémoire : suffisant en local.
3. Lance :
   ```sh
   npm install
   npm run dev
   ```

Sans `.env.local`, le calculateur fonctionne quand même, sans connexion.

## Commandes

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm test` | tests unitaires et d'intégration (Vitest) |
| `npm run lint` | ESLint |
| `npm run typecheck` | vérification des types |
| `npm run build` | build de production |

## Mettre en ligne (Vercel)

1. Crée une base Redis gratuite sur <https://console.upstash.com> et récupère `UPSTASH_REDIS_REST_URL` et `UPSTASH_REDIS_REST_TOKEN`. En production, le cache doit être partagé entre les instances.
2. Importe le dépôt dans Vercel et renseigne les variables de `.env.example`, avec `FORTYTWO_REDIRECT_URI=https://<ton-domaine>/api/auth/callback/42`.
3. Ajoute cette même URL dans les Redirect URI de l'application sur l'intra.

## Architecture

```
src/
  domain/        règles métier pures, sans framework (XP, niveau, RNCP, stats)
  application/   cas d'usage (profil) et interfaces vers l'extérieur (ports.ts)
  infra/         implémentations : API 42, OAuth, cache Redis / mémoire, données JSON
  server/        assemblage côté serveur : configuration, session, accès au profil
  app/           pages et routes Next.js
data/            barème XP, projets et règles RNCP du 42cursus
```

Les dépendances vont vers `domain/` : le domaine ne connaît ni Next ni l'API 42.

### Quota de l'API 42

- Le profil coûte une dizaine de requêtes. Il est gardé 15 minutes en cache, et le bouton « Rafraîchir » est limité à un appel par minute.
- Sur une réponse 429, le client attend puis réessaie (`Retry-After`, sinon attente exponentielle).

### Limites connues

- **La courbe de niveau est reconstituée** à partir des dates de correction, sans bonus coalition.
- **Les règles RNCP** viennent de 42calculator et doivent être mises à jour quand 42 les change (`data/rncp_*.json`).

## Licence et crédits

GPL-3.0. Le barème XP, la liste des projets et les règles RNCP viennent de [42calculator](https://github.com/lucas-ht/42calculator) (GPL-3.0).
