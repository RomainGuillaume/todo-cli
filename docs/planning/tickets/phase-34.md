# Phase 34 — Renommage complet `children` → `relation`

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** refacto
**Niveau :** simple · **Rapport :** `../reports/phase-34.md`

**Objectif :** le vocabulaire « children » disparaît du domaine, de la persistance et de la CLI au profit de
« relation », pour s'aligner sur la terminologie déjà utilisée par la table `ticket_relation`/`relation_name`
(ADR-0003). Aucun changement de comportement, de schéma SQL, ni de format de persistance : uniquement des
renommages de types, méthodes, champs et textes CLI. Le renommage doit être fait en une seule fois (pas scindé
entre domaine et CLI) pour que `npm run build` reste vert à l'issue de ce ticket.
**Dépend de :** aucune.

## Contexte à lire
- `src/core/entities/ticket/relation/ticket-child.type.ts` : type `TicketChild` (`{relationName, ticket}`).
- `src/core/entities/ticket/create/create-ticket.entity.ts` : type `CreateTicketChild`
  (`{relationName, childTicketId}`) et champ `CreateTicket.children`.
- `src/core/entities/ticket/update/update-ticket.entity.ts` : champ `UpdateTicket.children`.
- `src/core/ports/repositories/ticket.repository.port.ts` : `addChild`, `removeChild`, `listChildren`.
- `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts` (+ `.test.ts`) : implémentation de ces
  trois méthodes, sur la table `ticket_relation` (colonnes `parent_ticket_id`, `child_ticket_id`, `relation_name`
  — ne pas toucher).
- `src/core/entities/ticket/ticket.input-schema.ts` (+ `.test.ts`) : `ticketChildInputSchema`, champ `children`
  des schémas d'input `create`/`update`.
- `src/application/use-cases/ticket/create-ticket.use-case.ts` (+ `.test.ts`) et
  `update-ticket.use-case.ts` (+ `.test.ts`) : consommateurs de `children`/`addChild`.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : colonne `children` de `TICKET_COLUMNS`,
  `toDisplayRow()`, `promptTicketChildren()`, `filterUnlinkedChildren()`, tous les appels à
  `ticketRepository.listChildren`/`CreateTicketChild`/`patch.children`.
- `src/interfaces/cli/utils/ticket-markdown.ts` (+ `.test.ts`) : `ParsedTicketMarkdown.children`.

## Contraintes
- Renommages demandés, strictement équivalents en comportement :
  - `TicketChild` → `TicketRelation` (fichier `ticket-child.type.ts` → `ticket-relation.type.ts`), champs internes
    inchangés (`relationName`, `ticket`).
  - `CreateTicketChild` → `CreateTicketRelation`, champs internes inchangés (`relationName`, `childTicketId`).
  - `CreateTicket.children` → `CreateTicket.relations` ; `UpdateTicket.children` → `UpdateTicket.relations`.
  - `TicketRepositoryPort.addChild` → `addRelation`, `.removeChild` → `.removeRelation`,
    `.listChildren` → `.listRelations` (mêmes signatures, seul le nom change), répercuté dans l'implémentation
    SQLite.
  - `ticketChildInputSchema` → `ticketRelationInputSchema` ; clé `children` → `relations` dans
    `createTicketInputSchema`/`updateTicketInputSchema`.
  - Côté CLI (`ticket.command.ts`) : colonne `TICKET_COLUMNS` `"children"` → `"relations"`, fonctions
    `promptTicketChildren`/`filterUnlinkedChildren` → `promptTicketRelations`/`filterUnlinkedRelations`, tout
    usage de `patch.children`/`CreateTicketChild`/`listChildren` mis à jour en conséquence. Le libellé donné à
    `formatListTotals` passe de `"children"` à `"relations"`.
  - `ticket-markdown.ts` : `ParsedTicketMarkdown.children` → `.relations`.
- **Hors périmètre de ce renommage** (à ne pas toucher) : le nom de la table SQL `ticket_relation` et de ses
  colonnes (`parent_ticket_id`, `child_ticket_id`, `relation_name`) sont déjà corrects (ADR-0003) ; le paramètre
  `childTicketId` (qui désigne le ticket ciblé par la relation, pas la notion globale de « children ») n'a pas
  besoin d'être renommé. Aucune migration SQL dans ce ticket. `src/interfaces/cli/utils/output-formatter.ts`
  n'est pas concerné : `formatListTotals` est un utilitaire générique, `"children"` n'y apparaît que comme exemple
  dans un commentaire/test, sans lien avec ce renommage (le texte du commentaire peut être laissé tel quel ou
  mis à jour par cohérence, au choix, sans que ce soit un critère d'acceptation).
- Ne change ni le format Markdown produit/consommé (`renderTicketMarkdown`/`parseTicketMarkdown`), ni l'affichage
  actuel en `ls`/`cat` (même structure de rendu, seul le nom de la colonne et des identifiants change) : le
  nouveau format d'affichage (fields toujours visibles, paires sans parenthèses) est la Phase 35.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Renommer `TicketChild` → `TicketRelation` (type + fichier) | `ticket-child.type.ts` → `ticket-relation.type.ts` | Compilation |
| 2 | Renommer `CreateTicketChild` → `CreateTicketRelation`, `children` → `relations` sur `CreateTicket`/`UpdateTicket` | `create-ticket.entity.ts`, `update-ticket.entity.ts` | Compilation |
| 3 | Renommer `addChild`/`removeChild`/`listChildren` → `addRelation`/`removeRelation`/`listRelations` sur le port et son implémentation SQLite | `ticket.repository.port.ts`, `ticket.repository.ts` (+ `.test.ts`) | Tests verts |
| 4 | Renommer `ticketChildInputSchema` → `ticketRelationInputSchema`, clé `children` → `relations` | `ticket.input-schema.ts` (+ `.test.ts`) | Tests verts |
| 5 | Répercuter les renommages dans les use-cases ticket (create/update) | `create-ticket.use-case.ts` (+ `.test.ts`), `update-ticket.use-case.ts` (+ `.test.ts`) | Tests verts |
| 6 | Répercuter les renommages dans la commande CLI `ticket` (colonne, prompts, patch) | `ticket.command.ts` | Compilation, exécution manuelle |
| 7 | Renommer `ParsedTicketMarkdown.children` → `.relations` | `ticket-markdown.ts` (+ `.test.ts`) | Tests verts |

## Critères d'acceptation
- [ ] Plus aucune occurrence de `Child`/`children` (hors `childTicketId`, `parent_ticket_id`/`child_ticket_id`
  SQL) dans `src/core/`, `src/application/`, `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts`,
  `src/interfaces/cli/commands/ticket/ticket.command.ts` et `src/interfaces/cli/utils/ticket-markdown.ts`.
- [ ] Aucune migration SQL ajoutée ; la table `ticket_relation` et ses colonnes restent inchangées.
- [ ] `tea ticket ls` affiche toujours une colonne (désormais nommée `relations`) avec le même contenu qu'avant
  le renommage (le format change en Phase 35, pas ici).
- [ ] `tea ticket cat`/`export`/`apply` en Markdown fonctionnent toujours à l'identique (aller-retour préservé).
- [ ] Tous les tests existants passent après renommage (mêmes assertions, juste les noms importés qui changent).

## Vérification
    npm test
    npm run build
    node dist/index.js ticket ls

## Hors périmètre
- Nouveau format d'affichage des fields/relations en `ls` (paires sans parenthèses, fields toujours visibles) :
  Phase 35.
- Toute migration ou renommage de colonnes/tables SQL.
- `output-formatter.ts` (utilitaire générique, non spécifique au domaine ticket).

## Risques
Renommage mécanique mais transverse à plusieurs couches (domaine, persistance, CLI) : faire une passe complète
(`grep -rn "Child" src/core src/application src/infrastructure/databases/sqlite/repositories/ticket.repository.ts
src/interfaces/cli/commands/ticket/ticket.command.ts src/interfaces/cli/utils/ticket-markdown.ts`) avant de
considérer le ticket terminé, pour ne rien laisser derrière (notamment dans les fichiers `.test.ts` associés).

## Questions / blocage
Aucun.
