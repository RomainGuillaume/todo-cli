# Phase 27 — `ticket-type update` + gestion des champs avec rétro-application

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-27.md`

**Objectif :** `tea type update <slug>` permet de modifier un type de ticket existant (via le mécanisme d'input
de la Phase 23), et de nouvelles commandes permettent d'ajouter/supprimer un champ d'un type déjà créé, en
répercutant le changement sur tous les tickets existants de ce type.
**Dépend de :** Phase 23.

## Contexte à lire
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `add`/`ls`/`cat`/`rm` existants, à compléter
  (pas de commande `update` aujourd'hui).
- `src/infrastructure/databases/sqlite/repositories/ticket-type.repository.ts`,
  `ticket-field.repository.ts` : `update`/`delete` déjà implémentés au niveau repository, non exposés en CLI.
- `src/core/entities/ticket-type/update/update-ticket-type.entity.ts`,
  `src/core/entities/ticket-field/update/update-ticket-field.entity.ts` : formes déjà typées côté domaine.
- `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts`, `update()` : point d'entrée pour
  réécrire le `fields` JSON de chaque ticket concerné lors de la rétro-application.
- `src/core/entities/ticket-field/ticket-field-type.enum.ts` : types de champ (`STRING`, `NUMBER`, `BOOLEAN`,
  `DATE`, `CODE`) — pertinent pour le raccourci "date du jour".

## Contraintes
- `tea type update <slug> [input]` suit le mécanisme de la Phase 23 (interactif par défaut).
- Nouvelle(s) commande(s) de gestion des champs (ex. `tea type field add <slug>` / `tea type field rm <slug>
  <field>`), scoping par organisation/projet identique à l'existant (`--organization`/`--project`).
- À l'ajout d'un champ, demander : nom, caractère obligatoire, type, valeur par défaut. Pour un champ de type
  `DATE`, le prompt de valeur par défaut propose un choix "date du jour" en plus d'une date fixe ; ce choix est
  résolu **au moment de l'ajout du champ** (pas de valeur dynamique recalculée plus tard) — la valeur stockée
  dans chaque ticket existant est la date du jour à cet instant précis.
- **Après** la création du champ, tous les tickets existants dont `ticketTypeId` correspond doivent voir leur
  `fields` JSON complété avec la nouvelle clé et sa valeur par défaut (ou `null`/absente si pas de valeur par
  défaut fournie et champ non obligatoire ; si le champ est obligatoire, une valeur par défaut doit être exigée
  pour pouvoir rétro-appliquer sans laisser les tickets existants invalides).
- À la suppression d'un champ, la clé correspondante doit être retirée du `fields` JSON de tous les tickets
  existants de ce type.
- Ces opérations (création/suppression de champ + rétro-application) doivent être transactionnelles (même
  pattern que `createTicketTypeCommand` qui utilise déjà `db.getClient().transaction(...)`).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Use case "ajouter un champ à un type existant" (création + rétro-application aux tickets) | `src/application/use-cases/ticket-type/add-field-to-ticket-type.use-case.ts` (+ `.test.ts`) | Tests verts |
| 2 | Use case "retirer un champ d'un type existant" (suppression + nettoyage des tickets) | `src/application/use-cases/ticket-type/remove-field-from-ticket-type.use-case.ts` (+ `.test.ts`) | Tests verts |
| 3 | Commande `tea type update <slug> [input]` | `ticket-type.command.ts` | Exécution manuelle |
| 4 | Commandes `tea type field add`/`tea type field rm` | `ticket-type.command.ts` | Exécution manuelle |

## Critères d'acceptation
- [ ] `tea type update <slug>` modifie le nom/la couleur d'un type existant, en interactif comme en JSON/fichier.
- [ ] Ajouter un champ obligatoire à un type avec des tickets existants échoue tant qu'aucune valeur par défaut
  n'est fournie ; avec une valeur par défaut, tous les tickets existants de ce type portent la nouvelle clé.
- [ ] Un champ `DATE` ajouté avec "date du jour" comme défaut stocke la date du jour dans chaque ticket existant.
- [ ] Supprimer un champ retire la clé correspondante de `fields` pour tous les tickets existants de ce type.

## Vérification
    npm test
    npm run build

## Hors périmètre
- `tea type export`/`apply` : couverts par la Phase 30, pour ne pas mélanger la gestion des champs (déjà dense)
  avec l'ajout d'export/apply.
- Validation de type stricte des valeurs déjà stockées dans les tickets avant cette phase (seule la
  rétro-application des changements de schéma est couverte).

## Risques
La rétro-application en masse sur un grand nombre de tickets peut être coûteuse : vérifier qu'elle reste dans
une seule transaction et ajouter un test avec plusieurs tickets pour couvrir le cas réaliste.

## Questions / blocage
Aucun.
