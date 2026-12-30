# Phase 30 — `ticket-type export`/`apply`

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-30.md`

**Objectif :** `tea type export <slug>`/`tea type apply <file>` sont disponibles, sur le même principe que
`status`/`organization`/`project`/`user` (contrat Markdown générique "table à une ligne"), en tenant compte des
champs (`TicketField`) déclarés par le type.
**Dépend de :** Phases 23, 24, 27.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `toDetailRow`/`toDisplayRow` déjà utilisés
  par `cat`, réutilisables tels quels par `export`.
- Phase 27 : commande `update` et use cases d'ajout/suppression de champ, que `apply` doit utiliser pour
  répercuter un changement de champs décrit dans le fichier (plutôt que de réinventer une mise à jour directe en
  base qui contournerait la rétro-application aux tickets).
- `docs/planning/adr/ADR-0006-mecanisme-input-generique-export-apply.md` (point 4) : contrat Markdown générique.

## Contraintes
- `export` inclut la liste des champs déclarés par le type (déjà visible via `cat`, colonne `fields`) ; le format
  JSON doit lister les champs de façon exploitable par `apply` (nom, type, obligatoire, valeur par défaut), pas
  seulement un décompte.
- `apply` sur un fichier qui modifie la liste des champs doit passer par les use cases de la Phase 27 (ajout/
  retrait de champ avec rétro-application), pas par une écriture directe qui laisserait les tickets existants
  incohérents.
- `apply` résout le type visé par son `slug` (+ `--organization`/`--project` si ambigu, comme
  `resolveSingleTicketType` existant).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Étendre la projection `export` pour inclure le détail des champs (pas seulement leur nombre) | `ticket-type.command.ts` | Tests verts |
| 2 | Commande `tea type export` | `ticket-type.command.ts` | Exécution manuelle |
| 3 | Commande `tea type apply` (délègue à `update` + aux use cases d'ajout/retrait de champ de la Phase 27 pour toute différence de champs) | `ticket-type.command.ts` | Tests verts |

## Critères d'acceptation
- [ ] `tea type export epic --json` liste les champs du type avec leur définition complète.
- [ ] Modifier le nom d'un type dans le fichier exporté puis `apply` met à jour le type.
- [ ] Ajouter un champ dans le fichier exporté puis `apply` crée le champ et rétro-applique la valeur par défaut
  aux tickets existants (même comportement que `tea type field add`, Phase 27).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Aucun au-delà de ce qui est listé dans les tâches.

## Risques
`apply` doit diffier la liste de champs du fichier avec celle en base pour savoir quoi ajouter/retirer : logique
de diff à garder simple (comparaison par `name`), pas de renommage de champ implicite.

## Questions / blocage
Aucun.
