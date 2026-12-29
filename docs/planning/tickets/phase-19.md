# Phase 19 — Mise à jour de Ticket

**Statut :** à faire
**Lot :** [4](../lots/lot-4-types-statuts-tickets.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-19.md`

**Objectif :** permettre la mise à jour d'un ticket existant (titre, contenu, champs custom, statut), sans
machine à états sur les transitions de statut, conformément au Point 8 et au Point 12 du besoin.
**Dépend de :** Phase 18.

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts` (Phase 18) : commande à étendre.
- `src/core/entities/ticket-type/update/update-ticket-type.entity.ts` : style des entités `Update*` existantes.
- `exemples/README.md` Point 12 : « Pour le moment, un ticket peut changer de status n'importe comment. »

## Contraintes
- `todo update <id>` permet de modifier titre, contenu, champs custom et statut, chacun optionnel (seuls les
  champs fournis sont modifiés).
- Aucune contrainte de transition entre statuts : n'importe quel statut du même périmètre (organisation/projet)
  peut être choisi.
- Le statut choisi doit appartenir au même périmètre que le ticket (même validation que la création, Phase 17/18).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case `UpdateTicketUseCase` | `src/application/use-cases/ticket/update-ticket.use-case.ts` + port | Tests unitaires |
| 2 | Commande `todo update <id>` (prompts optionnels) | `src/interfaces/cli/commands/ticket/ticket.command.ts` | Vérification manuelle |

## Critères d'acceptation
- [ ] `todo update <id>` modifie uniquement les champs fournis.
- [ ] Changer le statut d'un ticket vers n'importe quel autre statut du même périmètre fonctionne sans contrainte
  de transition.
- [ ] Changer le statut vers un statut d'un autre périmètre échoue avec un message clair.

## Vérification
    npm test
    npm run build
    node dist/index.js update <id>

## Hors périmètre
- Contraintes de transition entre statuts (explicitement hors périmètre du besoin pour cette itération).

## Risques
Aucun risque particulier.

## Questions / blocage
Aucun.
