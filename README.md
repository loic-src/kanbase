<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" width="96" height="96" alt="Logo Kanbase : trois cartes empilées en escalier">
  </picture>
</p>

<h1 align="center">Kanbase</h1>

<p align="center">Un kanban personnel, volontairement simple, pour organiser ses projets perso ou freelance.</p>

Kanbase reprend l'essentiel de Trello pour un utilisateur seul : des tableaux, des listes, des cartes qu'on déplace par glisser-déposer, avec une checklist, une priorité et une échéance sur chaque carte.

**État du projet** : l'API est terminée, testée et déployée ([documentation en ligne](https://kanbase-production.up.railway.app/docs)). Le front Next.js est la prochaine étape.

## Fonctionnalités

- Compte utilisateur (email et mot de passe), session par cookie
- Tableaux, avec trois listes créées d'office : « À faire », « En cours », « Terminé »
- Listes et cartes réordonnables, cartes déplaçables d'une liste à l'autre
- Sur chaque carte : description en Markdown, priorité (basse, moyenne, haute), échéance, checklist, archivage
- Chaque utilisateur ne voit que ses propres tableaux

## Stack

| Partie          | Technologies                                                   |
| --------------- | -------------------------------------------------------------- |
| API             | NestJS 12, TypeScript, Prisma 7, PostgreSQL 17                 |
| Front (à venir) | Next.js, Tailwind, shadcn/ui, dnd-kit, TanStack Query          |
| Tests           | Vitest, Supertest (API), Playwright (parcours, à venir)        |
| Outillage       | npm workspaces, oxlint, Prettier, Podman ou Docker Compose     |
| CI/CD           | GitHub Actions, Railway (API et base), Vercel (front, à venir) |

## Structure du repo

```
apps/
  api/              API REST NestJS → voir apps/api/README.md
  web/              front Next.js (à venir)
packages/
  shared/           types partagés entre le front et l'API
docs/assets/        logo
compose.yaml        Postgres, migrations et API en conteneurs
.github/workflows/  CI
CLAUDE.md           conventions et décisions du projet
```

## Démarrer en local

Prérequis : Node.js 22 ou plus, et Podman ou Docker avec Compose.

```sh
git clone https://github.com/loicnhz/kanbase.git
cd kanbase
npm install                                # installe tout, compile packages/shared, génère le client Prisma
cp apps/api/.env.example apps/api/.env     # puis remplacer JWT_SECRET (openssl rand -base64 48)
podman compose up -d db                    # Postgres sur le port 5432 (ou docker compose)
npm run db:deploy -w @kanbase/api          # crée les tables
npm run start:dev -w @kanbase/api          # API sur http://localhost:3000
```

La documentation interactive de l'API est alors sur http://localhost:3000/docs, et `GET /health` doit répondre `"database":"up"`.

Pour tout lancer en conteneurs, comme en production (Postgres, migrations, puis API) :

```sh
podman compose up -d --build
```

## Commandes

À lancer depuis la racine du repo :

| Commande            | Effet                                                                                   |
| ------------------- | --------------------------------------------------------------------------------------- |
| `npm run build`     | compile `packages/shared` puis l'API                                                    |
| `npm run lint`      | oxlint, avec vérification des types                                                     |
| `npm run typecheck` | `tsc --noEmit` sur chaque workspace                                                     |
| `npm test`          | tests unitaires                                                                         |
| `npm run test:e2e`  | tests e2e de l'API, sur une vraie base Postgres (`kanbase_test`, créée automatiquement) |

Les commandes propres à l'API (base de données, formatage, mode debug) sont dans [apps/api/README.md](apps/api/README.md).

## Qualité et déploiement

Chaque pull request passe la CI GitHub Actions : lint, format et typecheck, tests unitaires, tests e2e sur un Postgres de test, build et images Docker. La branche `main` est protégée : on n'y entre que par une PR dont la CI est verte.

À chaque merge sur `main`, la CI applique les migrations à la base de production, puis Railway déploie la nouvelle version de l'API. Si une migration échoue, rien n'est déployé et l'ancienne version reste en ligne.

## Développé avec l'IA

Kanbase sert aussi d'exercice de développement assisté par IA, avec Claude Code : spécification d'abord, une tâche par branche et par PR relue, tests écrits avant le code (TDD). Les conventions et les décisions prises au fil du projet sont tenues à jour dans [CLAUDE.md](CLAUDE.md).
