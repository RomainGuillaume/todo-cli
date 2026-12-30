# Phase 48 — Gestion des fields et relations d'un ticket déjà créé

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-48.md`

**Objectif :** des sous-commandes dédiées permettent d'ajouter/modifier/supprimer un field ou une relation sur un
ticket déjà créé, sans passer par un patch JSON/fichier complet (`tea update`) — en miroir de `tea type field
add/rm` pour les types.
**Dépend de :** Phase 34 (vocabulaire `relation`), Phase 47 (`broken` doit exister pour que « renseigner un champ
manquant répare le ticket » ait un sens observable).

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : commandes `ticket` actuelles, **toutes enregistrées à
  plat** au niveau racine du programme (`add`, `ls`, `cat`, `update`, `export`, `apply` — pas de groupe `ticket`
  existant, contrairement à `type`/`status`/`org`/`project`/`user`).
- `src/core/ports/repositories/ticket.repository.port.ts` : `addRelation`/`removeRelation`/`listRelations` déjà
  disponibles, directement réutilisables pour la partie relations de ce ticket (pas de nouvelle logique de
  domaine, juste de la plomberie CLI).
- `src/core/entities/ticket-field/ticket-field.entity.ts` : pour valider qu'un nom de champ existe sur le type du
  ticket ciblé.
- `src/interfaces/cli/index.ts` : point d'enregistrement des commandes top-level.
- ADR-0008 (`docs/planning/adr/ADR-0008-...md`, point 3) : recalcul de `broken` déjà en place depuis la Phase 47,
  à réutiliser ici (pas à réimplémenter) après chaque modification de field.

## Contraintes
- Pas de groupe `tea ticket` existant : créer deux nouveaux groupes de commandes **top-level**, cohérents avec le
  reste du CLI (`tea field add|rm <ticketId> ...`, `tea relation add|rm <ticketId> ...`), enregistrés dans
  `src/interfaces/cli/index.ts` au même niveau que les commandes `ticket` actuelles.
- `tea field add <ticketId> <fieldName> <value>` : valide que `fieldName` est déclaré sur le type du ticket
  (erreur sinon), convertit `<value>` selon le type du champ (comme le fait déjà `updateTicketCommand` pour
  NUMBER/BOOLEAN), persiste via `update-ticket.use-case.ts`/`TicketRepository.update`, puis déclenche le recalcul
  de `broken` déjà posé en Phase 47 (aucune nouvelle logique de calcul à écrire ici).
- `tea field rm <ticketId> <fieldName>` : retire la clé de `ticket.fields` (peut rendre le ticket `broken` si le
  champ est requis — comportement attendu et cohérent avec l'ADR-0008, un retrait manuel n'est pas protégé de la
  même façon qu'un retrait de déclaration de type).
- `tea relation add <ticketId> <relationName> <relatedTicketId>` : appelle directement
  `ticketRepository.addRelation` (déjà existant), valide que les deux tickets existent.
- `tea relation rm <ticketId> <relationName> <relatedTicketId>` : appelle `ticketRepository.removeRelation`.
- Ces commandes sont des **compléments** à `tea update` (patch global), pas des remplacements : `tea update`
  continue de fonctionner à l'identique.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Groupe de commandes `tea field add/rm` | `src/interfaces/cli/commands/ticket-field-value/` (nouveau) ou extension de `ticket.command.ts` | Test manuel |
| 2 | Groupe de commandes `tea relation add/rm` | idem | Test manuel |
| 3 | Enregistrement dans le programme CLI | `index.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea field add <id> <fieldName> <value>` modifie un seul champ d'un ticket existant, convertit la valeur
  selon le type déclaré, recalcule `broken`.
- [ ] `tea field rm <id> <fieldName>` retire la valeur d'un champ.
- [ ] `tea relation add/rm <id> <relationName> <relatedId>` ajoute/retire une relation, sans passer par `tea
  update`.
- [ ] Un nom de champ inconnu pour le type du ticket produit une erreur claire.
- [ ] `tea update` reste inchangé et continue de fonctionner.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js field add <id> <fieldName> <value>
    node dist/index.js field rm <id> <fieldName>
    node dist/index.js relation add <id> <relationName> <relatedId>
    node dist/index.js relation rm <id> <relationName> <relatedId>

## Hors périmètre
- Toute nouvelle logique de calcul de `broken` (reprend telle quelle celle de la Phase 47).
- Équivalent pour les types (`tea type field update`, déjà couvert Phase 46).

## Risques
Dépendance directe sur la Phase 47 : si `broken` n'existe pas encore au moment de ce ticket, `tea field add/rm`
doit tout de même fonctionner (simplement sans effet observable sur `broken`) — ne pas bloquer ce ticket sur
l'absence de la Phase 47, mais le signaler dans le rapport si l'ordre réel diffère du découpage.

## Questions / blocage
Aucun.
