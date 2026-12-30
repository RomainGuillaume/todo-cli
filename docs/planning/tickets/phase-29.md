# Phase 29 — `organization`/`project`/`user` : mécanisme d'input + export/apply

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-29.md`

**Objectif :** `tea org add`, `tea project add`, `tea user add` acceptent le mécanisme d'input (Phase 23), et
chacun des trois modèles gagne des commandes `export`/`apply`.
**Dépend de :** Phases 23, 24.

## Contexte à lire
- `src/interfaces/cli/commands/organization/organization.command.ts`,
  `project/project.command.ts`, `user/user.command.ts` : flux interactifs actuels de `add`.
- Phase 23 : schémas d'input "organization"/"project"/"user", utilitaire `resolveInput`, parseur Markdown
  générique.
- Rappel ADR-0006 point 8 : pas de nouvelle commande `update` pour ces trois modèles dans ce lot — `apply` est la
  seule voie de mise à jour fichier/JSON.

## Contraintes
- Mêmes règles de résolution de mode (Phase 23) sur les trois `add`.
- `export`/`apply` par modèle, même contrat que la Phase 28 (table Markdown générique à une ligne).
- `project` : `apply` doit pouvoir cibler un projet ambigu (même slug dans plusieurs organisations) avec le même
  message d'erreur que `resolveSingleProject`.
- `organization`/`user` : résolution par `slug` (organisation) ou `id`/`name` (utilisateur), cohérente avec
  l'existant.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Brancher `resolveInput` sur les trois commandes `add` | `organization.command.ts`, `project.command.ts`, `user.command.ts` | Exécution manuelle |
| 2 | Commandes `export`/`apply` pour `organization` | `organization.command.ts` | Tests verts |
| 3 | Commandes `export`/`apply` pour `project` | `project.command.ts` | Tests verts |
| 4 | Commandes `export`/`apply` pour `user` | `user.command.ts` | Tests verts |

## Critères d'acceptation
- [ ] `tea org add '{"name":"Acme"}'`, `tea project add fichier.json`, `tea user add fichier.md` créent
  respectivement sans prompt, avec une erreur détaillée en cas d'entrée invalide.
- [ ] `export`/`apply` fonctionnent sur les trois modèles, avec les mêmes garde-fous de désambiguïsation que les
  commandes `cat`/`rm` existantes.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Nouvelles commandes `update` dédiées pour ces trois modèles (cf. ADR-0006 point 8).

## Risques
Volume de code répétitif sur trois modèles très similaires : factoriser la logique de résolution de mode/erreur
dans l'utilitaire de la Phase 23 plutôt que de la dupliquer trois fois dans ce ticket.

## Questions / blocage
Aucun.
