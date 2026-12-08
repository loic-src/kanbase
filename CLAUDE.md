# Kanbase

Kanban mono-utilisateur (Trello simplifié). Monorepo npm workspaces, 100 % TypeScript.

```
apps/api/         NestJS 12 (API REST), ESM
apps/web/         Next.js 16 (App Router), le front
packages/shared/  types partagés front/API, compilé par tsc vers dist/
```

## Commandes

Depuis la racine :

| Commande | Effet |
| --- | --- |
| `npm install` | installe tout, compile `packages/shared` et génère le client Prisma (postinstall) |
| `podman compose up -d db` | démarre Postgres seul (base de dev `kanbase`), pour travailler avec `npm run start:dev` |
| `podman compose up -d --build` | stack complète en conteneurs : Postgres, migrations (`migrate`), API sur le port 3000 |
| `npm run build` | build shared, API puis web |
| `npm run lint` | oxlint (type-aware) sur chaque workspace |
| `npm run format:check` | Prettier sur chaque workspace (config unique : `.prettierrc` à la racine) |
| `npm run typecheck` | `tsc --noEmit` sur chaque workspace |
| `npm test` | tests unitaires de l'API et du web (Vitest) |
| `npm run test:e2e` | tests e2e de l'API (Vitest + Supertest) |
| `npm run test:e2e:web` | tests Playwright du web contre la vraie API (après `npm run build`) |

Dans `apps/api` : `npm run start:dev`, `npm run format`, `npm run format:check`,
`npm run db:migrate` (crée et applique une migration), `npm run prisma:generate`.
Dans `apps/web` : `npm run dev` (port 3001, API attendue sur `API_URL`, par défaut http://localhost:3000 ; depuis un téléphone du même réseau : `http://<IP de la machine>:3001`, autorisée par `allowedDevOrigins` dans `next.config.ts`, sinon `next dev` refuse ses scripts et la page ne répond pas), `npm run test:watch`.
Premier lancement : `cp apps/api/.env.example apps/api/.env` (et `apps/web/.env.example` vers `apps/web/.env.local` pour changer `API_URL`). Playwright : `npx playwright install chromium` dans `apps/web`.
Swagger : http://localhost:3000/docs.

## Conventions

- **TDD** sur tout comportement (routes, services, logique) : test rouge d'abord, vérifier qu'il échoue pour la bonne raison, puis code minimal. La config (compose, Dockerfile, CI) se vérifie en lançant les commandes.
- **Tests e2e** : surtout des tests de routes sur un vrai Postgres, pas de mocks de Prisma. Toujours démarrer l'app via `test/support/app.ts` (`createTestApp`), qui applique `configureApp()` comme `main.ts`.
- **Base de test** : `kanbase_test`, créée si besoin puis migrée automatiquement avant la suite e2e (`test/support/global-setup.ts`). Garde-fou : le setup refuse toute base dont le nom ne finit pas par `_test`. Les fichiers e2e tournent en série. Variables de test définies dans `vitest.config.e2e.ts` (`TEST_DATABASE_URL` pour surcharger).
- **Tests unitaires** : `src/**/*.spec.ts`, pour la logique pure.
- API : imports relatifs ESM avec extension `.js` (`./app.module.js`). Le front (bundler Next) importe sans extension, alias `@/` vers `src/`.
- Toute la config globale (pipes, CORS, middlewares) va dans `src/app.setup.ts`.
- Variables d'environnement déclarées et validées dans `src/config/env.ts` ; documentées dans `apps/api/.env.example`. Lire via `ConfigService<Env, true>`.
- Entrées validées par DTO class-validator (`whitelist` + `forbidNonWhitelisted`) : une propriété inconnue renvoie 400.
- Types exposés au front : dans `packages/shared`. Après modification, `npm run build -w @kanbase/shared`.
- Vitest utilise `unplugin-swc` pour émettre les métadonnées de décorateurs (injection NestJS). Un fichier qui utilise des décorateurs class-validator hors de Nest importe `reflect-metadata`.
- Prisma 7 : config dans `apps/api/prisma.config.ts`, client généré dans `src/generated/prisma` (ignoré par Git), adaptateur `@prisma/adapter-pg`. Importer depuis `../generated/prisma/client.js`. Accès base via `PrismaService` (module global).
- **Auth** : `AuthGuard` global (`APP_GUARD`), toute route exige le cookie `access_token` sauf celles marquées `@Public()`. Récupérer l'utilisateur avec `@CurrentUser()`. Ne jamais renvoyer une entité `User` brute : passer par `UserResponseDto.from()` (exclut `passwordHash`).
- Tests e2e du rate limit (`test/login-rate-limit.e2e-spec.ts`) : une app neuve par test, car les compteurs sont en mémoire. Les autres fichiers partagent une app par fichier : y garder moins de 5 connexions par email.
- Tests e2e authentifiés : `signUp(app, email?)` (`test/support/auth.ts`) renvoie un agent Supertest qui garde le cookie ; `resetDb(app)` (`test/support/db.ts`) vide la base dans `beforeEach`. Chaque route métier a un test d'isolation : un 2e utilisateur reçoit 404 et la ressource reste intacte.
- **Propriété** : toute requête métier filtre par l'utilisateur connecté (`userId`, ou via la relation jusqu'au tableau). Ressource d'un autre utilisateur : 404, jamais 403. Paramètres `:id` validés par `ParseUUIDPipe` (400 si ce n'est pas un UUID).
- Champs `position` des DTO : `@PositionField()` (optionnel, float fini). Sans position, l'élément est ajouté en fin : `positionAfter(max)` (`src/common/position.ts`).
- Fixtures e2e : `createBoard(agent)` et `getBoard(agent, id)` dans `test/support/fixtures.ts`.
- Champ optionnel non nullable : `@Omittable()` (absent accepté, `null` refusé). `@IsOptional()` laisse passer `null` : le réserver aux champs effaçables (`description`, `dueDate`). Ne pas utiliser `PartialType()` pour la même raison.
- Champs texte des DTO : `@TextField(maxLength)` (`src/common/text-field.decorator.ts`) : trim, non vide, longueur max.

## Front (`apps/web`)

- **Styles** : Tailwind 4 et shadcn/ui (base Radix). `src/styles/ds/kanbase-tokens.css` est la copie à l'identique des tokens du design system, seule source des valeurs : ne jamais la modifier ici (changer le design system puis recopier). `src/app/globals.css` les expose à Tailwind (`@theme` : couleurs du design system, noms de shadcn, rayons 4/8/12 px ; `bg-dots` pour la trame de points) ; la variante `dark:` suit `data-theme`, jamais `prefers-color-scheme`. `bundle.css` n'est plus copié : les fiches des composants du design system et les maquettes servent de référence visuelle. Aucune valeur en dur (couleur, rayon, police) : toujours les utilitaires issus des tokens. Composants d'interface dans `src/components/ui/`, sans logique métier : shadcn seulement pour les composants interactifs complexes (modale, menus, popover, recherche, toasts), restylés au design system (`npx shadcn@4.24.1 add <nom>` dans `apps/web`, puis relire ce qu'il écrit) ; les composants simples à la main avec `cva` et `cn()` (`src/lib/utils.ts`). Icônes Lucide. Police Plus Jakarta Sans via `next/font` (`--font-sans`).
- **Organisation** : composants d'interface génériques dans `src/components/ui/` (`Button` avec ses variantes et `busy`, `TextField`, `PasswordField`, `Alert`) ; tout ce qui est propre à une fonctionnalité dans `src/features/<fonctionnalité>/` (validation, hooks TanStack Query, formulaires) ; `src/app/` ne garde que les pages, minces. Erreurs d'API montrées à l'utilisateur : `describeError()` (`src/lib/api-errors.ts`) donne une clé `Errors.*` (réseau, 5xx, 429 avec l'attente en minutes via `ApiError.retryAfter`), jamais le message brut de l'API ou du navigateur ; les 401/409 attendus sont traités par le formulaire concerné.
- **Session (front)** : `/login` et `/signup` (chemins anglais, pas de langue dans l'URL). `src/proxy.ts` garde `/boards*` sur la seule présence du cookie `access_token` (httpOnly) : sans lui, redirection vers `/login?next=<page>`. Il ne redirige jamais `/login` ni `/signup` (un cookie périmé bouclerait) : ces pages renvoient côté client vers `next` si `GET /auth/me` répond. La page serveur leur dit si le cookie existe (`hasSession`) : sans cookie, formulaire aussitôt et aucun appel ; avec, rien que la trame jusqu'à la réponse (pas de formulaire qui clignote). Les pages protégées n'affichent rien tant que l'utilisateur n'est pas connu. `next` passe toujours par `safeNext()` (`src/features/auth/redirect.ts`) : résolu comme le ferait le navigateur (qui ignore tabulations et retours à la ligne), gardé seulement s'il reste sur le site, sinon `/boards` (pas de redirection ouverte). Un 401 ailleurs (session expirée) vide le cache et renvoie vers `/login?next=…` (`src/app/providers.tsx`). La déconnexion recharge `/login` (page complète : plus rien en cache), même sur un 401 (session déjà expirée) ; navigation complète via `hardNavigate()` (`src/lib/navigate.ts`, simulé dans les tests). Un 400 de l'API sur la connexion ou l'inscription s'affiche sous le champ Email. Validation côté client identique aux règles de l'API (noms 50 caractères, mot de passe 8 à 128, email), la connexion ne vérifie que la présence du mot de passe.
- **Mes tableaux** (`src/features/boards/`, `src/features/account/`) : barre du haut (`AppHeader`) avec le menu du compte, seul endroit où changer le thème et la langue. Tuiles les plus récentes d'abord (`newestFirst`). Couleur d'un tableau : `boardHue(id)` (somme des codes de caractères mod 8, + 1) → `--board-color: var(--board-N)`, tokens du design system ; `globals.css` en tire le bandeau et la tranche (`board-cover`, `board-tile-relief`). Pas d'icône de tableau (abandonnée le 2026-12-08) : la tuile n'a que le bandeau de couleur, le titre, la date et la description. « Nouveau tableau » (titre, description) envoie `locale: useLocale()`, jamais `icon`. Menu « … » de chaque tuile (`BoardActionsMenu`, réutilisable sur la page du tableau) : « Modifier… » (mêmes champs que la création, `BoardForm` ; description vidée → `null`) et « Supprimer » (`AlertDialog`, attend la réponse de l'API, pas de suppression optimiste avant les toasts ; un 404 compte comme supprimé). Après une boîte, le focus revient au bouton qui l'a ouverte, sinon à « Nouveau tableau ». Recherche (titre et description, sans casse ni accents, compteur « 1 sur 24 ») et tri (Plus récents par défaut, Plus anciens, Nom A → Z selon la langue, gardé dans localStorage `kanbase-boards-sort`) affichés dès qu'il y a un tableau. Un formulaire garde son propre état d'envoi (`sending`) plutôt que `isPending` d'une mutation d'un composant parent, pas encore à jour au second clic.
- **Thème** : `<html data-theme>` posé avant le premier rendu par `themeInitScript()` (`src/lib/theme.ts`) ; préférence `light` | `dark` | `system` (défaut) dans localStorage `kanbase-theme`. `useTheme()` ne touche à l'attribut que lors d'un changement (choix, thème du système, autre onglet).
- **Langues** : français et anglais, avec next-intl sans routage (pas de `/fr` ni `/en`). La langue vient du cookie `kanbase-locale`, sinon du navigateur (`Accept-Language`), sinon anglais (`src/i18n/locale.ts`, `src/i18n/request.ts`). Textes dans `messages/fr.json` et `messages/en.json`, mêmes clés (test), clés typées (`src/i18n/next-intl.d.ts`) : aucun texte d'interface en dur. `LocaleProvider` garde les deux langues côté client : `useChangeLocale()` change tout aussitôt, écrit le cookie puis rafraîchit le rendu serveur en arrière-plan. Un texte qui doit changer aussitôt passe par un composant client (`useTranslations`) ; `getTranslations` côté serveur seulement pour ce qui peut attendre (métadonnées). Dates formatées dans le fuseau `Europe/Paris` côté serveur et client (`TIME_ZONE`), pour un rendu identique. Le contenu saisi n'est jamais traduit ; les noms des langues restent dans leur langue.
- **Next 16** : lire le guide concerné dans `node_modules/next/dist/docs/` avant d'utiliser une API de Next. `agentRules: false` et `experimental.agentUpgrade: false` (`next.config.ts`) empêchent `next dev` d'écrire un `AGENTS.md`.
- **Appels à l'API** : toujours `apiFetch()` (`src/lib/api.ts`), qui appelle `/api/*` en même origine (cookie de session) et lève `ApiError` (`status`, message de l'API ou « Erreur <status> »). `src/proxy.ts` relaie `/api/*` vers `API_URL` (variable serveur, lue à l'exécution) avec un `X-Forwarded-For` réduit à l'IP du client (`x-real-ip` de Vercel, sinon la première du `X-Forwarded-For` entrant). Fiable seulement derrière Vercel, qui écrase ces en-têtes : ailleurs, un client pourrait choisir son IP et contourner la limite de connexion. Données : TanStack Query (`src/app/providers.tsx` : pas de nouvel essai sur une erreur 4xx).
- **Tests** : TDD. Vitest + Testing Library (jsdom) pour `src/**/*.test.ts(x)` ; helper `stubMatchMedia()` (`src/test/match-media.ts`). Pas de jest-dom (non résolu dans le monorepo) : assertions Vitest standard. `beforeEach` avec des accolades (`beforeEach(() => { api.mockReset(); })`) : une fonction renvoyée est exécutée après le test comme nettoyage (`mockReset()` renvoie le mock, qui serait rappelé). Playwright : `signUp(page)` et `openAccountMenu(page)` dans `e2e/support.ts`. Playwright (`e2e/`) contre la vraie API : Playwright démarre l'API buildée sur le port 3100 (base `kanbase_web_test`, migrée au démarrage) et le web buildé sur 3101, pour ne jamais toucher la base de dev. Sa config refuse une base dont le nom ne finit pas par `_test` (`E2E_DATABASE_URL` pour surcharger).

## Docker et CI

- `apps/api/Dockerfile` : multi-stage, construit depuis la racine. Deux images, `node:22-alpine`, utilisateur `node` :
  - `runtime` (cible par défaut, ~340 Mo) : l'API seule (`node dist/main.js`), client Prisma sans CLI ni migrations. `docker build -f apps/api/Dockerfile .`
  - `migrate` : CLI Prisma, schéma et migrations ; lance `prisma migrate deploy` puis s'arrête. `docker build -f apps/api/Dockerfile --target migrate .`
- `prisma` et `dotenv` sont des dépendances de dev. `@prisma/client` déclare `prisma` en dépendance pair optionnelle : `npm ci --omit=dev` le garde quand même. L'étape `prod-deps` le désinstalle avec npm 11 (npm 10 ne le retire pas) et échoue s'il reste.
- `.github/workflows/ci.yml` : jobs Quality (lint, format, typecheck), Unit tests, API e2e tests (service Postgres, `TEST_DATABASE_URL`, puis `prisma migrate diff --exit-code` : la base migrée doit correspondre exactement à `schema.prisma`), Web e2e tests (service Postgres `kanbase_web_test`, `npm run build` puis Playwright ; rapport en artefact si échec), Dependency audit (`npm audit --audit-level=high`, dépendances de dev comprises : le CLI Prisma touche la base de production), Build (build + les deux images + scan Trivy de chacune : échoue sur une CVE haute ou critique corrigeable), et sur un push sur `main` uniquement Migrate production database.
- `.github/workflows/codeql.yml` : analyse CodeQL (`security-extended`) sur chaque PR et sur `main`. Pas de lancement planifié : entre deux pushes, les alertes Dependabot signalent les nouvelles failles des dépendances, et l'image est reconstruite (base à jour) à chaque déploiement. Pas de `dependabot.yml` (pas de mises à jour de confort) : seules les alertes et mises à jour de sécurité Dependabot sont activées, dans les réglages GitHub.
- Les images `runtime` et `migrate` suppriment npm, npx, corepack et yarn : elles tournent avec `node` seul (`migrate` lance `node ../../node_modules/prisma/build/index.js`), et le npm fourni par `node:22-alpine` concentrait les CVE remontées par Trivy.
- `overrides` (package.json racine) : `effect` sous `@prisma/config` et `minimatch` sous `@nestjs/cli`, figés par leurs parents sur des versions vulnérables. À retirer quand ces paquets les mettront à jour eux-mêmes. Node 22. Les runs de PR s'annulent entre eux, jamais ceux de `main`.

## Workflow

- Plan avant tout code sur une feature non triviale.
- Une tâche = une branche = une PR relue avant merge. Pas de push direct sur `main`.
- Après chaque génération : lint, typecheck, tests, format.
- Chaque PR met à jour les README qu'elle touche (racine, `apps/api`, `apps/web`, en anglais), diagrammes compris : SVG dessinés à la main dans `docs/assets/diagrams/` (architecture et CI/CD pour le README racine, relais `/api` pour `apps/web`), avec un thème sombre via `prefers-color-scheme`.
- Aucun secret dans le repo ; `.env` ignoré par Git.

## Décisions

- `GET /health` (public) vérifie aussi la base avec un `SELECT 1` limité à 2 s : `200` + `database: "up"`, sinon `503` + `database: "down"`. Utilisé par le healthcheck de Railway (un déploiement qui ne joint pas la base échoue, l'ancienne version reste en ligne) et par celui du compose.
- Swagger servi sur `/docs` (et non `/api`) : le front relaie `/api/*` vers l'API, un chemin `/api` côté API prêterait à confusion.
- Session : JWT (`sub` = id utilisateur) valable 7 jours dans un cookie `httpOnly`, `sameSite=lax`, `secure` en production. Le guard recharge l'utilisateur à chaque requête : un compte supprimé perd l'accès immédiatement.
- Inscription : `firstName` et `lastName` obligatoires (trimés, 50 caractères max), renvoyés avec l'utilisateur ; la connexion ne prend que email + mot de passe. Les comptes créés avant ont des noms vides (`''`, valeur par défaut de la colonne, qui laisse aussi l'ancienne version inscrire pendant le déploiement).
- Mots de passe : argon2id, 8 à 128 caractères. Emails normalisés (trim + minuscules). Login : même 401 et même temps de réponse que l'email existe ou non.
- Limite de connexion : `POST /auth/login` accepte 5 tentatives par tranche de 15 minutes et par couple IP + email (`LoginThrottlerGuard`, `@nestjs/throttler`), puis renvoie 429 avec `Retry-After`. Ni par IP seule (le front relaiera tous les appels depuis ses serveurs) ni par email seul (n'importe qui pourrait bloquer un compte). Compteurs en mémoire : suffisant pour une seule instance de l'API. Les autres routes ne sont pas limitées.
- `trust proxy` = 1 (`src/app.setup.ts`) : un seul proxy devant l'API, celui de Railway, donc `req.ip` est l'IP du client qu'il indique dans `X-Forwarded-For`. Le front relaie déjà les appels via `proxy.ts` en mettant l'IP du client dans `X-Forwarded-For`, mais Railway y ajoute l'IP des serveurs Vercel : **ce réglage reste à revoir au déploiement du front sur Vercel**, sinon l'API verra l'IP des serveurs Vercel. Ne pas l'augmenter sans garantie qu'un client ne peut pas falsifier cet en-tête pour contourner la limite.
- CORS : origine unique `CORS_ORIGIN` avec `credentials: true`.
- Ordre des listes, cartes et éléments de checklist : champ `position` (float). Les ID sont des UUID. Suppression en cascade de User jusqu'à ChecklistItem.
- Un nouveau tableau reçoit trois listes (positions 1, 2, 3) dans la langue demandée par `locale` sur `POST /boards` : « À faire », « En cours », « Terminé » (`fr`) ou « To do », « In progress », « Done » (`en`, aussi quand `locale` est omis : `DEFAULT_LOCALE`, le même défaut que le front). Noms fixés à la création : `PATCH` refuse `locale`. Titres de tableau : 100 caractères max. Description de tableau facultative : texte simple (pas de Markdown), 280 caractères max, trimée ; vide ou `null` l'efface (`null` en base). Pas d'icône de tableau (abandonnée le 2026-12-08) : `POST` et `PATCH` refusent `icon` (400), comme toute propriété inconnue. La colonne a été retirée en deux temps : l'API a cessé de la lire (#26), puis une migration l'a supprimée une fois cette version en ligne. La couleur d'un tableau est dérivée de son ID côté front (pas de champ).
- `GET /boards/:id` renvoie le tableau complet (listes → cartes → checklist, triés par `position`), cartes archivées comprises : le front les masque.
- Cartes : déplacement via `PATCH /cards/:id` avec `listId` et/ou `position` ; vers une autre liste sans `position`, la carte va en bas. La liste de destination doit appartenir à l'utilisateur (n'importe lequel de ses tableaux). Archivage : `archived: true/false`. `description` (Markdown, 10 000 caractères max) et `dueDate` (ISO 8601) s'effacent avec `null`.
- Checklist : création via `POST /cards/:cardId/checklist` (toujours non cochée, ajoutée en fin), cocher/renommer/réordonner via `PATCH /checklist/:id`. Texte : 500 caractères max.
- Migrations de production : lancées par le job CI `migrate` sur chaque push sur `main`, après les autres jobs (environnement GitHub `production`, secret `PRODUCTION_DATABASE_URL`, URL directe et non poolée). Railway n'a pas de commande de pré-déploiement : « Wait for CI » le fait déployer seulement après la migration. Une migration doit rester compatible avec la version encore en ligne (ajouter, déployer, puis supprimer).
- Le filtre des cartes (texte, priorité) se fait côté front sur `GET /boards/:id`.
