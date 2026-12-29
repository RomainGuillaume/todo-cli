# Lot 5 — Support PostgreSQL

**Statut :** backlog
**Tickets :** phase-20 · **ADR :** aucun (suit le modèle de données des ADR-0003)

## Demande initiale

`exemples/README.md`, Point 2 : le moteur doit accepter SQLite et PostgreSQL comme BDD, configurable via fichier de
config ou variable d'env.

## Questions et réponses

| Question | Réponse |
|---|---|
| Faut-il réécrire l'abstraction `IDbPort` / `DbClientType` ? | Non, elle existe déjà (`src/core/ports/database/`, `db-client-factory.ts`) et prévoit déjà PostgreSQL ; il manque uniquement l'implémentation. |

## Analyse

`DbClientType.Postgres` existe déjà dans l'énumération et la configuration (schéma Zod exige déjà
`host/user/password/database` pour ce client), mais `buildDbClient` lève une `UnknownException` : il n'y a pas
d'adaptateur. Ce lot ajoute l'implémentation sans changer l'abstraction.

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 20 | Adaptateur PostgreSQL (`IDbPort` complet + migrations équivalentes) | Lots 2 et 4 livrés (schéma stabilisé) | difficile |

## Hors périmètre

- Réplication, pooling avancé, haute disponibilité (mode entreprise, hors périmètre général cf. ADR-0004).

## Critères de livraison

- [ ] `database.client=postgres` dans la config (fichier ou `TODO_CLI_DATABASE_CLIENT`) fait fonctionner toutes les
  commandes déjà disponibles en SQLite, migrations comprises.
