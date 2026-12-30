# Phase 31 — Totaux des champs de type liste dans les commandes de listing

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-31.md`

**Objectif :** dans les commandes de listing (`ls`/`list`/`all`), tout champ de type liste (children d'un ticket,
fields d'un type de ticket, ou tout autre champ sous forme de liste ajouté plus tard) est résumé par son total,
au format shell `(5 children; 15 fields;)`, plutôt que par son contenu complet.
**Dépend de :** aucune.

## Contexte à lire
- `src/interfaces/cli/utils/output-formatter.ts` : point d'entrée unique du rendu (`formatRows`), à compléter
  d'un petit utilitaire de formatage des totaux, réutilisable par toutes les commandes concernées.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `TICKET_COLUMNS`, `toDisplayRow()` — la commande
  `ls` ne montre aujourd'hui ni les children ni aucun total.
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `toDisplayRow()` affiche déjà
  `"${n} fields"` en `ls` — à reformater avec le nouvel utilitaire plutôt qu'à la main.
- `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts`, `listChildren()` : seule méthode
  disponible pour compter les children d'un ticket (pas de méthode de comptage dédiée).

## Contraintes
- Un seul utilitaire partagé produit le format `(N label; N label;)` à partir d'une liste de `{label, count}`,
  pour éviter que chaque commande réinvente sa propre chaîne.
- Le format s'applique uniquement aux commandes `ls`/`list`/`all` ; `cat`/`show`/`detail` affichent le détail
  complet de la liste, pas un total (cf. Phase 32).
- `tea ticket ls` ajoute une colonne `children` avec le total de children de chaque ticket (le dataset d'une
  commande CLI reste petit : un appel `listChildren` par ticket listé est suffisant, pas besoin d'une requête de
  comptage dédiée pour cette phase).
- `tea type ls` conserve sa colonne `fields`, reformatée avec le nouvel utilitaire au lieu de la chaîne actuelle.
- Le format `json` doit rester exploitable par un script : le total reste une chaîne lisible dans la même
  colonne (pas de structure différente entre `table`/`markdown`/`json` pour cette colonne).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Utilitaire `formatListTotals(entries: {label: string; count: number}[]): string` | `output-formatter.ts` (+ `.test.ts`) | Tests verts |
| 2 | Ajouter une colonne `children` à `tea ticket ls`, calculée via `listChildren` | `ticket.command.ts` | Tests verts |
| 3 | Reformater la colonne `fields` de `tea type ls` avec `formatListTotals` | `ticket-type.command.ts` | Tests verts |

## Critères d'acceptation
- [ ] `tea ticket ls` affiche une colonne `children` au format `(3 children;)` (ou `(0 children;)` si aucun).
- [ ] `tea type ls` affiche sa colonne `fields` au format `(15 fields;)` au lieu de `"15 fields"`.
- [ ] `formatListTotals([])` et les cas à une seule entrée sont couverts par un test unitaire.
- [ ] Le total reste correct après filtrage (`--filter`) : il porte sur chaque ticket/type affiché, pas sur
  l'ensemble non filtré.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Affichage détaillé des listes en `cat`/`show` (Phase 32).
- Méthode de comptage dédiée côté repository (optimisation future si le volume de tickets le justifie).

## Risques
Aucun risque notable ; attention à ne pas casser les tests existants qui vérifient le format actuel de la
colonne `fields` de `tea type ls`.

## Questions / blocage
Aucun.
