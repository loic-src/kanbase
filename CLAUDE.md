# Kanbase

Kanban mono-utilisateur (Trello simplifié). Monorepo npm workspaces, 100 % TypeScript.

```
apps/api/         NestJS 12 (API REST), ESM
apps/web/         Next.js (pas encore créé)
packages/shared/  types partagés front/API, compilé par tsc vers dist/
```

## Commandes

Depuis la racine :

| Commande | Effet |
| --- | --- |
| `npm install` | installe tout et compile `packages/shared` (postinstall) |
| `npm run build` | build shared puis API |
| `npm run lint` | oxlint (type-aware) sur l'API |
| `npm run typecheck` | `tsc --noEmit` sur chaque workspace |
| `npm test` | tests unitaires de l'API (Vitest) |
| `npm run test:e2e` | tests e2e de l'API (Vitest + Supertest) |

Dans `apps/api` : `npm run start:dev`, `npm run format`, `npm run format:check`.
Swagger : http://localhost:3000/docs.

## Conventions

- **TDD** sur tout comportement (routes, services, logique) : test rouge d'abord, vérifier qu'il échoue pour la bonne raison, puis code minimal. La config (compose, Dockerfile, CI) se vérifie en lançant les commandes.
- **Tests e2e** : surtout des tests de routes sur un vrai Postgres, pas de mocks de Prisma. Toujours démarrer l'app via `test/support/app.ts` (`createTestApp`), qui applique `configureApp()` comme `main.ts`.
- **Tests unitaires** : `src/**/*.spec.ts`, pour la logique pure.
- Imports relatifs ESM avec extension `.js` (`./app.module.js`).
- Toute la config globale (pipes, CORS, middlewares) va dans `src/app.setup.ts`.
- Variables d'environnement déclarées et validées dans `src/config/env.ts` ; documentées dans `apps/api/.env.example`. Lire via `ConfigService<Env, true>`.
- Entrées validées par DTO class-validator (`whitelist` + `forbidNonWhitelisted`) : une propriété inconnue renvoie 400.
- Types exposés au front : dans `packages/shared`. Après modification, `npm run build -w @kanbase/shared`.
- Vitest utilise `unplugin-swc` pour émettre les métadonnées de décorateurs (injection NestJS). Un fichier qui utilise des décorateurs class-validator hors de Nest importe `reflect-metadata`.

## Workflow

- Plan avant tout code sur une feature non triviale.
- Une tâche = une branche = une PR relue avant merge. Pas de push direct sur `main`.
- Après chaque génération : lint, typecheck, tests, format.
- Aucun secret dans le repo ; `.env` ignoré par Git.

## Décisions

- Swagger servi sur `/docs` (et non `/api`) : le front relaie `/api/*` vers l'API, un chemin `/api` côté API prêterait à confusion.
- CORS : origine unique `CORS_ORIGIN` avec `credentials: true`.
- Le filtre des cartes (texte, priorité) se fait côté front sur `GET /boards/:id`.
