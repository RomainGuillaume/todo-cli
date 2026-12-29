# Phase 16 — Commandes CLI Status

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-16.md`

**Objectif :** exposer `todo status add/ls/cat/rm` au-dessus du repository Status, avec formats et filtres
communs (Phase 7), sur le même modèle que `todo type`.
**Dépend de :** Phases 7, 15.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (après Phase 14) : structure de référence la
  plus proche (rattachement organization/project, slug, formats, filtres, garde-fou de suppression).
- `exemples/README.md` Point 12.

## Contraintes
- Mêmes alias que les autres commandes de liste (`ls/all/list`, `cat/show/detail`, `rm/delete/erase`).
- `todo status add` demande : icône (emoji), nom, rattachement (organisation ou projet).
- `rm` refuse si des tickets utilisent ce statut, sauf `--force` (même limitation que Phase 14 tant que la table
  `ticket` n'existe pas : no-op documenté si nécessaire).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case `CreateStatusUseCase` | `src/application/use-cases/status/create-status.use-case.ts` + port | Compilation |
| 2 | Commande `todo status add` | `src/interfaces/cli/commands/status/status.command.ts` | Vérification manuelle |
| 3 | Commandes `todo status ls/cat/rm` (table/json/md, filtre) | idem | Vérification manuelle |
| 4 | Enregistrer la commande dans le programme principal | `src/interfaces/cli/index.ts` | `todo status --help` |

## Critères d'acceptation
- [ ] `todo status add` crée un statut avec icône, slug, nom.
- [ ] `todo status ls --format json` retourne un JSON valide.

## Vérification
    npm test
    npm run build
    node dist/index.js status add
    node dist/index.js status ls

## Hors périmètre
- Contraintes de transition entre statuts.

## Risques
Aucun risque particulier.

## Questions / blocage
Aucun.
