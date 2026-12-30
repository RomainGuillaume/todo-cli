# Phase 51 — Retour enrichi des commandes d'ajout/modification

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-51.md`

**Objectif :** après un `add`/`update` réussi, quel que soit le modèle (ticket, ticket-type, status,
organization, project, user), le CLI affiche le détail complet de l'élément (comme `cat`), le nombre de champs
réellement changés, et une bannière `add done.`/`update done.` — au lieu du simple message `✔ - "X" saved/updated`
actuel.
**Dépend de :** Phase 35 (format d'affichage de référence des fields/relations), Phase 43 et 44 (colonnes d'audit
affichées dans le détail, si déjà disponibles à ce stade).

## Contexte à lire
- Dans chaque fichier de commande, les actions `add`/`update` actuelles et leur message final
  (`console.log(chalk.cyan('✔ - ... saved/updated'))`), ainsi que la fonction de projection « détail » déjà
  existante et réutilisable (`toDetailRow`/`toDisplayRow`/équivalent `cat`) :
  - `src/interfaces/cli/commands/ticket/ticket.command.ts` (`createTicketCommand`, `updateTicketCommand`,
    `showTicketCommand` pour la forme de la ligne de détail).
  - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (`createTicketTypeCommand`,
    `updateTicketTypeCommand`, `toDetailRow`).
  - `src/interfaces/cli/commands/status/status.command.ts`, `organization/organization.command.ts`,
    `project/project.command.ts`, `user/user.command.ts` : mêmes paires `add`/`update` + vue détail `cat`.
- Réponse du lead (Q/R du lot) : le chiffre affiché est le nombre de champs **réellement modifiés** par rapport à
  l'existant (`update`), ou le nombre de champs renseignés (`add`).

## Contraintes
- Comportement commun à extraire dans un petit helper partagé (ex. `printMutationResult(action, detailContent,
  changedCount)` dans `output-formatter.ts` ou un nouveau fichier utilitaire), réutilisé par les 6 modèles ×
  2 actions (`add`/`update`), pour éviter 12 implémentations divergentes.
- Après `add` : afficher le détail complet (même rendu que la commande `cat`/`show` de ce modèle), puis
  `change=<N>` où `N` est le nombre de champs effectivement renseignés dans le payload de création, puis la
  bannière `add done.`.
- Après `update` : afficher le détail complet, puis `change=<N>` où `N` est le nombre de champs du patch
  réellement différents de la valeur précédente (un champ envoyé mais identique à l'existant ne compte pas),
  puis la bannière `update done.`.
- Ce changement s'applique aux modes interactif, JSON et fichier de `add`/`update` (toutes les façons d'arriver au
  succès affichent le même retour enrichi).
- Ne modifie pas le code de sortie ni le comportement en cas d'erreur (toujours `process.exitCode = 1` +
  message rouge, inchangé).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Helper partagé de retour enrichi (détail + compte + bannière) | `output-formatter.ts` ou nouveau fichier (+ `.test.ts`) | Tests unitaires |
| 2 | Brancher sur `add`/`update` de `ticket` | `ticket.command.ts` | Test manuel |
| 3 | Brancher sur `add`/`update` de `ticket-type` | `ticket-type.command.ts` | Test manuel |
| 4 | Brancher sur `add`/`update` de `status`, `organization`, `project`, `user` | 4 fichiers `*.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea add`/`tea update` (et équivalents pour les 5 autres modèles) affichent le détail complet de l'élément
  après succès, comme le ferait `cat`.
- [ ] Le nombre de champs changés affiché correspond exactement à la définition du lot (renseignés pour `add`,
  réellement différents pour `update`).
- [ ] La bannière `add done.`/`update done.` est affichée dans tous les modes (interactif, JSON, fichier).
- [ ] Les erreurs (validation, non trouvé, etc.) ne sont pas affectées par ce ticket.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js add
    node dist/index.js update <id> '{"title": "..."}'
    node dist/index.js type add
    node dist/index.js org add '{"name": "..."}'

## Hors périmètre
- Tout changement du format d'erreur.
- Modèles non listés par le lot (aucun autre que les 6 mentionnés).

## Risques
Ticket volontairement large (6 modèles × 2 actions) : privilégier fortement le helper partagé pour limiter le
nombre de lignes modifiées par fichier ; si la taille réelle du diff dépasse largement la norme habituelle d'un
ticket, le documenter dans le rapport plutôt que de sacrifier la cohérence entre modèles.

## Questions / blocage
Aucun.
