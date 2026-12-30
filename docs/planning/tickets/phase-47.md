# Phase 47 — Champs obligatoires a posteriori et indicateur `broken` (ADR-0008)

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-47.md`

**Objectif :** implémenter l'ADR-0008 : retirer le blocage actuel sur l'ajout d'un champ `required` sans valeur
par défaut à un type existant ; introduire un indicateur `broken: boolean` persisté sur `Ticket`, recalculé à
chaque création/mise à jour d'un ticket et à chaque évolution des champs de son type, affiché et filtrable dans
`ticket ls`/`cat`.
**Dépend de :** aucune formellement listée par le lot.

## Contexte à lire
- `docs/planning/adr/ADR-0008-champs-obligatoires-a-posteriori-tickets-casses.md` : décision complète à
  implémenter.
- `src/application/use-cases/ticket-type/add-field-to-ticket-type.use-case.ts` : lève aujourd'hui
  `MissingDefaultValueException` si `field.required && !hasDefaultValue` — ce blocage disparaît.
- `src/application/use-cases/ticket-type/remove-field-from-ticket-type.use-case.ts` : retrait d'un champ, jamais
  bloquant aujourd'hui, doit rester ainsi et peut désormais réparer un ticket cassé (recalcul après retrait).
- `src/application/use-cases/ticket/create-ticket.use-case.ts`, `update-ticket.use-case.ts` : points où calculer
  `broken` avant de persister.
- `src/core/entities/ticket/ticket.entity.ts`, `create/create-ticket.entity.ts`, `update/update-ticket.entity.ts` :
  à étendre avec `broken`.
- `src/infrastructure/databases/sqlite/migrations/20270104_create_ticket.ts` (+ équivalent PostgreSQL) : migration
  pour la colonne `broken`.
- `src/infrastructure/databases/sqlite/adapters/ticket/ticket.adapter.ts` : (dé)sérialisation de `broken`.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `TICKET_COLUMNS`, `toDisplayRow`, ligne `cat` à
  étendre avec `broken`.
- `src/interfaces/cli/utils/apply-filters.ts`, `filter-parser.ts` : mécanisme `--filter` déjà générique
  (`tea ls --filter "broken=true"` doit fonctionner sans modification de ces deux fichiers, à vérifier plutôt
  qu'à recoder).

## Contraintes
- Retirer purement et simplement le `throw new MissingDefaultValueException(...)` d'`AddFieldToTicketTypeUseCase`
  (plus aucun blocage, quelle que soit la combinaison `required`/défaut).
- `Ticket` gagne `broken: boolean` (persisté, colonne nullable interdite — toujours `true`/`false`, défaut
  `false`). Migration dans les deux moteurs (SQLite et PostgreSQL).
- `broken` est **indépendant** de `statusId` : jamais dérivé du statut, jamais contraint par lui.
- Calcul de `broken` : un ticket est cassé si, parmi les champs `required` déclarés par son type, au moins un est
  absent de `ticket.fields` (clé manquante — une valeur explicitement vide/`0`/`false` ne compte pas comme
  « manquante »).
- Recalcul à chaque fois que les champs effectifs d'un ticket peuvent changer :
  1. `AddFieldToTicketTypeUseCase` : après avoir retro-appliqué (ou non, faute de défaut) le nouveau champ à
     chaque ticket existant du type, recalculer et persister `broken` pour ce ticket.
  2. `RemoveFieldFromTicketTypeUseCase` : après avoir retiré la clé de `ticket.fields`, recalculer `broken` (un
     retrait ne peut jamais rendre un ticket cassé, mais peut en réparer un si le champ retiré était la cause).
  3. `CreateTicketUseCase`/`UpdateTicketUseCase` : calculent `broken` à partir des champs `required` déclarés par
     le type du ticket et des `fields` finaux du payload, et le transmettent au repository (`CreateTicket`/
     `UpdateTicket` gagnent un champ `broken` interne, posé par le use-case — **pas** recalculé dans le
     repository lui-même, qui reste un simple adaptateur de persistance ; cela implique que ces deux use-cases
     dépendent désormais aussi de `TicketFieldRepositoryPort` pour lire les champs déclarés du type).
- Aucune commande dédiée de « réparation » : renseigner les champs manquants (via `update`/`apply`, ou la Phase
  48 une fois livrée) suffit, le recalcul automatique fait le reste.
- Affichage : `ticket ls`/`cat` gagnent une colonne `broken` (valeur `true`/`false`), filtrable via le mécanisme
  `--filter` déjà générique, sans option dédiée.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Migrations SQLite + PostgreSQL : colonne `broken` sur `ticket` | migrations des deux moteurs | Migration appliquée |
| 2 | Retirer le blocage `MissingDefaultValueException` dans `AddFieldToTicketTypeUseCase` | use-case (+ test) | Tests unitaires |
| 3 | Fonction de calcul de `broken` (champs requis déclarés vs `ticket.fields`) | nouveau fichier utilitaire ou méthode partagée (+ test) | Tests unitaires |
| 4 | Recalcul dans `AddFieldToTicketTypeUseCase`/`RemoveFieldFromTicketTypeUseCase` | ces deux use-cases (+ tests) | Tests unitaires |
| 5 | Calcul dans `CreateTicketUseCase`/`UpdateTicketUseCase` (dépendance `TicketFieldRepositoryPort` ajoutée) | ces deux use-cases (+ tests), + call-sites qui les instancient | Tests unitaires |
| 6 | Affichage `ls`/`cat` | `ticket.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] Ajouter un champ `required` sans valeur par défaut à un type existant ne bloque plus l'opération.
- [ ] Les tickets de ce type dépourvus de valeur pour ce champ sont marqués `broken: true` après l'ajout.
- [ ] Renseigner la valeur manquante (via `update`) repasse `broken` à `false` automatiquement.
- [ ] Retirer un champ requis d'un type ne rend jamais un ticket cassé, et peut réparer un ticket déjà cassé à
  cause de ce champ.
- [ ] `tea ls --filter "broken=true"` filtre correctement.
- [ ] `broken` est indépendant du statut (un ticket `done` peut être `broken: true`).
- [ ] Tous les tests existants passent, migrations incluses pour les deux moteurs.

## Vérification
    npm test
    npm run build
    node dist/index.js type field add <slug>
    node dist/index.js ls --filter "broken=true"
    node dist/index.js update <id> '{"fields": {...}}'
    node dist/index.js ls --filter "broken=true"

## Hors périmètre
- Commande dédiée de réparation : jamais ajoutée (ADR-0008).
- Modélisation de « cassé » comme un statut de workflow : écarté (ADR-0008).
- Sous-commandes dédiées de gestion des fields d'un ticket (Phase 48) : ce ticket ne fait que poser le mécanisme
  de recalcul, pas l'UI dédiée.

## Risques
Le calcul de `broken` dans `CreateTicketUseCase`/`UpdateTicketUseCase` leur ajoute une dépendance
(`TicketFieldRepositoryPort`) qu'ils n'avaient pas : vérifier tous les call-sites qui les instancient
(`ticket.command.ts`) pour leur fournir ce nouveau paramètre.

## Questions / blocage
Aucun.
