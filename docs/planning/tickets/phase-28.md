# Phase 28 — `status` : mécanisme d'input + export/apply

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-28.md`

**Objectif :** `tea status add [input]` accepte le mécanisme d'input (interactif/JSON/fichier) de la Phase 23, et
`tea status export`/`tea status apply` sont disponibles, sur le même principe que `ticket` (Phase 26) mais avec
le contrat Markdown générique "table à une ligne" (pas de rendu dédié comme pour `ticket`).
**Dépend de :** Phases 23, 24.

## Contexte à lire
- `src/interfaces/cli/commands/status/status.command.ts` : flux interactif actuel de `add`.
- `docs/planning/adr/ADR-0006-mecanisme-input-generique-export-apply.md` (point 4) : contrat Markdown générique
  (table à une ligne) applicable à `status`.
- Phase 23 : schéma d'input "status", utilitaire `resolveInput`, parseur Markdown générique.
- Rappel ADR-0006 point 8 : pas de nouvelle commande `update` pour `status` dans ce lot — seul `add` gagne le
  mécanisme d'input ; `apply` reste la seule voie de mise à jour fichier/JSON pour ce modèle.

## Contraintes
- `tea status add [input]` : mêmes règles de résolution de mode que les autres commandes (Phase 23).
- `tea status export <slug> [--json|--md] [--output <file>]` réutilise le rendu de `cat`.
- `tea status apply <file>` résout le statut visé par son `slug` (+ `--organization`/`--project` si ambigu, comme
  `resolveSingleStatus` existant), le met à jour, échoue proprement s'il n'existe pas.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Brancher `resolveInput` sur `createStatusCommand` | `status.command.ts` | Exécution manuelle |
| 2 | Commande `tea status export` | `status.command.ts` | Exécution manuelle |
| 3 | Commande `tea status apply` (nécessite un use case/chemin de mise à jour, `StatusRepository.update` à vérifier/ajouter si absent) | `status.command.ts`, repository si besoin | Tests verts |

## Critères d'acceptation
- [ ] `tea status add '{"icon":"✅","name":"Done","organizationSlug":"..."}'` crée le statut sans prompt.
- [ ] `tea status export done --json` puis `tea status apply` sur le fichier modifié met à jour le statut visé.
- [ ] Un fichier ambigu (slug présent dans plusieurs organisations/projets) échoue avec le même message que
  `resolveSingleStatus` ("ambigu, utilisez --organization/--project").

## Vérification
    npm test
    npm run build

## Hors périmètre
- Nouvelle commande `tea status update` dédiée (seul `apply` permet la mise à jour fichier/JSON, cf. ADR-0006).

## Risques
Vérifier que `StatusRepositoryPort` expose bien une méthode de mise à jour utilisable par `apply` ; si elle
manque, l'ajouter en restant cohérent avec `TicketTypeRepository.update` déjà existant.

## Questions / blocage
Aucun.
