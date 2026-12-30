# Phase 46 — `tea type field update <slug> <field> [input]`

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-46.md`

**Objectif :** une commande dédiée modifie un champ déjà déclaré sur un type (label, required, type, valeur par
défaut), avec répercussion sur les tickets existants — en miroir de `tea type field add`/`rm` (Phase 27), qui
n'ont pas d'équivalent « update » aujourd'hui.
**Dépend de :** aucune formellement listée par le lot ; s'appuie sur le code déjà existant de la Phase 27.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `addTicketTypeFieldCommand`,
  `removeTicketTypeFieldCommand`, `promptNewField()` (pattern de prompt à réutiliser/adapter pour pré-remplir les
  valeurs actuelles, comme le fait déjà `updateTicketTypeCommand` pour nom/couleur : « leave empty to keep X »),
  `ticketTypeFieldCommand` (groupe `field` existant, à étendre avec `update`).
- `src/application/use-cases/ticket-type/add-field-to-ticket-type.use-case.ts`,
  `remove-field-from-ticket-type.use-case.ts` : pattern d'un use-case qui retro-applique un changement de
  déclaration de champ à tous les tickets existants du type.
- `src/core/entities/ticket-field/ticket-field.entity.ts`, `create/create-ticket-field.entity.ts`,
  `update/update-ticket-field.entity.ts` : type `UpdateTicketField` déjà existant (vérifier sa forme actuelle,
  probablement déjà adapté à un patch partiel).
- `src/core/errors/validation/missing-default-value.exception.ts` : garde-fou actuel (rendre un champ obligatoire
  sans défaut est aujourd'hui bloqué) — **ce ticket ne touche pas à ce garde-fou** (cf. Contraintes).

## Contraintes
- Commande `tea type field update <slug> <field> [input]`, `--organization <slug>`/`--project <slug>` pour
  désambiguïser le type (même pattern que `field add`/`rm`), `[input]` via le mécanisme générique
  (`resolveInputOrPrintError`, ADR-0006) contre un nouveau schéma d'input (label/required/type/defaultValue, tous
  optionnels, au moins un requis) ; mode interactif pré-rempli avec les valeurs actuelles du champ (comme
  `updateTicketTypeCommand`).
- `<field>` identifie le champ par son `name` ou son `label` (même résolution que `removeTicketTypeFieldCommand`).
- Répercussion sur les tickets existants du type : un nouveau use-case (ex. `UpdateFieldOfTicketTypeUseCase`), sur
  le même principe qu'`AddFieldToTicketTypeUseCase`/`RemoveFieldFromTicketTypeUseCase` — parcourt les tickets du
  type, ajuste `ticket.fields` en conséquence des changements effectifs :
  - renommer un champ (`name` immuable aujourd'hui, seul `label` est modifiable sans casser la clé stockée — ne
    pas introduire de renommage de la clé `name` dans ce ticket, seul `label`/`required`/`type`/valeur par défaut
    sont modifiables, cohérent avec le schéma d'input ci-dessus) ;
  - changer `type` (ex. TEXT → NUMBER) : pas de conversion automatique de la valeur déjà stockée dans
    `ticket.fields` (hors périmètre, cf. ci-dessous) ;
  - rendre un champ `required` sans défaut : **garder le garde-fou actuel**
    (`MissingDefaultValueException`) pour ce ticket — l'indicateur `broken` (ADR-0008) n'existe pas encore tant
    que la Phase 47 n'est pas faite ; ne pas anticiper son implémentation ici.
- Même disponibilité `--organization`/`--project` que les autres sous-commandes `field`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Schéma d'input pour la mise à jour d'un champ | `ticket-field.input-schema.ts` (nouveau ou étendu) | Tests unitaires |
| 2 | `UpdateFieldOfTicketTypeUseCase` (répercussion sur les tickets existants) | `application/use-cases/ticket-type/` (nouveau, + `.test.ts`) | Tests unitaires |
| 3 | Commande `tea type field update` | `ticket-type.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea type field update <slug> <field> '{"label": "..."}'` modifie le label d'un champ déclaré.
- [ ] `tea type field update <slug> <field> '{"required": true}'` sans défaut échoue avec le même message que
  `tea type field add` aujourd'hui (garde-fou inchangé).
- [ ] Changer la valeur par défaut d'un champ n'affecte pas les tickets qui ont déjà une valeur pour ce champ
  (seule la déclaration change, pas les données déjà saisies).
- [ ] Mode interactif propose les valeurs actuelles du champ comme défauts (« leave empty to keep X »).
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js type field update <slug> <field> '{"label": "New label"}'

## Hors périmètre
- Renommage de la clé `name` d'un champ (seul `label` est modifiable).
- Conversion automatique des valeurs déjà stockées lors d'un changement de `type`.
- Indicateur `broken`/levée du garde-fou sur les champs obligatoires sans défaut : Phase 47 (ne pas anticiper).
- Gestion des fields d'un **ticket** précis (pas d'un type) : Phase 48.

## Risques
Coordination avec la Phase 47 (qui lèvera le garde-fou `MissingDefaultValueException`) : si la Phase 47 est faite
avant ce ticket, `tea type field update` devra être réaligné sur le nouveau comportement (`broken` au lieu du
blocage) — signaler ce point dans le rapport si l'ordre réel diffère du découpage.

## Questions / blocage
Aucun.
