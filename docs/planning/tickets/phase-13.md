# Phase 13 — Rattacher TicketType à Organization/Project

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-13.md`

**Objectif :** ajouter à `TicketType` un rattachement optionnel à une `Organization` ou à un `Project`, avec la
règle « exactement l'un des deux », conformément à ADR-0003 (Point 7 du besoin).
**Dépend de :** Phases 4, 5.

## Contexte à lire
- `src/core/entities/ticket-type/` (entité, `create/`, `update/`) : champs à étendre.
- `src/infrastructure/databases/sqlite/migrations/20251103_create_ticket_type.ts` : table existante à faire
  évoluer par une migration additive (ne pas réécrire la migration déjà appliquée chez des utilisateurs du
  prototype).
- `src/infrastructure/databases/sqlite/adaptators/ticket-type/ticket-type.adaptator.ts`,
  `repositories/ticket-type.repository.ts` : conversions et requêtes à adapter.
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : règle de rattachement.

## Contraintes
- Nouvelle migration (ne pas modifier la migration existante) ajoutant `organization_id` (nullable, FK) et
  `project_id` (nullable, FK) à `ticket_type`.
- Validation applicative (pas de `CHECK` SQL) : la création/mise à jour d'un `TicketType` échoue si aucun des deux
  n'est fourni, ou si les deux le sont.
- Les types déjà existants en base (créés avant cette phase) restent valides sans migration de données forcée :
  traiter leur absence de rattachement comme un cas à documenter dans le rapport (par exemple visibles uniquement
  via un filtre explicite, pas une contrainte NOT NULL rétroactive).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Étendre `TicketType`, `CreateTicketType`, `UpdateTicketType` avec `organizationId`/`projectId` | `src/core/entities/ticket-type/**` | Compilation |
| 2 | Validation « exactement l'un des deux » | `create-titcket-type.validator.port.ts` ou use case | Tests unitaires |
| 3 | Migration additive (colonnes + FK) | `migrations/<timestamp>_add_org_project_to_ticket_type.ts` | Migration appliquée |
| 4 | Adapter le repository/adaptateur SQLite | `repositories/ticket-type.repository.ts`, `adaptators/ticket-type/ticket-type.adaptator.ts` | Tests existants + nouveaux verts |
| 5 | Adapter la commande `todo type add` pour demander le rattachement | `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` | Vérification manuelle |

## Critères d'acceptation
- [ ] Créer un `TicketType` sans organisation ni projet échoue avec un message clair.
- [ ] Créer un `TicketType` avec à la fois organisation et projet échoue avec un message clair.
- [ ] `todo type add` fonctionne de bout en bout avec le rattachement choisi.

## Vérification
    npm test
    npm run build
    node dist/index.js type add

## Hors périmètre
- Migration de données pour les types déjà existants sans rattachement (cf. contraintes).
- Commandes `ls`/`cat`/`rm` (Phase 14).

## Risques
Vérifier que la migration additive est idempotente (`IF NOT EXISTS` ou équivalent Knex) pour ne pas casser une
base déjà migrée.

## Questions / blocage
Aucun.
