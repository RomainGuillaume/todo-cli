# Phase 10 — Commandes CLI User et identité courante

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-10.md`

**Objectif :** exposer la commande `todo user` (création interactive, liste, détail, suppression) et une identité
courante simplifiée pour le mode local mono-dev (Point 6 : « Who are you ? » demandé une seule fois).
**Dépend de :** Phases 6, 7, 8.

## Contexte à lire
- `src/interfaces/cli/commands/organization/organization.command.ts` (Phase 8) : structure de commande à
  reproduire.
- `src/infrastructure/adapters/config/config.service.ts`, `type.ts` : config générale utilisateur, où stocker le
  pointeur vers l'utilisateur courant (ex. `currentUserId` dans le fichier global).
- `exemples/README.md` Point 6 : exemple de flux « Who are you ? Maxwell ».

## Contraintes
- L'identité courante (« qui suis-je ») est stockée dans la configuration **générale** (fichier global,
  `~/.config/todo-cli/config.json`), pas dans la config projet : elle doit survivre d'un projet à l'autre en mode
  local mono-dev.
- Si aucune identité n'est connue quand une commande en a besoin, demander une seule fois (prompt), puis
  persister ; ne plus redemander ensuite.
- Alias identiques aux Phases 8 et 9 (`ls/all/list`, `cat/show/detail`, `rm/delete/erase`).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Étendre le schéma de config générale avec un identifiant d'utilisateur courant optionnel | `src/infrastructure/adapters/config/schema.ts`, `type.ts` | Compilation, tests existants toujours verts |
| 2 | Use case `CreateUserUseCase` | `src/application/use-cases/user/create-user.use-case.ts` + port | Compilation |
| 3 | Commande `todo user add` (sélection organisation, prompt nom) | `src/interfaces/cli/commands/user/user.command.ts` | Vérification manuelle |
| 4 | Commandes `todo user ls/cat/rm` (table/json/md, filtre) | idem | Vérification manuelle |
| 5 | Utilitaire « identité courante » : lit la config générale, prompt si absent, persiste | `src/interfaces/cli/utils/current-user.ts` | Vérification manuelle |
| 6 | Enregistrer la commande dans le programme principal | `src/interfaces/cli/index.ts` | `todo user --help` affiche les sous-commandes |

## Critères d'acceptation
- [ ] `todo user add` crée un utilisateur rattaché à une organisation existante.
- [ ] Une commande nécessitant l'identité courante demande le nom une seule fois, puis ne le redemande plus lors
  d'une commande suivante (même processus ou processus suivant, via la config générale persistée).

## Vérification
    npm test
    npm run build
    node dist/index.js user add
    node dist/index.js user ls --format json

## Hors périmètre
- Authentification/habilitations déléguées à un fournisseur externe (mode distant multi-dev).

## Risques
Veiller à ne pas casser la rétrocompatibilité du fichier de config générale déjà écrit par des utilisateurs du
prototype (champ optionnel, valeur par défaut absente).

## Questions / blocage
Aucun.
