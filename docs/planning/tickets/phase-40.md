# Phase 40 — Préférence de format de sortie par défaut branchée sur les listings

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-40.md`

**Objectif :** `defaultOutputFormat` (posé en Phase 38) est consulté par toutes les commandes de listing
(`ls`/`list`/`all`) quand ni `--format`, ni `--json`, ni `--md` n'est fourni ; un format explicite sur la ligne de
commande garde toujours la priorité (ADR-0006 point 7, inchangé).
**Dépend de :** Phase 38.

## Contexte à lire
- `src/interfaces/cli/utils/output-formatter.ts` : `resolveOutputFormat(options)` — retourne aujourd'hui
  `format: undefined` quand rien n'est fourni, et `formatRows` retombe alors sur `"table"` par défaut (son propre
  `switch`/`default`).
- Les six commandes `ls`/`list`/`all` à brancher, chacune avec son propre `renderRows`/`renderOrganizations`/
  `renderUsers` local (pas de fonction partagée aujourd'hui) :
  - `src/interfaces/cli/commands/ticket/ticket.command.ts` (`listTicketCommand`)
  - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (`listTicketTypeCommand`)
  - `src/interfaces/cli/commands/status/status.command.ts` (`listStatusCommand`)
  - `src/interfaces/cli/commands/organization/organization.command.ts` (`listOrganizationCommand`)
  - `src/interfaces/cli/commands/project/project.command.ts` (`listProjectCommand`)
  - `src/interfaces/cli/commands/user/user.command.ts` (`listUserCommand`)
- Uniquement les commandes `ls`, pas `cat`/`show`/`export` (cf. ADR-0002 addendum : « consulté uniquement par les
  commandes de listing »).

## Contraintes
- Centraliser le changement dans `resolveOutputFormat` plutôt que dupliquer la logique dans chaque commande :
  ajouter un paramètre optionnel (ex. `defaultFormat?: OutputFormat`) utilisé **seulement** quand ni `--format`,
  ni `--json`, ni `--md` n'ont été fournis — un explicite sur la ligne de commande reste toujours prioritaire,
  inchangé.
- Chaque action `ls` charge la config (`new ConfigService().load().defaultOutputFormat`) et la passe à
  `resolveOutputFormat(options, defaultFormat)`.
- Ne pas toucher aux commandes `cat`/`show`/`export` : elles gardent leur comportement actuel (défaut `"table"`
  pour `cat`, `"md"` pour `export`), non concernées par cette préférence.
- Le défaut final reste `"table"` quand ni un format explicite, ni la préférence ne sont définis (comportement
  actuel inchangé dans ce cas).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | `resolveOutputFormat` : ajouter le paramètre de format par défaut | `output-formatter.ts` (+ `.test.ts`) | Tests unitaires |
| 2 | Brancher la préférence sur les 6 commandes `ls` | `ticket.command.ts`, `ticket-type.command.ts`, `status.command.ts`, `organization.command.ts`, `project.command.ts`, `user.command.ts` | Tests manuels |

## Critères d'acceptation
- [ ] `tea config use --format json` puis `tea ls` (sans `--format`/`--json`/`--md`) affiche du JSON.
- [ ] `tea ls --format table` continue de primer sur la préférence `json`.
- [ ] Le même comportement s'applique à `type ls`, `status ls`, `org ls`, `project ls`, `user ls`.
- [ ] `tea cat`/`export` ne sont pas affectés par cette préférence.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js config use --format json
    node dist/index.js ls
    node dist/index.js ls --format table
    node dist/index.js config use --format none

## Hors périmètre
- `cat`/`show`/`export` : non concernés (cf. contraintes).
- Toute nouvelle option CLI : la préférence se configure uniquement via `tea config use --format`.

## Risques
Six points d'appel à modifier de façon identique : veiller à une modification mécanique et homogène pour éviter
une divergence entre commandes.

## Questions / blocage
Aucun.
