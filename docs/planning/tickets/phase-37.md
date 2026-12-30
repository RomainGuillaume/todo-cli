# Phase 37 — CI GitHub Actions : exécution des tests unitaires

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-37.md`

**Objectif :** une CI GitHub Actions exécute `npm test` (vitest, tests unitaires uniquement, pas de base de
données réelle) sur chaque push et chaque pull request.
**Dépend de :** aucune.

## Contexte à lire
- `package.json` : script `test` (`vitest run`), `engines.node` (`>=20.0.0`), dépendance native
  `better-sqlite3` (doit pouvoir s'installer/compiler sur `ubuntu-latest`).
- `package-lock.json` : présent à la racine, utilisable avec `npm ci`.
- Aucun répertoire `.github/` n'existe aujourd'hui dans le dépôt.

## Contraintes
- Un seul job suffit pour ce lot (demande explicite : « pour l'instant uniquement des TU dans la CI ») : pas de
  matrice de versions Node exagérée, pas de tests d'intégration base de données (PostgreSQL via Docker, etc.).
- Déclencheurs : `push` et `pull_request` (toutes branches, pas de filtre restrictif qui empêcherait de tester ce
  lot lui-même).
- Étapes : checkout, setup Node (version alignée sur `engines.node`, ex. 20.x), `npm ci` (utilise le lockfile
  existant), `npm test`.
- Ne pas lancer `npm run build` dans ce ticket (non demandé ; peut être ajouté plus tard si besoin, hors
  périmètre ici).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Créer le workflow GitHub Actions | `.github/workflows/ci.yml` (nouveau) | Workflow valide (lint YAML), déclenché sur push/PR |
| 2 | Vérifier que le job passe réellement sur ce dépôt (push de la branche) | — | Statut vert sur GitHub Actions |

## Critères d'acceptation
- [ ] Un fichier de workflow GitHub Actions exécute `npm ci` puis `npm test` sur `push` et `pull_request`.
- [ ] Le job passe (vert) sur la branche de ce ticket une fois poussé.
- [ ] Aucune base de données réelle (PostgreSQL) n'est requise par la CI.

## Vérification
    npm test
    cat .github/workflows/ci.yml
    git push origin <branche>   # puis vérifier le statut du job sur GitHub

## Hors périmètre
- Tests d'intégration PostgreSQL (nécessiterait un service Docker dans la CI) : non demandé.
- Lint/build dans la CI : non demandé par ce ticket.
- Déploiement/publication automatique du package : non demandé.

## Risques
`better-sqlite3` est un module natif : vérifier qu'il s'installe sans configuration supplémentaire sur
`ubuntu-latest` (c'est le cas en local sur une distribution Linux standard, aucun indice contraire dans le
projet).

## Questions / blocage
Aucun.
