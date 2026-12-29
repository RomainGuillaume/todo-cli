# Lot 4 — Types de ticket, statuts et tickets

**Statut :** backlog
**Tickets :** phase-13, phase-14, phase-15, phase-16, phase-17, phase-18, phase-19 · **ADR :** ADR-0003

## Demande initiale

`exemples/README.md`, Points 7, 8 et 12 :

- Point 7 : types de ticket rattachés à une organisation ou à un projet, CRUD complet avec formats (json/markdown)
  et filtres.
- Point 8 : CRUD Ticket, rattaché à un projet, avec des fields imposés par le type et des fields custom.
- Point 12 : CRUD Status, avec icône/slug/name, rattaché à une organisation ou à un projet ; un ticket change de
  statut librement pour l'instant.

## Questions et réponses

| Question | Réponse |
|---|---|
| Un ticket peut-il changer de statut n'importe comment ? | Oui, explicitement précisé au Point 12 : pas de machine à états pour cette itération. |
| Comment modéliser les enfants d'un ticket (`children` dans `TestExemple.md`) ? | Table `ticket_relation` (parent/enfant/nom de relation), cf. ADR-0003. |

## Analyse

`TicketType` existe déjà (création + liste brute). Ce lot : (1) le rattache à Organization/Project (Phase 13), (2)
complète ses commandes CLI avec le format/filtre commun construit en Phase 7 (Phase 14), (3) crée `Status` sur le
même modèle (Phases 15-16), (4) crée `Ticket` et ses commandes (Phases 17-19). L'ordre suit les dépendances de
données : type et statut doivent exister avant qu'un ticket ne puisse les référencer.

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 13 | Rattacher TicketType à Organization/Project | Phases 4, 5 | simple |
| 14 | Commandes `todo type ls/cat/rm` + formats + filtres | Phases 7, 13 | difficile |
| 15 | Entité et persistance Status | Phase 13 | simple |
| 16 | Commandes CLI Status (add/ls/cat/rm) | Phases 7, 15 | simple |
| 17 | Entité et persistance Ticket (+ `ticket_relation`) | Phases 13, 15 | difficile |
| 18 | Commandes CLI Ticket : création et lecture (`add`/`ls`/`cat`) | Phases 7, 17 | difficile |
| 19 | Commande de mise à jour de Ticket (`update`, changement de statut) | Phase 18 | simple |

## Hors périmètre

- Machine à états sur les statuts (contraintes de transition).
- Génération de fichier Markdown agrégé façon `TestExemple.md` (seul le rendu `todo cat` en sortie `--format=md` est
  couvert, pas un export multi-tickets en un seul document).

## Critères de livraison

- [ ] `todo type add/ls/cat/rm` fonctionne avec formats et filtres, sur un type lié à une organisation ou un projet.
- [ ] `todo status add/ls/cat/rm` fonctionne sur le même modèle.
- [ ] `todo add/ls/cat/update` fonctionne sur les tickets, avec champs custom, type, statut, et relations enfants.
