# Phase 24 — Rendu markdown stylisé + raccourcis `--json`/`--md`

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-24.md`

**Objectif :** l'affichage au format markdown (`--format md`/`markdown`) est stylisé pour le terminal (pas un
tableau Markdown brut), et les raccourcis `--json`/`--md` fonctionnent partout où `--format` existe déjà.
**Dépend de :** aucune.

## Contexte à lire
- `src/interfaces/cli/utils/output-formatter.ts` : `formatRows`/`formatAsMarkdown`, point d'entrée unique du
  rendu, à faire passer par une lib de rendu terminal pour le cas Markdown.
- Chaque commande avec `--format <format>` : `src/interfaces/cli/commands/{organization,project,user,status,
  ticket-type,ticket}/*.command.ts`.
- `package.json` : dépendances actuelles (`chalk` déjà présent).

## Contraintes
- Ajouter une dépendance de rendu Markdown terminal (ex. `marked` + `marked-terminal`) ; le choix exact est laissé
  au développeur, tant que le rendu reste lisible dans un terminal standard (couleurs via `chalk` déjà en place
  à respecter/compléter, pas à remplacer).
- Le format `json`/`table` n'est pas affecté, seul le rendu `markdown`/`md` change visuellement.
- `--json` équivaut à `--format json`, `--md` à `--format md` ; fournir `--format` **et** un raccourci en même
  temps est une erreur explicite (cf. ADR-0006 point 7), pas une priorité silencieuse.
- Pas de changement de signature de `formatRows` qui casserait les appels existants au-delà de l'ajout du rendu
  stylisé.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Ajouter la dépendance de rendu Markdown terminal | `package.json` | `npm install` sans erreur |
| 2 | Brancher le rendu stylisé dans `formatAsMarkdown` | `output-formatter.ts` (+ `.test.ts`) | Tests verts |
| 3 | Ajouter `--json`/`--md` (et la détection de conflit avec `--format`) sur chaque commande `ls`/`cat` existante | les 6 fichiers de commande listés ci-dessus | Exécution manuelle |

## Critères d'acceptation
- [ ] `tea ticket cat <id> --md` affiche un rendu stylisé (gras, puces, etc.) au lieu d'un tableau Markdown brut.
- [ ] `--json` et `--md` produisent le même résultat que `--format json`/`--format md` sur chaque commande
  concernée.
- [ ] `--format json --md` (ou toute combinaison incohérente) échoue avec un message d'erreur clair.

## Vérification
    npm test
    npm run build
    node dist/index.js ticket cat 1 --md

## Hors périmètre
- Commandes `export`/`apply` (introduites en Phases 26, 28, 29, qui réutiliseront ces mêmes raccourcis).
- Le mécanisme "format d'input" côté commandes de mutation (Phase 23 et suivantes).

## Risques
Aucun risque majeur ; vérifier que le rendu stylisé reste correct quand la sortie est redirigée vers un fichier
(`--output`), où la colorisation ANSI ne doit pas polluer le fichier écrit.

## Questions / blocage
Aucun.
