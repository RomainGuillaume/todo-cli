# Phase 20 — Adaptateur PostgreSQL

**Statut :** à faire
**Lot :** [5](../lots/lot-5-postgresql.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-20.md`

**Objectif :** implémenter l'adaptateur PostgreSQL (`IDbPort`) permettant au moteur et au CLI de fonctionner avec
PostgreSQL comme avec SQLite, conformément au Point 2 du besoin. L'abstraction existe déjà ; il manque
l'implémentation.
**Dépend de :** schéma de données stabilisé (Lots 2 et 4 livrés).

## Contexte à lire
- `src/core/ports/database/db-port.interface.ts`, `db-client-type.enum.ts` : abstraction déjà en place.
- `src/infrastructure/databases/db-client-factory.ts` : switch `DbClientType.Postgres` qui lève aujourd'hui une
  `UnknownException` — à remplacer par l'instanciation du nouvel adaptateur.
- `src/infrastructure/databases/sqlite/db-sqlite-client.ts` : implémentation SQLite de référence (même forme
  attendue pour PostgreSQL : connexion, `migrationsUp`, `getClient`).
- `src/infrastructure/databases/sqlite/migrations/*.ts` : migrations SQLite existantes, à décliner en migrations
  Knex compatibles PostgreSQL (idéalement les mêmes fichiers si la syntaxe Knex reste portable, sinon des
  migrations dédiées).
- `src/infrastructure/adapters/config/schema.ts` : `REQUIRED_CONNECTION_FIELDS[DbClientType.Postgres]` déjà défini
  (`host`, `user`, `password`, `database`).

## Contraintes
- Réutiliser Knex (déjà une dépendance) avec le driver `pg` pour PostgreSQL.
- Ne pas modifier l'abstraction `IDbPort` ni le schéma de configuration existants : seule l'implémentation change.
- Toutes les migrations existantes (organization, project, user, ticket_type, ticket_field, status, ticket,
  ticket_relation, project_user) doivent avoir un équivalent fonctionnel sous PostgreSQL.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Ajouter la dépendance `pg` | `package.json` | `npm install` sans erreur |
| 2 | Implémenter `DbPostgresClient` (`IDbPort`) | `src/infrastructure/databases/postgres/db-postgres-client.ts` | Compilation |
| 3 | Adapter `db-client-factory.ts` pour instancier `DbPostgresClient` | `db-client-factory.ts` | Compilation |
| 4 | Vérifier/adapter chaque migration pour la compatibilité PostgreSQL (types SQL, `RETURNING`, etc.) | `infrastructure/databases/sqlite/migrations/*.ts` ou nouveau dossier partagé | Migrations appliquées sur PostgreSQL |
| 5 | Tests d'intégration contre une instance PostgreSQL (conteneur de test) | `db-postgres-client.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] `database.client=postgres` avec une connexion valide fait fonctionner `todo org/project/user/type/status`
  (CRUD complet) comme en SQLite.
- [ ] Les migrations s'appliquent sans erreur sur une base PostgreSQL vide.

## Vérification
    npm test
    npm run build
    TODO_CLI_DATABASE_CLIENT=postgres TODO_CLI_DATABASE_CONNECTION_HOST=... node dist/index.js org ls

## Hors périmètre
- Réplication, pooling avancé, haute disponibilité.
- Migration automatique de données SQLite → PostgreSQL.

## Risques
Les tests d'intégration nécessitent une instance PostgreSQL disponible en CI/local (conteneur) : à documenter
clairement dans le rapport si l'environnement d'exécution ne permet pas de la démarrer.

## Questions / blocage
Aucun.
