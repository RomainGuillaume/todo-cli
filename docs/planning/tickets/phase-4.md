# Phase 4 — Entité et persistance Organization

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-4.md`

**Objectif :** créer l'entité métier `Organization` et sa persistance SQLite, sur le même schéma hexagonal que
`TicketType`, sans commande CLI (couche backend uniquement).
**Dépend de :** ADR-0003.

## Contexte à lire
- `src/core/entities/ticket-type/` (entité, `create/`, `update/`, `query.ts`) : structure à reproduire pour
  `Organization`.
- `src/core/ports/repositories/ticket-type.repository.port.ts` : forme du port à reproduire.
- `src/infrastructure/databases/sqlite/models/ticket-type/ticket-type.model.ts`,
  `adaptators/ticket-type/ticket-type.adaptator.ts`, `repositories/ticket-type.repository.ts`,
  `repositories/ticket-type.repository.test.ts` : implémentation SQLite et tests à reproduire.
- `src/infrastructure/databases/sqlite/migrations/20251103_create_ticket_type.ts`,
  `migrations/migrations-table.ts` : style de migration.
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : schéma de la table `organization`.

## Contraintes
- Suivre l'architecture hexagonale existante : entité dans `core/entities/organization/`, port dans
  `core/ports/repositories/organization.repository.port.ts`, implémentation SQLite dans
  `infrastructure/databases/sqlite/repositories/organization.repository.ts`.
- `slug` généré à partir de `name` (minuscule, tirets), unique en base.
- Code en anglais, JSDoc uniquement, mot `public` obligatoire sur les méthodes de classe (cf. conventions du dépôt).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Entité `Organization`, `CreateOrganization`, `UpdateOrganization`, `OrganizationQuery` | `src/core/entities/organization/**` | Compilation |
| 2 | Port `OrganizationRepositoryPort` | `src/core/ports/repositories/organization.repository.port.ts` | Compilation |
| 3 | Migration `create_organization` (id, name, slug UNIQUE, created_at, updated_at) | `src/infrastructure/databases/sqlite/migrations/<timestamp>_create_organization.ts` | Migration appliquée sans erreur |
| 4 | Modèle + adaptateur persistant ↔ entité | `src/infrastructure/databases/sqlite/models/organization/`, `adaptators/organization/` | Compilation |
| 5 | Repository SQLite (`get`, `find`, `create`, `update`, `delete`) + tests | `repositories/organization.repository.ts`, `.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] Le repository SQLite crée, liste, lit, met à jour et supprime une organisation.
- [ ] La contrainte d'unicité sur `slug` est vérifiée par un test (doublon rejeté).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Toute commande CLI (`todo org ...`) : cf. Phase 8.
- Rattachement des projets/utilisateurs (gérés par leurs propres migrations en Phases 5 et 6, via clé étrangère
  vers `organization`).

## Risques
Aucun risque particulier : nouvelle table indépendante.

## Questions / blocage
Aucun.
