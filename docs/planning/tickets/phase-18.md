# Phase 18 — Commandes CLI Ticket : création et lecture

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-18.md`

**Objectif :** exposer `todo add` (création interactive), `todo ls` (liste, filtrable par type) et `todo cat`
(détail façon `TestExemple.md`) au-dessus du repository Ticket, avec formats et filtres communs (Phase 7).
**Dépend de :** Phases 7, 17.

## Contexte à lire
- `exemples/TestExemple.md` : exemples exacts de `todo ls`, `todo ls epic,us`, `todo cat E00010`, et rendu détaillé
  d'un ticket (tableau type/id/status/title/desc, section « Content », sous-liste des enfants).
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : style de prompt interactif à reproduire pour
  la création (choix du type, puis saisie des champs custom selon les champs du type).
- `src/interfaces/cli/utils/output-formatter.ts`, `filter-parser.ts` (Phase 7).

## Contraintes
- `todo ls` sans argument liste tous les tickets du projet courant ; `todo ls epic,us` filtre par slug(s) de type,
  conformément à `exemples/TestExemple.md`.
- `todo cat <id>` affiche le détail (type, id, status, title, desc, champs custom, enfants), avec `--format json`
  et `--format markdown` reproduisant la structure de `exemples/TestExemple.md` (tableau + section Content +
  liste des enfants).
- `todo add` demande : type (parmi ceux du projet), titre, contenu, champs custom requis par le type, statut
  initial (parmi les statuts du projet).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case `CreateTicketUseCase` (valide type/statut du bon périmètre) | `src/application/use-cases/ticket/create-ticket.use-case.ts` + port | Tests unitaires |
| 2 | Commande `todo add` (prompts type/titre/contenu/champs/statut) | `src/interfaces/cli/commands/ticket/ticket.command.ts` | Vérification manuelle |
| 3 | Commande `todo ls [types]` (table/json/md, filtre, filtrage par type) | idem | Vérification manuelle |
| 4 | Commande `todo cat <id>` (rendu détaillé table/json/md) | idem | Vérification manuelle |
| 5 | Enregistrer les commandes dans le programme principal | `src/interfaces/cli/index.ts` | `todo --help` liste `add`/`ls`/`cat` |

## Critères d'acceptation
- [ ] `todo add` crée un ticket avec ses champs custom et son statut initial.
- [ ] `todo ls epic,us` ne retourne que les tickets des types `epic` et `us`.
- [ ] `todo cat <id> --format markdown` produit un rendu structurellement comparable à l'exemple de
  `exemples/TestExemple.md` (tableau + Content + enfants), sans viser une reproduction caractère pour caractère.

## Vérification
    npm test
    npm run build
    node dist/index.js add
    node dist/index.js ls
    node dist/index.js ls epic,us
    node dist/index.js cat <id>

## Hors périmètre
- Mise à jour d'un ticket existant (Phase 19).
- Export agrégé multi-tickets en un seul fichier Markdown (cf. Lot 4, hors périmètre).

## Risques
Le rendu Markdown détaillé est la partie la plus visible pour l'utilisateur : valider son rendu dans un vrai
terminal/éditeur Markdown avant de considérer le ticket terminé.

## Questions / blocage
Aucun.
