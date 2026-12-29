# Phase 14 — Commandes `todo type ls/cat/rm` avec formats et filtres

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-14.md`

**Objectif :** compléter la commande `todo type` (aujourd'hui limitée à un affichage brut et à `add`) avec
`ls`/`all`/`list`, `cat`/`show`/`detail`, `rm`/`delete`/`erase`, un `slug` par type, et les formats/filtres
communs (Phase 7). Couvre le reste du Point 7 du besoin.
**Dépend de :** Phases 7, 13.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : commande actuelle à étendre.
- `src/interfaces/cli/utils/output-formatter.ts`, `filter-parser.ts` (Phase 7).
- `exemples/README.md` Point 7 : exemples exacts de `ls`, `cat`, `rm` avec formats et filtres à reproduire.

## Contraintes
- Ajouter un champ `slug` à `TicketType` (dérivé du nom, unique dans son périmètre organisation/projet) : nouvelle
  migration additive, comme en Phase 13.
- `rm` refuse la suppression si des tickets utilisent ce type (message d'erreur conforme à l'exemple du Point 7 :
  « Your project has linked tickets using the "Epic" issue type. »), sauf `--force`/`-f`. Si la table `ticket`
  n'existe pas encore (Lot 4 pas totalement livré), traiter cette vérification comme un no-op documenté.
- `ls`/`cat` acceptent `--format json|markdown|md` et `--output <file>`, `ls` accepte `--filter`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Migration additive `slug` sur `ticket_type` + génération/unicité | `migrations/<timestamp>_add_slug_to_ticket_type.ts`, entité, adaptateur | Tests |
| 2 | Commande `todo type ls` (table/json/md, filtre) | `ticket-type.command.ts` | Vérification manuelle |
| 3 | Commande `todo type cat <slug>` (table/json/md) | idem | Vérification manuelle |
| 4 | Commande `todo type rm <slug>` (garde-fou tickets liés, `--force`) | idem | Vérification manuelle |

## Critères d'acceptation
- [ ] `todo type ls` affiche couleur, slug, nom, date, nombre de champs, comme dans l'exemple du Point 7.
- [ ] `todo type ls --format json` et `--format markdown` produisent des sorties valides.
- [ ] `todo type cat epic --format json` affiche le détail d'un type par son slug.
- [ ] `todo type rm epic` échoue avec le message attendu si des tickets sont liés.

## Vérification
    npm test
    npm run build
    node dist/index.js type ls
    node dist/index.js type ls --format json
    node dist/index.js type cat <slug>
    node dist/index.js type rm <slug>

## Hors périmètre
- Rattachement organization/project (déjà traité en Phase 13).

## Risques
Aucun risque majeur ; attention à la rétrocompatibilité de l'affichage brut actuel de `todo type` (peut être
remplacé par `todo type ls` sans perte de fonctionnalité).

## Questions / blocage
Aucun.
