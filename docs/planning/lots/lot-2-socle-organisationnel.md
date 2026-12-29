# Lot 2 — Socle organisationnel (Organization / Project / User)

**Statut :** backlog
**Tickets :** phase-4, phase-5, phase-6, phase-7, phase-8, phase-9, phase-10 · **ADR :** ADR-0003

## Demande initiale

`exemples/README.md`, Points 5, 6, 9, 10 et 10 (bis, « Users ») :

- Point 5 : arborescence organizations → projects → users.
- Point 6 : identité et habilitations, simplifiées en local mono-utilisateur (« Who are you ? »), à ne pas redemander
  à chaque commande.
- Point 9 : CRUD Project (lié à une organisation, liste d'utilisateurs autorisés).
- Point 10 : CRUD Organization (liste d'utilisateurs autorisés à être ajoutés aux projets).
- Point 10 (bis) : CRUD User, par organisation.

## Questions et réponses

| Question | Réponse |
|---|---|
| Faut-il des rôles/permissions fins par utilisateur ? | Non dans cette itération, cf. ADR-0003 : « autorisé » = accès simple au projet. |
| Les commandes org/project/user partagent-elles un format de sortie (json/markdown/filtre) ? | Oui, construit une fois en Phase 7 et réutilisé par les commandes CLI de ce lot et des lots suivants. |

## Analyse

Aucune des entités Organization/Project/User n'existe dans le code actuel (seuls TicketType/TicketField existent).
Le schéma est fixé par ADR-0003. Le besoin demande, pour chaque entité, un CRUD « à l'image de ce qui se fait pour
les types de ticket » (create interactif, list, détail, suppression, formats de sortie, filtres) : un utilitaire
CLI commun (Phase 7) évite de dupliquer cette logique sur Organization, Project et User, puis sur Status et Ticket
dans le Lot 4.

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 4 | Entité et persistance Organization | ADR-0003 | simple |
| 5 | Entité et persistance Project (+ `project_user`) | Phase 4 | simple |
| 6 | Entité et persistance User | Phase 4 | simple |
| 7 | Utilitaire CLI commun : formats de sortie et filtres | — | difficile |
| 8 | Commandes CLI Organization (add/ls/cat/rm) | Phases 4, 7 | simple |
| 9 | Commandes CLI Project (add/ls/cat/rm, gestion des utilisateurs autorisés) | Phases 5, 7, 8 | simple |
| 10 | Commandes CLI User (add/ls/cat/rm) et identité courante simplifiée | Phases 6, 7, 8 | simple |

## Hors périmètre

- Rôles et permissions fins (lecture/écriture/admin).
- Authentification déléguée à un fournisseur externe (évoquée au Point 6, mais seulement pour le mode distant
  multi-dev, hors périmètre de ce lot).

## Critères de livraison

- [ ] `todo org add/ls/cat/rm`, `todo project add/ls/cat/rm`, `todo user add/ls/cat/rm` fonctionnent en local SQLite.
- [ ] Un projet expose la liste de ses utilisateurs autorisés et permet d'en ajouter/retirer.
- [ ] L'utilisateur courant (mode local mono-dev) n'est demandé qu'une fois et réutilisé ensuite.
