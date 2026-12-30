# Phase 32 — Détail complet des champs de type liste dans cat/show

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-32.md`

**Objectif :** dans les commandes de détail (`cat`/`show`/`detail`), tout champ de type liste est affiché au
format liste avec ses détails, à l'inverse du total utilisé en `ls` (Phase 31). Concrètement : `tea ticket cat`
montre chaque child (relation, id, titre), et `tea type cat` montre chaque field déclaré (nom, type, obligatoire,
valeur par défaut) au lieu du seul total.
**Dépend de :** aucune.

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts`, `showTicketCommand` : en `table`/`json`, la ligne
  construit aujourd'hui `children: children.map(c => \`${c.relationName}:${c.ticket.id}\`).join(", ")`, une
  chaîne plate ; `renderTicketMarkdown` groupe déjà les children par relation sous forme de liste à puces
  (satisfait déjà l'esprit de ce ticket pour le format Markdown, à garder tel quel).
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts`, `showTicketTypeCommand`/`toDetailRow()` :
  réutilise `toDisplayRow()`, qui affiche le total des fields (`"${n} fields"`) même en détail — aucun endroit
  n'affiche aujourd'hui la liste des fields déclarés par un type (nom, type, obligatoire, défaut).
- `src/core/entities/ticket-field/ticket-field.entity.ts`, `ticket-field-type.enum.ts` : forme d'un field
  déclaré, à projeter en une ligne lisible par field.

## Contraintes
- Un utilitaire partagé `formatList(items: string[]): string` (dans `output-formatter.ts`) rend une liste à
  puces (`- item`, une par ligne), réutilisé par `ticket cat` (children) et `type cat` (fields) ; `(none)` si la
  liste est vide.
- `tea ticket cat` (table/json) : la colonne `children` devient la liste `- <relation>: #<id> <titre>` (une
  entrée par child), au lieu de la chaîne jointe par virgules actuelle.
- `tea type cat` (table/json/markdown) : la colonne `fields` devient la liste des fields déclarés, un par ligne,
  avec au minimum nom, type, obligatoire/optionnel, valeur par défaut.
- Le format Markdown de `tea ticket cat` (`renderTicketMarkdown`) n'est pas modifié par ce ticket (il satisfait
  déjà l'objectif) ; seuls les formats `table`/`json` sont concernés pour `ticket`. `tea type cat` n'a pas de
  rendu Markdown dédié aujourd'hui : il passe par `formatRows`, donc les trois formats sont concernés pour
  `ticket-type`.
- `tea type ls`/`tea ticket ls` (Phase 31) ne sont pas affectés par ce ticket : ils continuent d'afficher un
  total, pas le détail.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Utilitaire `formatList(items: string[]): string` | `output-formatter.ts` (+ `.test.ts`) | Tests verts |
| 2 | `tea ticket cat` : colonne `children` en liste détaillée (table/json) | `ticket.command.ts` | Tests verts |
| 3 | `tea type cat` : colonne `fields` en liste détaillée des fields déclarés | `ticket-type.command.ts` | Tests verts |

## Critères d'acceptation
- [ ] `tea ticket cat <id> --format json` liste chaque child individuellement (relation, id, titre), pas une
  chaîne jointe par virgules.
- [ ] `tea type cat <slug>` liste chaque field déclaré avec son nom, son type, son caractère obligatoire et sa
  valeur par défaut.
- [ ] `tea ticket cat <id> --md` continue de produire le même rendu qu'avant ce ticket (non régressé).
- [ ] `tea ticket ls`/`tea type ls` continuent d'afficher un total (Phase 31), pas le détail.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Totaux en `ls`/`list`/`all` (Phase 31).
- Alignement parfait des colonnes `table` en présence de cellules multi-lignes (limitation déjà existante avec
  `content`/`fields`, non traitée par ce ticket).

## Risques
Une cellule multi-lignes dans le format `table` peut casser l'alignement visuel des colonnes suivantes : risque
déjà présent avec les colonnes `content`/`fields` existantes, pas une régression introduite par ce ticket.

## Questions / blocage
Aucun.
