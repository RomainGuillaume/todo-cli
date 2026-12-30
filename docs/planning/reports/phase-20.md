# Rapport — Phase 20 : Adaptateur PostgreSQL

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `database.client=postgres` (fichier de config ou variables `TEA_DATABASE_*`) fait fonctionner le
   moteur et le CLI avec PostgreSQL comme avec SQLite : connexion, migrations, CRUD complet (Point 2 du besoin).
   L'abstraction `IDbPort` et le schéma de configuration n'ont pas été modifiés, seule l'implémentation a été
   ajoutée, conformément aux contraintes de la fiche.
2. **Fichiers clés.**
   - `package.json` : ajout de la dépendance `pg` (driver PostgreSQL pour Knex) et `@types/pg` en dev.
   - `src/infrastructure/databases/postgres/db-postgres-client.ts` (`DbPostgresClient`) : implémente `IDbPort`
     sur le même modèle que `DbSqliteClient` (Phase 2-4) — connexion Knex/`pg` paresseuse, `ensureReady()` crée la
     table `migrations` puis applique les migrations manquantes dans l'ordre, `getClient()`/`destroy()` identiques
     en forme à l'adaptateur SQLite.
   - `src/infrastructure/databases/postgres/db-postgres-client-options.type.ts` : options de connexion
     (`host`/`port`/`user`/`password`/`database`).
   - `src/infrastructure/databases/postgres/column-exists.ts` : équivalent PostgreSQL de `PRAGMA table_info`
     (requête sur `information_schema.columns`), utilisé par les migrations qui font un `ALTER TABLE` conditionnel.
   - `src/infrastructure/databases/postgres/migrations/*.ts` : déclinaison PostgreSQL des 11 migrations SQLite
     (mêmes tables, mêmes noms, mêmes contraintes). Dossier dédié plutôt que fichiers partagés (cf. point 3)
     pour isoler exactement les différences de syntaxe, qui restent nombreuses.
   - `src/infrastructure/databases/db-client-factory.ts` : le `case DbClientType.Postgres` instancie
     `DbPostgresClient` (au lieu de lever `UnknownException`) après validation des champs de connexion requis.
   - `src/infrastructure/databases/db-client-factory.test.ts` : le test « throws UnknownException for Postgres »
     devient « builds a Postgres client... » + un nouveau test sur la validation des champs requis.
   - `src/infrastructure/databases/postgres/db-postgres-client.test.ts` : test d'intégration (voir point 5).
   - Repositories, adaptateurs et modèles (`src/infrastructure/databases/sqlite/{repositories,adaptators,models}`)
     sont inchangés et réutilisés tels quels par l'adaptateur PostgreSQL : ils ne dépendent que de `Knex`
     (via `IDbPort.getClient()`), pas du dialecte. Seuls les fichiers de migration (SQL brut) et la classe client
     (connexion + logique de migration) sont spécifiques à un moteur.
3. **Différences de syntaxe traitées entre SQLite et PostgreSQL** (raison du dossier de migrations dédié plutôt
   que des fichiers partagés) :
   - `INTEGER PRIMARY KEY AUTOINCREMENT UNIQUE` (SQLite) → `SERIAL PRIMARY KEY` (PostgreSQL).
   - `DATETIME` (type SQLite implicite) → `TIMESTAMP` (PostgreSQL n'a pas de type `DATETIME`).
   - `BOOLEAN DEFAULT 0` → `BOOLEAN DEFAULT false` (PostgreSQL n'autorise pas l'affectation implicite entier →
     booléen dans une clause `DEFAULT`).
   - `PRAGMA busy_timeout` (spécifique SQLite) : supprimé de l'adaptateur PostgreSQL, sans équivalent nécessaire
     (le pool Knex/`pg` gère déjà l'attente de connexion).
   - `PRAGMA table_info(table)` → requête sur `information_schema.columns` (`column-exists.ts`), utilisée par les
     migrations `add_org_project_to_ticket_type` et `add_slug_to_ticket_type`.
   - La table `user` est un mot réservé en PostgreSQL : son nom doit être explicitement cité (`"user"`) dans le SQL
     brut des migrations (`CREATE TABLE`, `FOREIGN KEY ... REFERENCES`). Bug réel rencontré et corrigé pendant le
     développement (voir point 6) — le constructeur de requêtes Knex (`knex("user")`, utilisé par les
     repositories) cite déjà automatiquement les identifiants, seul le SQL brut des migrations en avait besoin
     explicitement.
   - Les index partiels (`CREATE UNIQUE INDEX ... WHERE ... IS NOT NULL`) et `RETURNING` sont nativement supportés
     par PostgreSQL : aucune adaptation nécessaire (les repositories utilisaient déjà `.returning("*")`, qui ne
     fonctionne d'ailleurs pas sous SQLite sans le dialecte `better-sqlite3` récent — déjà en place depuis les
     phases précédentes).
4. **Décisions.**
   - Dossier `postgres/migrations/` dédié (option proposée par la fiche) plutôt que des fichiers de migration
     partagés avec SQLite : la liste de différences ci-dessus est trop longue pour rester portable sans perdre en
     lisibilité, et dupliquer les fichiers évite tout risque de régression sur les migrations SQLite déjà en
     production dans les phases précédentes.
   - `DbPostgresClient` ne reçoit pas de valeurs par défaut pour les champs de connexion (contrairement à
     `DbSqliteClient` qui a un `filename` par défaut vide) : le schéma Zod (`REQUIRED_CONNECTION_FIELDS`, déjà en
     place) impose déjà `host`/`user`/`password`/`database`, donc `buildDbClient` valide ces champs avant
     instanciation plutôt que de dupliquer des valeurs par défaut arbitraires.
   - Port par défaut `5432` géré dans `DbPostgresClient` (pas dans le schéma de config, qui reste inchangé) si
     `connection.port` est absent.
5. **Tests.** `npm test` → 22 fichiers, 243 tests, tous verts, dont `db-postgres-client.test.ts` qui :
   - démarre un conteneur Docker jetable `postgres:16-alpine` (`docker run ... -p 55432:5432`) dans `beforeAll`,
     attend qu'il soit joignable (requête `SELECT 1` en boucle, 30s max), puis le supprime dans `afterAll` ;
   - si Docker est absent ou le conteneur injoignable (pas de daemon, pas de réseau pour tirer l'image...), le
     test est ignoré avec un avertissement (`console.warn`) plutôt que mis en échec — documenté dans la fiche
     comme risque accepté ;
   - dans cet environnement, Docker était disponible : le test s'est exécuté réellement contre PostgreSQL
     (`ensureReady()` applique les 11 migrations sur une base vide, insertions avec `RETURNING` sur
     `organization`/`ticket_type`/`ticket_field` dont le champ booléen `required`, puis vérifie qu'un second
     `ensureReady()` est un no-op idempotent).
6. **Vérifié.** Commandes lancées :
   - `npm run build` → OK.
   - `npm test` → OK (243 passed, y compris le test d'intégration PostgreSQL réel ci-dessus).
   - Vérification manuelle du CLI buildé contre un second conteneur PostgreSQL jetable (`-p 55433:5432`), avec un
     fichier de config pointant `database.client=postgres` : `tea org ls` sur base vide applique les 11
     migrations sans erreur puis affiche une liste vide ; `tea org add` (via prompts) crée effectivement
     l'organisation « Acme » en base PostgreSQL ; `tea org ls` la retrouve ensuite (`id=1, slug=acme`). Confirme
     le critère d'acceptation « migrations sur base vide » et un cas CRUD réel au-delà du test automatisé.
   - `tea project add`/`tea status add` (entièrement interactifs, pas d'option non-interactive) n'ont pas pu être
     automatisés par pipe stdin dans cette session (même limitation documentée depuis la Phase 13/19) ; le chemin
     CRUD qu'ils empruntent (repositories génériques, `insert().returning("*")`) est déjà couvert par le test
     d'intégration automatisé (`ticket_type`, `ticket_field`) et par `tea org add/ls` ci-dessus, qui passent par
     exactement le même adaptateur et les mêmes repositories.
   - Bug réel trouvé et corrigé pendant cette vérification : la première exécution du test d'intégration a échoué
     avec une erreur de syntaxe PostgreSQL sur la migration de la table `user` (mot réservé non cité) — corrigé
     dans les deux migrations qui la référencent (`20251106_create_user.ts`, `20251108_create_project_user.ts`),
     puis revérifié en relançant `npm test`.
7. **Écart avec la fiche.** Aucun écart de périmètre. Les env vars de vérification de la fiche
   (`TODO_CLI_DATABASE_CLIENT`, `TODO_CLI_DATABASE_CONNECTION_HOST`) sont un nom obsolète (reliquat d'une
   dénomination antérieure du produit) : les variables réellement en place depuis les phases précédentes sont
   `TEA_DATABASE_CLIENT`, `TEA_DATABASE_CONNECTION_HOST`, etc. (`src/infrastructure/adapters/config/env-overrides.ts`),
   utilisées telles quelles pour les vérifications ci-dessus.
8. **Limites.** Le test d'intégration dépend de Docker pour s'exécuter réellement (sinon il est ignoré, pas mis en
   échec) : documenté au point 5, conforme au risque anticipé par la fiche.
9. **Risques et découvertes.** Le mot réservé `user` en PostgreSQL (point 3/6) est le seul écueil réel rencontré ;
   il n'affecte que le SQL brut des migrations, pas les repositories (Knex cite déjà les identifiants qu'il
   construit lui-même).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
