# 42leets

Statistiques et outils pour les étudiants de 42, avec connexion par le compte de l'intra.

- **Calculateur d'XP** : niveau atteint après tes prochains projets, avec note (jusqu'à 125), bonus coalition et projets ajoutés à la main. Le plan est sauvegardé dans le navigateur.
- **Mes stats** : niveau, blackhole, wallet, points de correction, présence au campus (par semaine, série, record), évaluations faites et reçues, courbe de niveau reconstituée.
- **Rang de validation** : ta place parmi les étudiants de ton campus et du monde à avoir validé chaque projet.
- **RNCP** : progression vers les titres RNCP 6 et 7, réelle et simulée avec le plan du calculateur.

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
  domain/        règles métier pures, sans framework (XP, niveau, RNCP, stats, rang)
  application/   cas d'usage (profil, rang) et interfaces vers l'extérieur (ports.ts)
  infra/         implémentations : API 42, OAuth, cache Redis / mémoire, données JSON
  server/        assemblage côté serveur : configuration, session, accès au profil
  app/           pages et routes Next.js
data/            barème XP, projets et règles RNCP du 42cursus
```

Les dépendances vont vers `domain/` : le domaine ne connaît ni Next ni l'API 42.

### Quota de l'API 42

- Le profil coûte une dizaine de requêtes. Il est gardé 15 minutes en cache, et le bouton « Rafraîchir » est limité à un appel par minute.
- Le rang se calcule à la demande, projet par projet, avec 4 requêtes par projet. Le nombre de validations antérieures ne change plus une fois le projet validé : il est gardé sans expiration. Le total est relu une fois par jour.
- Sur une réponse 429, le client attend puis réessaie (`Retry-After`, sinon attente exponentielle).

### Limites connues

- **Le rang est approximatif.** Il compte les étudiants corrigés avec au moins 50 avant ta date de dernière correction. L'API filtre sur « corrigé », pas sur « validé », et une repasse décale la date.
- **La courbe de niveau est reconstituée** à partir des dates de correction, sans bonus coalition.
- **Les règles RNCP** viennent de 42calculator et doivent être mises à jour quand 42 les change (`data/rncp_*.json`).

## Licence et crédits

GPL-3.0. Le barème XP, la liste des projets et les règles RNCP viennent de [42calculator](https://github.com/lucas-ht/42calculator) (GPL-3.0).
