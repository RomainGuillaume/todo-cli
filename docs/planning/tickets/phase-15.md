# Phase 15 — Entité et persistance Status

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-15.md`

**Objectif :** créer l'entité métier `Status` (icon, slug, name), rattachée à une organisation ou un projet
(même règle que `TicketType`), et sa persistance SQLite. Couvre la persistance du Point 12 du besoin.
**Dépend de :** Phase 13.

## Contexte à lire
- `src/core/entities/ticket-type/` (après Phase 13) : structure de référence, y compris le rattachement
  organization/project et la validation « exactement l'un des deux ».
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : schéma de la table `status`.
- `exemples/README.md` Point 12 : « un status doit avoir une icone, un slug et un name » ; « un ticket peut changer
  de status n'importe comment ».

## Contraintes
- `status(id, icon, slug, name, organization_id nullable, project_id nullable, created_at, updated_at)`.
- Même validation applicative que `TicketType` : exactement l'un de `organization_id`/`project_id`.
- Pas de machine à états : aucune contrainte de transition entre statuts dans cette phase.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Entité `Status`, `CreateStatus`, `UpdateStatus`, `StatusQuery` | `src/core/entities/status/**` | Compilation |
| 2 | Port `StatusRepositoryPort` | `src/core/ports/repositories/status.repository.port.ts` | Compilation |
| 3 | Migration `create_status` | `migrations/<timestamp>_create_status.ts` | Migration appliquée |
| 4 | Modèle + adaptateur persistant ↔ entité | `models/status/`, `adaptators/status/` | Compilation |
| 5 | Repository SQLite (`get`, `find`, `create`, `update`, `delete`) + tests | `repositories/status.repository.ts`, `.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] Le repository SQLite couvre `get`, `find`, `create`, `update`, `delete` pour `Status`.
- [ ] La validation « exactement l'un de organization/project » est testée (rejet des deux cas invalides).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Commandes CLI (`todo status ...`) : cf. Phase 16.
- Contraintes de transition entre statuts.

## Risques
Aucun risque particulier.

## Questions / blocage
Aucun.
