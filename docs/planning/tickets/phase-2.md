# Phase 2 — Renommer le produit en Teapot (commande `tea`)

**Statut :** fait
**Lot :** [1](../lots/lot-1-nom-et-configuration.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-2.md`

**Objectif :** appliquer le nom commercial **Teapot** et la commande shell **`tea`** décidés par l'utilisateur
(ADR-0001), en renommant aussi les identifiants techniques dérivés (répertoires de config/données, préfixe des
variables d'environnement, fichier de config projet, fichier d'entrée du binaire).
**Dépend de :** ADR-0001 (tranché).

## Contexte à lire
- `docs/planning/adr/ADR-0001-nom-du-produit.md` : décision complète.
- `package.json` : `name`, `description`, `bin`.
- `src/bin/todo-cli.ts`, `src/index.ts` : point d'entrée du binaire.
- `src/infrastructure/adapters/config/default.ts` : noms de répertoires `~/.config`/`~/.local/share`.
- `src/infrastructure/adapters/config/env-overrides.ts`, `config.service.ts` : préfixe `TODO_CLI_*` et `TODO_FILE`.
- `src/interfaces/cli/cli.test.ts`, `config.service.spec.ts`, `env-overrides.spec.ts`, `default.spec.ts` : tests
  référençant ces valeurs, à mettre à jour avec le nouveau nommage.
- `README.md` : titre et introduction.

## Contraintes
- Pas de couche de rétrocompatibilité (pas d'alias `todo`, pas de lecture de l'ancien préfixe `TODO_CLI_*`) :
  le projet n'a pas d'utilisateurs en production (cf. ADR-0001).
- Le renommage du préfixe d'environnement couvre toutes les clés listées dans `env-overrides.ts`
  (`TODO_CLI_DATABASE_CLIENT`, `..._CONNECTION_*`, `..._MIGRATIONS_DIRECTORY`, `TODO_CLI_DEV`,
  `TODO_CLI_LOGGER_LEVEL`) → équivalents `TEA_*`.
- `TODO_FILE` → `TEA_FILE` (utilisé à partir de la Phase 3 ; si la variable n'existe pas encore dans le code à ce
  stade, ne rien faire de plus que de noter le futur nom pour la Phase 3).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Renommer le paquet et la commande | `package.json` (`name: "teapot"`, `description`, `bin: {"tea": "dist/index.js"}`) | `npm run build` sans erreur |
| 2 | Renommer le fichier d'entrée du binaire | `src/bin/todo-cli.ts` → `src/bin/tea.ts`, `src/index.ts` | Compilation |
| 3 | Renommer les répertoires de config/données | `src/infrastructure/adapters/config/default.ts` (`todo-cli` → `tea`) | `default.spec.ts` vert |
| 4 | Renommer le préfixe des variables d'environnement | `env-overrides.ts`, `config.service.ts` (commentaires inclus) | `env-overrides.spec.ts`, `config.service.spec.ts` verts |
| 5 | Mettre à jour les tests existants avec les nouvelles valeurs | `cli.test.ts`, `config.service.spec.ts`, `env-overrides.spec.ts`, `default.spec.ts` | Tests verts |
| 6 | Mettre à jour le titre et l'intro du README | `README.md` | Relecture manuelle |

## Critères d'acceptation
- [x] `npm run build` produit `dist/bin/tea.js` ; `node dist/index.js version` affiche `teapot <version>`.
- [x] `node dist/index.js --help` affiche la description Teapot.
- [x] Le fichier de config global est créé dans `~/.config/tea/config.json` et la base par défaut dans
  `~/.local/share/tea/`.
- [x] Les variables `TEA_DATABASE_CLIENT`, `TEA_DEV`, etc. sont prises en compte ; `TODO_CLI_*` n'a plus d'effet.
- [x] Tous les tests existants passent avec les nouvelles valeurs (plus aucune occurrence de `todo-cli`/`TODO_CLI_`
  dans le code source ou les tests, hors `docs/`).

## Vérification
    npm test
    npm run build
    node dist/index.js version
    node dist/index.js --help

## Hors périmètre
- Renommage du nom du dépôt Git.
- Migration des configs/bases déjà écrites sous l'ancien nommage (pas d'utilisateurs en production).
- La couche de config projet (`.tea.json`, `TEA_FILE`) elle-même : cf. Phase 3 (qui doit utiliser directement les
  nouveaux noms `TEA_FILE`/`.tea.json`).

## Risques
Vérifier qu'aucune occurrence résiduelle de `todo-cli`/`TODO_CLI_` ne subsiste dans `src/` après le renommage
(`grep` de contrôle avant de clore le ticket).

## Questions / blocage
Aucun — nom et commande tranchés par l'utilisateur : **Teapot** / `tea`.
