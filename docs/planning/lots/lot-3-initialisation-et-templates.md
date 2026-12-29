# Lot 3 — Initialisation et templates

**Statut :** backlog
**Tickets :** phase-11, phase-12 · **ADR :** ADR-0004

## Demande initiale

`exemples/README.md`, Point 3 : plusieurs modes d'usage, assistant d'initialisation quand le CLI est utilisé « à
blanc » (sans config), templates d'organisation et templates de types de ticket.

## Questions et réponses

| Question | Réponse |
|---|---|
| Le 4ᵉ scénario (entreprise, multi-org, CLI désactivé côté moteur) est-il un template `todo init` ? | Non, cf. ADR-0004 : c'est un mode de déploiement du moteur, pas un workflow CLI. |
| Les templates de types de ticket sont-ils téléchargeables ? | Non dans cette itération, catalogue en dur, cf. ADR-0004. |

## Analyse

Ce lot s'appuie entièrement sur les Lots 1 et 2 (configuration en couches, entités Organization/Project/User,
TicketType existant). Il transforme l'actuel message d'avertissement simple (Phase 3) en véritable assistant
interactif, et ajoute les templates de types de ticket à l'initialisation d'un projet.

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 11 | Assistant `todo init` interactif (templates d'organisation, choix BDD) | Phases 3, 4, 5, 6, 8, 9, 10 | difficile |
| 12 | Templates de types de ticket (`default`/`light`/`jira`) | Phase 11 | simple |

## Hors périmètre

- Déploiement serveur du mode entreprise (multi-org, API répliquée, CLI désactivé côté moteur).
- Téléchargement/édition de templates distants.

## Critères de livraison

- [ ] `todo init` sans configuration propose les 3 templates d'organisation et crée la configuration + les entités
  correspondantes.
- [ ] Une commande sans configuration propose d'initialiser (`Would you want to initialize a new project? [Y/n]`).
- [ ] Le choix d'un template de types de ticket à l'initialisation crée les types correspondants.
