# Kanbase API

L'API REST de [Kanbase](../../README.md) : comptes, tableaux, listes, cartes et checklists. NestJS 12, Prisma 7, PostgreSQL.

- **En ligne** : https://kanbase-production.up.railway.app
- **Documentation interactive (Swagger)** : [`/docs`](https://kanbase-production.up.railway.app/docs), et le schéma OpenAPI brut sur `/docs-json`

## Démarrer

Depuis la racine du repo (prérequis : Node.js 22+, Podman ou Docker avec Compose) :

```sh
npm install                                # compile aussi packages/shared et génère le client Prisma
cp apps/api/.env.example apps/api/.env     # puis remplacer JWT_SECRET
podman compose up -d db                    # Postgres local
npm run db:deploy -w @kanbase/api          # crée les tables
npm run start:dev -w @kanbase/api          # http://localhost:3000, rechargé à chaque modification
```

## Variables d'environnement

Validées au démarrage (`src/config/env.ts`) : une valeur absente ou invalide arrête l'API avec un message qui la nomme.

| Variable       | Obligatoire | Défaut                  | Rôle                                                                                     |
| -------------- | ----------- | ----------------------- | ---------------------------------------------------------------------------------------- |
| `DATABASE_URL` | oui         |                         | URL `postgresql://` de la base                                                           |
| `JWT_SECRET`   | oui         |                         | signe les jetons de session ; 32 caractères minimum (`openssl rand -base64 48`)          |
| `NODE_ENV`     | non         | `development`           | `development`, `test` ou `production` ; en production, le cookie de session est `Secure` |
| `PORT`         | non         | `3000`                  | port d'écoute (Railway le fournit)                                                       |
| `CORS_ORIGIN`  | non         | `http://localhost:3001` | seule origine autorisée par CORS, avec les cookies                                       |

## Authentification

La session est un JWT valable 7 jours, stocké dans un cookie `access_token` (`HttpOnly`, `SameSite=Lax`, `Secure` en production). Le navigateur l'envoie tout seul : un client n'a rien à stocker ni à ajouter aux requêtes.

Toutes les routes exigent ce cookie, sauf celles marquées « public » ci-dessous. Sans cookie valide, l'API répond `401`.

Avec curl, `-c` enregistre le cookie et `-b` le renvoie :

```sh
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse"}' \
  http://localhost:3000/auth/register

curl -b cookies.txt http://localhost:3000/boards
```

## Routes

| Méthode  | Route                      | Accès          | Rôle                                                                               |
| -------- | -------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| `GET`    | `/health`                  | public         | état de l'API et de la base : `200` si la base répond en moins de 2 s, sinon `503` |
| `POST`   | `/auth/register`           | public         | crée un compte et ouvre la session                                                 |
| `POST`   | `/auth/login`              | public, limité | ouvre la session                                                                   |
| `POST`   | `/auth/logout`             | connecté       | ferme la session                                                                   |
| `GET`    | `/auth/me`                 | connecté       | utilisateur courant                                                                |
| `GET`    | `/boards`                  | connecté       | mes tableaux, du plus ancien au plus récent                                        |
| `POST`   | `/boards`                  | connecté       | crée un tableau, avec les listes « À faire », « En cours », « Terminé »            |
| `GET`    | `/boards/:id`              | propriétaire   | le tableau complet : listes, cartes et checklists, triées par position             |
| `PATCH`  | `/boards/:id`              | propriétaire   | renomme le tableau                                                                 |
| `DELETE` | `/boards/:id`              | propriétaire   | supprime le tableau et tout son contenu                                            |
| `POST`   | `/lists`                   | propriétaire   | crée une liste dans un tableau                                                     |
| `PATCH`  | `/lists/:id`               | propriétaire   | renomme ou déplace la liste (`position`)                                           |
| `DELETE` | `/lists/:id`               | propriétaire   | supprime la liste et ses cartes                                                    |
| `POST`   | `/cards`                   | propriétaire   | crée une carte dans une liste                                                      |
| `PATCH`  | `/cards/:id`               | propriétaire   | modifie la carte, la déplace (`listId`, `position`) ou l'archive (`archived`)      |
| `DELETE` | `/cards/:id`               | propriétaire   | supprime la carte                                                                  |
| `POST`   | `/cards/:cardId/checklist` | propriétaire   | ajoute un élément de checklist                                                     |
| `PATCH`  | `/checklist/:id`           | propriétaire   | coche, renomme ou déplace l'élément                                                |
| `DELETE` | `/checklist/:id`           | propriétaire   | supprime l'élément                                                                 |

Les corps de requête et de réponse, avec des exemples, sont dans la documentation Swagger.

## Règles métier

- **Propriété** : une ressource qui appartient à un autre utilisateur répond `404`, comme une ressource qui n'existe pas. L'API ne révèle jamais l'existence des données des autres.
- **Validation** : chaque corps de requête est validé. Un champ inconnu, une valeur invalide ou un `:id` qui n'est pas un UUID répondent `400`. Les textes sont débarrassés de leurs espaces en début et en fin, puis limités : titres de tableau et de liste à 100 caractères, de carte à 200, description à 10 000, élément de checklist à 500.
- **Ordre** : les listes, cartes et éléments de checklist sont triés par un champ `position` décimal. Sans `position`, un élément est ajouté en fin. Pour placer un élément entre deux autres, le client envoie la moyenne de leurs positions : rien d'autre n'est renuméroté.
- **Cartes** : `PATCH` avec un autre `listId` déplace la carte vers cette liste (n'importe lequel de mes tableaux), en bas si aucune `position` n'est donnée. `description` et `dueDate` s'effacent avec `null`. Priorité : `LOW`, `MEDIUM` (défaut) ou `HIGH`.
- **Comptes** : email normalisé (espaces retirés, minuscules), unique (`409` sinon) ; mot de passe de 8 à 128 caractères, hashé avec argon2id. Une erreur de connexion répond le même `401`, dans le même temps, que l'email existe ou non.
- **Limite de connexion** : 5 tentatives par tranche de 15 minutes pour un même couple adresse IP + email, puis `429` avec un en-tête `Retry-After`.

## Base de données

Prisma 7 avec l'adaptateur `pg`. Le schéma est dans `prisma/schema.prisma`, les migrations dans `prisma/migrations/`, et la config dans `prisma.config.ts`. Le client généré va dans `src/generated/prisma` (ignoré par Git).

| Commande                  | Effet                                                                                                                              |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`      | après une modification du schéma : crée la migration, l'applique à la base de dev et régénère le client (développement uniquement) |
| `npm run db:deploy`       | applique les migrations en attente, sans en créer ni rien réinitialiser                                                            |
| `npm run prisma:generate` | régénère le client Prisma                                                                                                          |

Les commandes de cette section et des suivantes se lancent dans `apps/api`, ou depuis la racine avec `-w @kanbase/api`.

## Tests

| Commande           | Ce qui tourne                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------------ |
| `npm test`         | tests unitaires (`src/**/*.spec.ts`) : logique pure                                              |
| `npm run test:e2e` | tests e2e (`test/**/*.e2e-spec.ts`) : requêtes HTTP sur l'application complète et une vraie base |

Les tests e2e utilisent leur propre base, `kanbase_test`, sur le même serveur Postgres que la base de dev. Avant la suite, `test/support/global-setup.ts` la crée si besoin et y applique les migrations. Par sécurité, il refuse toute base dont le nom ne finit pas par `_test`, car chaque test vide les tables. Pour viser un autre serveur : `TEST_DATABASE_URL=postgresql://…/kanbase_test`.

## Autres scripts

| Commande                          | Effet                                           |
| --------------------------------- | ----------------------------------------------- |
| `npm run build`                   | génère le client Prisma et compile vers `dist/` |
| `npm run start:prod`              | lance la version compilée                       |
| `npm run start:debug`             | mode debug, avec rechargement                   |
| `npm run lint`                    | oxlint, avec vérification des types             |
| `npm run typecheck`               | `tsc --noEmit`                                  |
| `npm run format` / `format:check` | Prettier                                        |
| `npm run test:cov`                | couverture des tests unitaires                  |

## Structure

```
src/
  main.ts            démarrage, Swagger
  app.setup.ts       config globale : CORS, cookies, validation, proxy (partagée avec les tests)
  app.controller.ts  GET /health
  config/            validation des variables d'environnement
  prisma/            PrismaService
  auth/              comptes, session, guard global, limite de connexion
  boards/ lists/ cards/ checklist/   un module par ressource : contrôleur, service, DTO
  common/            décorateurs de validation partagés, calcul des positions
prisma/              schéma et migrations
test/                tests e2e et leurs outils (test/support/)
```

## Image Docker

`Dockerfile` se construit depuis la racine du repo, pour inclure `packages/shared`. Il produit deux images :

```sh
docker build -f apps/api/Dockerfile .                    # l'API seule (environ 340 Mo)
docker build -f apps/api/Dockerfile --target migrate .   # applique les migrations puis s'arrête
```

L'image de l'API ne contient ni le CLI Prisma ni les migrations : elles passent par l'image `migrate`, en local avec `compose.yaml` comme en CI.

## Déploiement

L'API tourne sur Railway, avec une base Postgres Railway. À chaque merge sur `main`, la CI GitHub Actions applique les migrations à la base de production (job `Migrate production database`), puis Railway, qui attend une CI verte, construit et déploie l'image. Son healthcheck appelle `/health` : une version qui n'arrive pas à joindre la base n'est pas mise en ligne.
