# Phase 12 — Templates de types de ticket

**Statut :** à faire
**Lot :** [3](../lots/lot-3-initialisation-et-templates.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-12.md`

**Objectif :** proposer, lors de l'initialisation d'un projet, un catalogue de templates de types de ticket
(`default`, `light`, `jira`) qui crée automatiquement les types correspondants.
**Dépend de :** Phase 11.

## Contexte à lire
- `docs/planning/adr/ADR-0004-modes-initialisation-et-templates.md` : catalogue des templates à implémenter.
- `src/interfaces/cli/commands/init/init.command.ts` (Phase 11) : point d'intégration du choix de template.
- `src/application/use-cases/ticket-type/create-ticket-type-with-fields.use-case.ts` : use case réutilisé pour
  créer chaque type du template choisi.
- `src/core/entities/ticket-type/ticket-type-color.enum.ts` : couleurs disponibles pour les types pré-définis.

## Contraintes
- Catalogue en dur (pas de téléchargement distant) :
    - `default` : aucun type créé.
    - `light` : `epic`, `us`, `ticket`, `bug`.
    - `jira` : `epic`, `story`, `task`, `bug`, `subtask`.
- Les types créés par un template sont rattachés au projet initialisé (cf. Phase 13 pour le rattachement
  organization/project de `TicketType` — si la Phase 13 n'est pas encore livrée, rattacher au minimum le template
  choisi dans la configuration du projet, et documenter l'écart dans le rapport).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Catalogue de templates (`default`/`light`/`jira`) en données statiques | `src/application/use-cases/init/ticket-type-templates.ts` | Compilation |
| 2 | Prompt de choix de template dans `todo init` | `src/interfaces/cli/commands/init/init.command.ts` | Vérification manuelle |
| 3 | Création des types correspondants au template choisi | `src/application/use-cases/init/` | Tests unitaires sur le catalogue |

## Critères d'acceptation
- [ ] Choisir `light` lors de `todo init` crée 4 types (`epic`, `us`, `ticket`, `bug`), visibles via `todo type ls`.
- [ ] Choisir `default` ne crée aucun type.

## Vérification
    npm test
    npm run build
    (répertoire temporaire) node dist/index.js init
    node dist/index.js type ls

## Hors périmètre
- Templates personnalisés fournis par l'utilisateur ou téléchargés.

## Risques
Dépendance à l'ordre de livraison avec la Phase 13 (rattachement organization/project de `TicketType`) : si cette
phase n'est pas encore livrée, les types créés restent globaux (comportement actuel), à corriger automatiquement
une fois la Phase 13 en place (pas de nouveau ticket nécessaire si l'interface du use case ne change pas).

## Questions / blocage
Aucun.
