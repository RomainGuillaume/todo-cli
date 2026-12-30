# Rapport — Phase 27 : `ticket-type update` + gestion des champs avec rétro-application

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea type update <slug> [input]` modifie le nom/la couleur d'un type existant (mécanisme d'input
   Phase 23). `tea type field add <slug>` et `tea type field rm <slug> <field>` ajoutent/suppriment un champ d'un
   type déjà créé, en répercutant le changement (transactionnellement) sur tous les tickets existants de ce type.
2. **Fichiers clés.**
   - `src/core/errors/validation/missing-default-value.exception.ts` (nouveau) : levée quand un champ obligatoire
     est ajouté sans valeur par défaut.
   - `src/application/use-cases/ticket-type/add-field-to-ticket-type.use-case.ts` (+ `.test.ts`) : crée le champ
     (après avoir vérifié qu'un champ obligatoire a bien une valeur par défaut), puis complète le `fields` JSON de
     chaque ticket du type avec la nouvelle clé (valeur par défaut, ou absente si optionnel sans défaut).
   - `src/application/use-cases/ticket-type/remove-field-from-ticket-type.use-case.ts` (+ `.test.ts`) : supprime
     le champ, puis retire la clé correspondante du `fields` JSON de chaque ticket du type qui la possède.
   - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `updateTicketTypeCommand` (mécanisme
     d'input, patch limité à `name`/`color`, scope inchangé) ; `promptNewField()` (nom, obligatoire, type, valeur
     par défaut — avec le raccourci "date du jour" pour les champs `DATE`, résolu immédiatement en valeur fixe) ;
     `addTicketTypeFieldCommand`/`removeTicketTypeFieldCommand` (groupées sous `tea type field`), chacune exécutée
     dans une transaction (`db.getClient().transaction(...)`, même pattern que `createTicketTypeCommand`) pour que
     la création/suppression du champ et la rétro-application restent atomiques.
3. **Décisions.**
   - **`tea type field add`/`tea type field rm` restent purement interactifs.** Contrairement à `type update`, ces
     deux commandes ne sont pas listées dans la portée du mécanisme d'input par la fiche (seul `type update` en
     dépend explicitement) ; elles suivent le même style de prompts que la boucle d'ajout de champs déjà existante
     dans `tea type add` (Lot 2), sans branchement JSON/fichier, pour rester dans le périmètre exact demandé.
   - **Pas de nouveau port d'interface pour les deux use cases.** Contrairement à la convention majoritaire du
     projet (`I*UseCase` dans `core/ports/use-cases`), `AddFieldToTicketTypeUseCase`/
     `RemoveFieldFromTicketTypeUseCase` n'ont pas de port dédié : ce sont des orchestrations transversales
     (champ + tickets), pas des use cases mockés/injectés ailleurs dans le code — un port supplémentaire aurait
     été de la sur-ingénierie pour ce ticket.
   - **Valeur par défaut "absente" plutôt que `null` pour un champ optionnel sans défaut.** La fiche autorise les
     deux (« null/absente ») ; absente a été choisie pour ne pas polluer `fields` de valeurs `null` superflues sur
     des tickets qui n'ont jamais eu ce champ renseigné.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 36 fichiers, 309 tests, 308 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. Nouveaux tests : `add-field-to-ticket-type.use-case.test.ts` (rejet sans défaut sur champ obligatoire,
   rétro-application avec défaut, absence de clé sans défaut sur champ optionnel) et
   `remove-field-from-ticket-type.use-case.test.ts` (suppression + nettoyage sélectif par type et par présence de
   la clé).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 308/309 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (organisation/projet/type/statut créés par pseudo-terminal, deux tickets créés
     via `tea add` JSON, cf. Phases 25/26) :
     - `tea type update bug '{"name":"Bug","color":"orange"}'` → `tea type cat bug --json` confirme le nouveau
       nom et la nouvelle couleur.
     - `tea type field add bug` (champ `severity`, obligatoire, `STRING`, défaut `medium`) → les deux tickets
       existants (#1, #2) portent désormais `"fields": {"severity": "medium"}`, `tea type cat bug` affiche
       `"1 fields"`.
     - `tea type field add bug` à nouveau (champ `priority`, obligatoire, **sans** valeur par défaut) → erreur
       claire (« A default value is required... »), le type conserve exactement 1 champ (rien créé).
     - `tea type field rm bug severity` → `tea type cat bug` repasse à `"0 fields"`, et `tea cat 1 --json` montre
       `"fields": {}` (clé bien retirée du ticket existant).
7. **Limites.** Aucune au-delà de celles déjà notées par la fiche (pas de validation stricte des valeurs déjà
   stockées avant cette phase, seule la rétro-application des changements de schéma est couverte).
8. **Risques et découvertes.** Le risque documenté (coût d'une rétro-application en masse hors transaction) est
   couvert : la création/suppression du champ et la mise à jour de tous les tickets concernés s'exécutent dans la
   même transaction Knex, vérifié par les tests unitaires (plusieurs tickets du même type mis à jour en une seule
   invocation du use case) et par la vérification manuelle (deux tickets retro-appliqués en une seule commande).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
