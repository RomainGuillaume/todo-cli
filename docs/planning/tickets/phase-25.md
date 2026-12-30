# Phase 25 — `ticket add`/`update` : mécanisme d'input + children

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-25.md`

**Objectif :** `tea ticket add` et `tea ticket update <id>` acceptent un argument final (interactif par défaut,
JSON, ou fichier JSON/Markdown) via le mécanisme de la Phase 23, et permettent d'attribuer des children (de
n'importe quel type de ticket) à la création comme à la mise à jour.
**Dépend de :** Phase 23.

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : flux interactif actuel de `add`/`update`, à conserver
  comme mode "interactif" et à compléter des deux autres modes.
- `src/interfaces/cli/utils/resolve-input.ts` (Phase 23) : utilitaire à consommer.
- `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts` : `addChild`/`removeChild` déjà
  implémentés, à appeler depuis les use cases de création/mise à jour.
- `src/application/use-cases/ticket/create-ticket.use-case.ts`, `update-ticket.use-case.ts`,
  `src/core/entities/ticket/create/create-ticket.entity.ts`, `update/update-ticket.entity.ts` : à étendre avec
  une liste de children à attribuer.
- Réponse utilisateur : les children peuvent être de n'importe quel type de ticket, aucune contrainte à ajouter
  (ex. une US peut avoir un Epic, une US ou un Bug en enfant).

## Contraintes
- `CreateTicket`/`UpdateTicket` gagnent un champ optionnel, ex. `children: {relationName: string;
  childTicketId: Id}[]`, appliqué via `addChild` après la création/mise à jour dans la même transaction que la
  création quand c'est pertinent.
- En mode interactif, proposer d'enchaîner l'ajout de plusieurs children, chacun avec son propre nom de relation
  (texte libre) et l'identifiant du ticket enfant ; une relation vide termine la boucle (même pattern que la
  boucle d'ajout de champs dans `tea type add`).
- En mode JSON/fichier, le schéma d'input (Phase 23) doit permettre de lister les children de la même façon.
- Ne pas casser le comportement actuel sans argument/JSON (rétro-compatibilité du mode interactif).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Étendre `CreateTicket`/`UpdateTicket` avec `children` + appliquer via `addChild` dans les use cases | `create-ticket.entity.ts`, `update-ticket.entity.ts`, `create-ticket.use-case.ts`, `update-ticket.use-case.ts` | Tests verts |
| 2 | Compléter le schéma d'input "ticket" (Phase 23) avec `children` | schéma d'input ticket (Phase 23) | Tests verts |
| 3 | Brancher `resolveInput` sur `createTicketCommand`/`updateTicketCommand`, garder le flux interactif existant comme mode par défaut, ajouter la boucle d'ajout de children en interactif | `ticket.command.ts` | Exécution manuelle |

## Critères d'acceptation
- [ ] `tea ticket add` (sans argument) propose, après les champs habituels, d'ajouter des children (relation +
  ticket), répétable, puis crée le ticket avec ses relations.
- [ ] `tea ticket add '{"...": "..."}'` avec un JSON valide crée le ticket sans prompt, children compris si
  fournis.
- [ ] `tea ticket update <id> fichier.json` applique les changements du fichier, y compris l'ajout de children,
  sans prompt.
- [ ] Un JSON invalide ou un champ manquant obligatoire renvoie une erreur détaillée et ne modifie rien.

## Vérification
    npm test
    npm run build

## Hors périmètre
- `tea ticket export`/`apply` (Phase 26).
- Toute validation du type des children (cf. Lot, décision explicite de ne rien protéger).

## Risques
Le mode JSON/fichier doit rester cohérent avec les règles métier déjà en place (scope organisation/projet du
type et du statut, `ScopeMismatchException`) : les mêmes validations doivent s'appliquer, pas seulement en mode
interactif.

## Questions / blocage
Aucun.
