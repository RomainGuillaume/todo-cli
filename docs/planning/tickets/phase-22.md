# Phase 22 — Templates de statuts à l'initialisation

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-22.md`

**Objectif :** l'assistant `tea init` propose, en plus du template de types de ticket, un choix **indépendant**
de template de statuts (`default`/`light`/`jira`) et crée les statuts correspondants pour l'organisation créée.
**Dépend de :** aucune.

## Contexte à lire
- `src/application/use-cases/init/ticket-type-template.enum.ts`, `ticket-type-templates.ts` : forme de référence
  à dupliquer pour les statuts.
- `src/interfaces/cli/commands/init/init.command.ts` : `promptTicketTypeTemplate()` et la boucle
  `CreateTicketTypeWithFieldsUseCase` dans `runInitWizard` — même emplacement pour brancher les statuts.
- `src/application/use-cases/status/create-status.use-case.ts`, `src/core/entities/status/status.entity.ts` :
  création d'un statut (icône, nom, scope organisation/projet).
- `src/infrastructure/adapters/config/schema.ts`, `type.ts` : `ticketTypeTemplate` déjà persisté en config,
  même mécanique attendue pour le nouveau champ.
- `docs/planning/adr/ADR-0004-modes-initialisation-et-templates.md` (section "Templates de statuts (Lot 6)") :
  catalogue exact à implémenter.

## Contraintes
- Catalogue figé dans le code (pas de téléchargement), même esprit que les templates de types de ticket.
- `default` : aucun statut créé. `light` : `backlog`, `wip`, `done`, `cancel`. `jira` : `backlog`, `todo`,
  `in-progress`, `in-review`, `done`, `cancelled` — choisir une icône emoji cohérente pour chacun.
- Le choix de template de statuts est indépendant de celui du template de types de ticket (deux questions
  séparées dans l'assistant, pas de couplage).
- Les statuts créés sont rattachés à l'organisation (comme les types de ticket créés par le template), pas à un
  projet en particulier.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | `StatusTemplateEnum` + catalogue `STATUS_TEMPLATES` | `src/application/use-cases/init/status-template.enum.ts`, `status-templates.ts` (+ `.test.ts`) | Tests verts |
| 2 | Ajouter `statusTemplate` à la config (schéma + type) | `schema.ts`, `type.ts` | Compilation |
| 3 | Ajouter la question "quel template de statuts ?" et appliquer le catalogue choisi dans `runInitWizard` | `init.command.ts` | Exécution manuelle de `tea init` |

## Critères d'acceptation
- [ ] `tea init` pose la question du template de statuts après (ou indépendamment de) celle des types de ticket.
- [ ] `default` ne crée aucun statut ; `light` en crée 4 ; `jira` en crée 6, visibles via `tea status ls`.
- [ ] Le template choisi est persisté en config (comme `ticketTypeTemplate`).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Modification des templates de types de ticket existants.
- Choix de statuts personnalisés pendant l'assistant (le catalogue reste figé).

## Risques
Aucun risque notable, extension directe d'un mécanisme existant.

## Questions / blocage
Aucun.
