# Phase 1 — Rétablir le CLI TypeScript

**Statut :** fait · **Lot :** maintenance · **Type :** bug
**Niveau :** simple · **Rapport :** [phase-1](../reports/phase-1.md)

**Objectif :** terminer le raccordement des commandes après le déplacement de la configuration.
**Dépend de :** modifications locales de `feat/bootstrap`.

## Contexte à lire
- `src/index.ts`, `src/interfaces/cli/index.ts`, `vitest.config.ts`

## Contraintes
Conserver TypeScript strict et les chemins d'entrée npm.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Reproduire les erreurs et inclure les specs | Vitest, tests CLI | Échec initial |
| 2 | Rétablir le démarrage et le cycle SQLite | Entrées, commandes, hook | Compilation et commandes réussies |

## Critères d'acceptation
- [x] `version` et `config` fonctionnent sans SQLite ; `type` initialise la base.

## Vérification
    npm test
    npm run build
    node dist/index.js version

## Hors périmètre
Nouveaux moteurs de base de données.

## Risques
Tester avec des répertoires XDG temporaires.

## Questions / blocage
Aucun.
