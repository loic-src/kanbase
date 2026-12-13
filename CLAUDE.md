# Kanbase

Kanban mono-utilisateur, volontairement simple. Monorepo npm workspaces, 100 % TypeScript.

```
apps/api/         NestJS 12 (API REST), ESM
apps/web/         Next.js 16 (App Router), le front
packages/shared/  types partagés front/API, compilé par tsc vers dist/
```

Ce fichier ne garde que les règles et les pièges. Le reste est dans `docs/` : `PRD.md` (le produit : user stories, règles produit, feuille de route), `TECHNICAL.md` (l'architecture, l'API et ses règles, la sécurité, le déploiement, la CI) et `DESIGN.md` (l'interface : tokens, composants, comportements). Les README présentent le projet et expliquent comment le lancer. Ne pas recopier ces documents ici.

## Commandes

Depuis la racine : `npm install` (compile `packages/shared`, génère le client Prisma), `npm run build`, `npm run lint` (oxlint type-aware), `npm run format:check` (Prettier, config `.prettierrc` racine), `npm run typecheck` (le web lance d'abord `next typegen`), `npm test` (Vitest, API + web), `npm run test:e2e` (API, Vitest + Supertest), `npm run test:e2e:web` (Playwright, après `npm run build`). Captures de la landing : `npm run screenshots` dans `apps/web` (après `npm run build`), à relancer quand la page du tableau change.

- Postgres seul : `podman compose up -d db` ; stack complète : `podman compose up -d --build`.
- `apps/api` : `npm run start:dev`, `npm run db:migrate`, `npm run prisma:generate`. Swagger : http://localhost:3000/docs.
- `apps/web` : `npm run dev` (port 3001, API sur `API_URL`, défaut http://localhost:3000 ; depuis un téléphone, l'IP doit être dans `allowedDevOrigins` de `next.config.ts`).
- Premier lancement : copier `apps/api/.env.example` vers `.env` (et `apps/web/.env.example` vers `.env.local` au besoin) ; `npx playwright install chromium` dans `apps/web`.
- **Prettier : le lancer depuis `apps/web` ou `apps/api`, jamais depuis la racine sur tout le repo** (il reformaterait `kanbase-tokens.css`, ce qui casse son test).
- Pendant le travail, lancer seulement les tests concernés ; la suite complète (Playwright compris) une fois avant la PR.

## Conventions API (`apps/api`)

- **TDD** sur tout comportement : test rouge d'abord, pour la bonne raison, puis code minimal. La config (compose, Dockerfile, CI) se vérifie en lançant les commandes.
- Tests e2e : routes sur un vrai Postgres, jamais de mock de Prisma ; app via `createTestApp` (`test/support/app.ts`, applique `configureApp()`). Base `kanbase_test`, créée et migrée par `test/support/global-setup.ts`, qui refuse toute base dont le nom ne finit pas par `_test`. Fichiers e2e en série.
- Helpers e2e : `signUp(app, email?)` (agent avec cookie), `resetDb(app)` dans `beforeEach`, `createBoard` / `getBoard` (`test/support/fixtures.ts`). Rate limit : une app neuve par test (`login-rate-limit.e2e-spec.ts`) ; ailleurs, moins de 5 connexions ratées par email et par fichier (les réussies ne comptent pas).
- Chaque route métier a un test d'isolation : un 2e utilisateur reçoit 404 et la ressource reste intacte.
- Imports relatifs ESM avec `.js`. Config globale (pipes, CORS, middlewares) dans `src/app.setup.ts`. Variables d'environnement validées dans `src/config/env.ts`, documentées dans `.env.example`, lues via `ConfigService<Env, true>`.
- Vitest utilise `unplugin-swc` (métadonnées de décorateurs) ; hors de Nest, un fichier avec des décorateurs class-validator importe `reflect-metadata`.
- Prisma 7 : `prisma.config.ts`, client dans `src/generated/prisma` (importer `../generated/prisma/client.js`), adaptateur `@prisma/adapter-pg`, accès via `PrismaService`. Sur une colonne `Json?`, `null` écrit le JSON `null` : effacer avec `Prisma.DbNull`.
- **Auth** : `AuthGuard` global, `@Public()` pour les exceptions, `@CurrentUser()`. Jamais d'entité `User` brute : `UserResponseDto.from()`.
- **Propriété** : toute requête filtre par l'utilisateur (directement ou via le tableau). Ressource d'un autre : 404, jamais 403. `:id` validés par `ParseUUIDPipe`.
- **DTO** (`whitelist` + `forbidNonWhitelisted`) : `@TextField(max)` (trim, non vide), `@PositionField()` (sans position : `positionAfter(max)`), `@ColorField()`, `@Omittable()` pour un champ optionnel non nullable. `@IsOptional()` laisse passer `null` : seulement pour les champs effaçables (`description`, `priority`, `dueDate`). Pas de `PartialType()`.
- Types exposés au front : `packages/shared`, puis `npm run build -w @kanbase/shared`.
- **Migrations** : compatibles avec la version encore en ligne (ajouter, déployer, puis supprimer). Une migration de données met ses requêtes après `-- Backfill`, rejouées par un test via `backfill(migration)` (`test/support/migration.ts`).

## Front (`apps/web`)

- **Styles** : Tailwind 4 + shadcn/ui (Radix). `src/styles/ds/kanbase-tokens.css` est la copie à l'identique des tokens du design system : **ne jamais la modifier ici** (changer le design system puis recopier, voir `docs/DESIGN.md#in-the-code`). `globals.css` les expose (`@theme`) ; `dark:` suit `data-theme`. Aucune valeur en dur (couleur, rayon, police) : utilitaires issus des tokens.
- **Composants** : génériques et sans logique métier dans `src/components/ui/` ; shadcn seulement pour les composants interactifs complexes (`npx shadcn@4.24.1 add <nom>`, puis relire et restyler), le reste à la main avec `cva` + `cn()`. Un lien qui a l'air d'un bouton prend `buttonVariants()` ; survol/appui en `not-disabled:`, jamais `enabled:`. Icônes Lucide.
- **Organisation** : propre à une fonctionnalité dans `src/features/<fonctionnalité>/` ; `src/app/` ne garde que des pages minces.
- **Appels API** : toujours `apiFetch()` (`src/lib/api.ts`, `/api/*` relayé par `src/proxy.ts`, lève `ApiError`). TanStack Query, pas de nouvel essai sur une 4xx.
- **Erreurs selon leur cause** : ce qu'on a saisi (validation, 400, 401, 409, 429) reste dans le formulaire ; un problème technique (`isTechnicalError()`) passe par un toast qui nomme l'action, avec Réessayer (`useFailureToast()` : `fail(action, retry)`, `clear(action)`), et la boîte garde sa saisie. Jamais le message brut de l'API : `describeError()`. Seuls les panneaux de chargement de page gardent leur message.
- **Mutations** : ce qui se fait en un clic s'affiche tout de suite (`useOptimisticChange()`, `features/board/queries.ts`) : déplacements, cocher, priorité, échéance, archiver/restaurer, couleur de liste, supprimer un élément de checklist. En cas d'échec, seul ce que le changement touchait revient (le reste du cache est gardé) et un toast propose Réessayer. Envoi un par un par tableau (déplacements dans leur propre file), rechargement après le dernier. Ce qui se tape (titres, noms, description) attend le rechargement du tableau, pour qu'un refus reste dans le formulaire. Les mutations partent même hors ligne (`networkMode: 'always'`) : elles échouent tout de suite au lieu d'attendre en silence. « Connexion perdue » ne se fie pas qu'au navigateur (`navigator.onLine` reste vrai Wi-Fi coupé en 4G) : `apiFetch()` tient `connection` (`src/lib/connection.ts`) à jour. Un formulaire garde son propre état `sending` plutôt que l'`isPending` d'un parent.
- **Langues** : français et anglais (next-intl, sans routage ; cookie `kanbase-locale`). Aucun texte d'interface en dur : `messages/fr.json` et `en.json`, mêmes clés (test). Dates dans `TIME_ZONE` (`Europe/Paris`). Le contenu saisi n'est jamais traduit.
- **Next 16** : lire le guide concerné dans `node_modules/next/dist/docs/` avant d'utiliser une API de Next.
- **Tests** : TDD. Vitest + Testing Library (jsdom), sans jest-dom ; `beforeEach(() => { … })` avec accolades ; espions créés dans `beforeEach` (`restoreMocks: true`). Next a son propre `role="alert"` : chercher un toast par son texte. Playwright (`e2e/`) contre la vraie API buildée (ports 3100/3101, base `kanbase_web_test`) ; helpers dans `e2e/support.ts`.

### Pièges connus

- Pas de `<title>` React dans un composant : les titres passent par `generateMetadata` (Next streame ses métadonnées, le dernier `<title>` monté gagnerait).
- `?card=` s'écrit par `history.pushState` / `replaceState`, pas `router.push` (qui écrit l'historique après un aller-retour serveur).
- Supprimer un tableau : `refetchType: 'none'` avant `router.replace`, sinon la page recharge et affiche « introuvable ».
- Échap dans un champ d'une modale Radix : `data-own-escape` sur le champ ou un ancêtre, lu par `onEscapeKeyDown`.
- Une zone qui contient des `sr-only` doit être `relative`, sinon ils élargissent la page sur téléphone.
- Radix pose l'écouteur de clic extérieur après un `setTimeout(0)` : en Playwright, attendre que la modale ait le focus.
- Tiptap rend le focus au texte une frame plus tard (`focus()`) : dans un test, attendre que l'éditeur ait le focus avant d'ouvrir un popover Radix, sinon ce focus tardif le referme.
- Panneau Archives (`Drawer`) + modale de carte, deux dialogues Radix frères : quelques ms après l'ouverture de la modale, Radix ne la compte pas encore comme couche du dessus et Échap ferme le panneau. En Playwright, attendre 100 ms avant Échap (`escapeLikeAPerson()`, `e2e/archives.spec.ts`) ; mesurer ou cliquer par position seulement après le glissement du panneau (`getAnimations()`). Le titre d'une ligne d'archive couvre la ligne (`after:inset-0`) : un `locator.click()` sur ce qu'il couvre attend sans fin, cliquer avec `page.mouse`.
- Une modale Radix met `pointer-events: none` sur le `body` et compte un clic hors d'elle comme « extérieur » : les `Toaster` ont `pointer-events-auto`, et `Modal`, `Dialog`, `Drawer` ignorent un clic dans un toast (`fromToast()`), sinon Réessayer fermerait la boîte. jsdom ne voit pas le premier point : seul Playwright l'attrape.
- dnd-kit : l'option du `KeyboardSensor` est `coordinateGetter` (sans « s », un nom faux passe le typage) ; les flèches suivent l'ordre du tableau (`keyboardTarget()`), car la carte soulevée, inclinée, déborde sur ses voisines. En Playwright, attendre l'annonce de prise puis un court instant avant une flèche (`pickedUp()`, `e2e/drag.spec.ts`) : dnd-kit écoute les flèches après un `setTimeout(0)`. Après un dépôt, dnd-kit avale tout clic pendant 50 ms : en Playwright, attendre avant de cliquer. L'aperçu flottant (`DragOverlay`) sert au calcul de la cible : il doit avoir la forme de l'élément (une liste repliée se soulève en bande).

## Docker et CI

- `apps/api/Dockerfile` multi-stage depuis la racine : `runtime` (API seule, sans CLI Prisma) et `migrate` (`prisma migrate deploy`). Les deux images retirent npm, npx, corepack et yarn (CVE remontées par Trivy).
- `prisma` est une dépendance de dev, mais `npm ci --omit=dev` le garde (pair optionnel de `@prisma/client`) : l'étape `prod-deps` le désinstalle avec npm 11 et échoue s'il reste.
- CI (`.github/workflows/ci.yml`) : qualité, tests unitaires, e2e API (+ `prisma migrate diff --exit-code`), e2e web, `npm audit --audit-level=high`, build + Trivy ; sur `main` seulement, migration de production (secret `PRODUCTION_DATABASE_URL`) avant que Railway déploie. CodeQL sur chaque PR. Pas de `dependabot.yml` (alertes de sécurité seulement).
- `overrides` (package.json racine) : `effect` et `minimatch`, à retirer quand leurs parents se mettront à jour.

## Workflow

- Plan avant tout code sur une feature non triviale (dans le scratchpad, jamais dans `docs/`, qui ne contient que les documents de conception).
- Une tâche = une branche = une PR relue avant merge. Pas de push direct sur `main`.
- Après chaque génération : lint, typecheck, tests, format.
- **Tests utiles plutôt que nombreux.** Avant d'en écrire un : quel comportement, quel risque réel, déjà couvert ?, à quel niveau (unitaire pour une logique isolée, e2e API pour les routes, Playwright pour les parcours critiques). Le comportement observable, pas l'implémentation ; priorité au métier, à la sécurité, à l'isolation et à l'intégrité des données. Ni doublon d'un test existant (même à un autre niveau), ni test d'un rendu purement visuel. En modifiant une fonctionnalité, relire ses tests d'abord ; adapter ou supprimer les obsolètes, jamais un test utile pour faire passer la suite.
- Chaque PR met à jour les documents qu'elle touche : README et `docs/` (en anglais, écrits pour des humains : on explique avant de nommer le code), diagrammes compris (SVG à la main dans `.github/assets/diagrams/`, thème sombre via `prefers-color-scheme`). Les README restent courts : présentation et lancement ; le détail va dans `docs/`.
- Aucun secret dans le repo ; `.env` ignoré par Git.

## Décisions à ne pas défaire sans raison

- Swagger sur `/docs` (le front relaie `/api/*`).
- `GET /health` vérifie la base (`SELECT 1`, 2 s) : utilisé par le healthcheck de Railway et du compose.
- Limite de connexion par couple IP + email (ni IP seule, le front relaie tout ; ni email seul, n'importe qui bloquerait un compte), sur les seuls échecs : une connexion réussie remet le compteur à zéro (`login-attempts.ts`). Compteurs en mémoire : une seule instance de l'API.
- `trust proxy` = 1 (Railway), jamais plus : un client pourrait falsifier `X-Forwarded-For`. Derrière Vercel, l'API voit les serveurs de Vercel : le relais `proxy.ts` envoie l'IP du client avec `RELAY_SECRET` (même valeur des deux côtés), et l'API ne croit cette IP qu'avec le secret (`relayed-client-ip.middleware.ts`). Le relais n'est fiable que derrière Vercel.
- Vercel déploie dès le push sur `main` (`apps/web/vercel.json` : installation à la racine, build sauté si ni le front, ni `shared`, ni le lockfile ne changent), avant la migration de la CI : une migration de données doit en tenir compte.
- `RichText` dessine la description sans Tiptap (rendu maison des nœuds et marques acceptés par l'API) ; seul l'éditeur charge Tiptap, via `next/dynamic`. Un nœud ou une marque ajouté à l'éditeur doit l'être aussi à `RichText` et à `richTextProblem()`.
- Filtre des cartes côté front ; `GET /boards/:id` renvoie tout, archivées comprises.
- Pas d'icône de tableau (abandonnée le 2026-12-08) ; la pastille du rail (couleur + initiales, `boardInitials()`, nom complet en infobulle) n'en est pas une. Description de tableau en texte simple, modifiée seulement par « Modifier… ».
