# Phase 8 — Commandes CLI Organization

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-8.md`

**Objectif :** exposer la commande `todo org` (création interactive, liste, détail, suppression) au-dessus du
repository Organization, avec formats et filtres.
**Dépend de :** Phases 4, 7.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : structure de commande à reproduire
  (sous-commande `add` interactive, commande parente listant).
- `src/interfaces/cli/index.ts` : enregistrement des commandes dans le programme principal.
- `src/interfaces/cli/utils/output-formatter.ts`, `filter-parser.ts` (Phase 7) : à utiliser pour `ls`/`cat`.
- `exemples/README.md` Point 10 et Point 7 (exemples `ls/all/list`, `cat/show/detail`, `rm/delete/erase`).

## Contraintes
- Alias de sous-commandes conformes aux exemples : `ls`/`all`/`list`, `cat`/`show`/`detail`, `rm`/`delete`/`erase`.
- `rm` refuse la suppression (message d'erreur clair) si l'organisation a des projets liés, sauf `--force`/`-f`.
- `--format json|markdown|md` et `--output <file>` disponibles sur `ls` et `cat` (via Phase 7).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case `CreateOrganizationUseCase` | `src/application/use-cases/organization/create-organization.use-case.ts` + port associé | Compilation |
| 2 | Commande `todo org add` (prompt nom, slug dérivé) | `src/interfaces/cli/commands/organization/organization.command.ts` | Vérification manuelle |
| 3 | Commande `todo org ls` (table/json/md, filtre) | idem | Vérification manuelle |
| 4 | Commande `todo org cat <slug>` (table/json/md) | idem | Vérification manuelle |
| 5 | Commande `todo org rm <slug>` (garde-fou projets liés, `--force`) | idem | Vérification manuelle |
| 6 | Enregistrer la commande dans le programme principal | `src/interfaces/cli/index.ts` | `todo org --help` affiche les sous-commandes |

## Critères d'acceptation
- [ ] `todo org add` crée une organisation et affiche une confirmation.
- [ ] `todo org ls --format json` retourne un JSON valide des organisations.
- [ ] `todo org rm <slug>` sans `--force` échoue si des projets sont liés, avec un message clair.

## Vérification
    npm test
    npm run build
    node dist/index.js org add
    node dist/index.js org ls --format json
    node dist/index.js org cat <slug>

## Hors périmètre
- Gestion des utilisateurs autorisés sur un projet (Phase 9).

## Risques
Aucun risque particulier.

## Questions / blocage
Aucun.
