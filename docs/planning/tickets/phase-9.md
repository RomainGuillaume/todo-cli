# Phase 9 — Commandes CLI Project

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-9.md`

**Objectif :** exposer la commande `todo project` (création interactive, liste, détail, suppression, gestion des
utilisateurs autorisés) au-dessus du repository Project.
**Dépend de :** Phases 5, 7, 8.

## Contexte à lire
- `src/interfaces/cli/commands/organization/organization.command.ts` (Phase 8) : structure de commande à
  reproduire.
- `exemples/README.md` Point 9 : « il doit avoir une liste d'utilisateurs autorisés à travailler dessus ».

## Contraintes
- `todo project add` demande l'organisation parente (sélection parmi les organisations existantes si plusieurs,
  auto-sélection si une seule).
- Alias identiques à la Phase 8 (`ls/all/list`, `cat/show/detail`, `rm/delete/erase`).
- Nouvelles sous-commandes pour la gestion des utilisateurs autorisés : `todo project user add <project> <user>`
  et `todo project user rm <project> <user>`.
- `rm` d'un projet refuse si des tickets y sont déjà liés (anticipation du Lot 4), sauf `--force`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case `CreateProjectUseCase` | `src/application/use-cases/project/create-project.use-case.ts` + port | Compilation |
| 2 | Commande `todo project add` (sélection organisation, prompt nom) | `src/interfaces/cli/commands/project/project.command.ts` | Vérification manuelle |
| 3 | Commandes `todo project ls/cat/rm` (table/json/md, filtre) | idem | Vérification manuelle |
| 4 | Sous-commandes `todo project user add/rm` | idem | Vérification manuelle |
| 5 | Enregistrer la commande dans le programme principal | `src/interfaces/cli/index.ts` | `todo project --help` affiche les sous-commandes |

## Critères d'acceptation
- [ ] `todo project add` crée un projet rattaché à une organisation existante.
- [ ] `todo project user add <project> <user>` autorise un utilisateur, visible ensuite dans `todo project cat`.
- [ ] `todo project rm` sans `--force` échoue si des tickets sont liés (message clair, même si la table `ticket`
  n'existe pas encore à ce stade : vérifier simplement l'absence de dépendance connue au moment de ce ticket).

## Vérification
    npm test
    npm run build
    node dist/index.js project add
    node dist/index.js project cat <slug>

## Hors périmètre
- Gestion des rôles fins par utilisateur sur un projet (simple présence/absence, cf. ADR-0003).

## Risques
Si la table `ticket` n'existe pas encore (Lot 4 non livré), la vérification de « tickets liés » dans `rm` doit être
écrite de façon à ne pas référencer une table absente : prévoir cette vérification comme un no-op jusqu'à la
Phase 17, en le signalant dans le rapport.

## Questions / blocage
Aucun.
