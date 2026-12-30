# Rapport — Phase 30 : `ticket-type export`/`apply`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea type export <slug> [--json|--md] [--output <file>]` et `tea type apply <file>` sont
   disponibles. `export --json` liste la définition complète des champs du type (nom, label, type, obligatoire,
   valeur par défaut), pas seulement leur décompte. `apply` modifie nom/couleur et, si le fichier JSON porte une
   liste `fields`, diffuse les ajouts/retraits de champs via les use cases de la Phase 27 (rétro-application aux
   tickets existants), jamais par écriture directe.
2. **Fichiers clés.**
   - `src/core/entities/ticket-type/ticket-type.input-schema.ts` : `ticketTypeFieldExportSchema` (forme d'un champ
     exporté : `name`, `label`, `type`, `required`, `defaultValue`) et `applyTicketTypeInputSchema` (étend
     `updateTicketTypeInputSchema` avec un `fields` optionnel) — un schéma dédié à `apply`, distinct du schéma de
     mise à jour utilisé par `tea type update`, qui reste inchangé et toujours sans gestion de champs (Phase 23/27).
   - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `toInputRow()` (projection scalaire
     `slug`/`name`/`color`/`organizationSlug`/`projectSlug`, sans les champs — même principe que Phases 28/29) ;
     `toFieldExportRow()` (projection d'un `TicketField` vers la forme exportable) ; `exportTicketTypeCommand`
     (JSON = `{...toInputRow, fields: [...]}` ; Markdown = uniquement la table scalaire, via `formatRows`) ;
     `applyTicketTypeCommand` (lit JSON directement ou `markdownTableToObject(raw, updateTicketTypeInputSchema)`
     pour le Markdown, valide le résultat contre `applyTicketTypeInputSchema` dans les deux cas, résout le type visé
     via `resolveSingleTicketType`, puis exécute dans une transaction : mise à jour nom/couleur, puis — seulement si
     `fields` est présent — diff par `name` contre les champs actuels du type et appel d'`AddFieldToTicketTypeUseCase`/
     `RemoveFieldFromTicketTypeUseCase` pour chaque écart).
3. **Décisions.**
   - **Le contrat Markdown générique (ADR-0006 point 4) ne porte pas les champs.** Une table à une ligne ne peut
     pas représenter une liste ; `export --md` reste donc strictement la table scalaire déjà utilisée pour
     `status`/`organization`/`project`/`user` (Phases 28/29), et `markdownTableToObject` est appelé avec
     `updateTicketTypeInputSchema` (sans `fields`) pour que toute colonne `fields` dans un fichier Markdown soit
     rejetée comme colonne inconnue — vérifié manuellement (point 6). La gestion des champs par `apply` n'est donc
     possible qu'en JSON, conformément au critère d'acceptation qui ne mentionne explicitement le JSON que pour le
     détail des champs.
   - **Diff des champs par `name`, sans mise à jour des champs inchangés.** Comme anticipé par le risque de la
     fiche : un champ présent des deux côtés (même `name`) n'est jamais modifié (pas de renommage implicite, pas
     de use case "update field" en Phase 27) ; seuls les champs absents du fichier sont retirés et ceux absents de
     la base sont ajoutés, chacun via les use cases dédiés pour garantir la rétro-application aux tickets
     existants (et le rejet propre d'un champ obligatoire sans valeur par défaut).
   - **Toute l'opération (nom/couleur + diff de champs) est transactionnelle.** Même pattern que
     `addTicketTypeFieldCommand`/`removeTicketTypeFieldCommand` (Phase 27) : un échec du diff de champs (ex. champ
     obligatoire sans défaut) annule aussi le changement de nom/couleur, pour ne jamais laisser `apply` dans un
     état partiellement appliqué — vérifié manuellement (point 6, le nombre de champs reste inchangé après un
     `apply` qui échoue sur l'ajout).
   - **`applyTicketTypeInputSchema` distinct de `updateTicketTypeInputSchema`.** Le schéma de Phase 23
     documentait explicitement la gestion des champs comme hors de son périmètre ; plutôt que de le modifier (ce
     qui aurait changé le contrat de `tea type update`), un schéma dérivé (`.extend()`) est utilisé uniquement par
     `apply`, qui est le seul endroit où le JSON peut porter des champs.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 36 fichiers, 309 tests, 308 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. `ticket-type.input-schema.test.ts` existant reste vert malgré l'ajout des deux nouveaux schémas.
   Pas de nouveau test unitaire dédié (le diff/apply est couvert par une vérification manuelle bout en bout
   détaillée, dans la continuité des Phases 26/27/28/29 — les use cases de diff sous-jacents,
   `AddFieldToTicketTypeUseCase`/`RemoveFieldFromTicketTypeUseCase`, sont déjà testés unitairement depuis la
   Phase 27).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 308/309 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (organisation `acme` + type `bug` avec un champ `severity` créés par
     pseudo-terminal, un ticket `T1` de ce type) :
     - `tea type export bug --json` → `{"slug":"bug","name":"bug","color":"red","organizationSlug":"acme",
       "fields":[{"name":"severity","label":"severity","type":1,"required":true,"defaultValue":"low"}]}`.
     - Édition du fichier : renommage du type + remplacement de `fields` par un seul champ `priority` (retrait
       implicite de `severity`) ; `tea type apply bug.json` → `tea type cat bug-renamed` confirme le nouveau nom et
       `"1 fields"` ; `tea cat 1 --json` confirme `severity` disparu et `priority: "medium"` retro-appliqué au
       ticket existant en une seule commande.
     - `tea type export bug-renamed --md` → table scalaire à 5 colonnes, **sans** `fields` ; édition du `name`,
       `tea type apply` → `tea type cat` confirme le renommage, le champ `priority` reste intact (non touché par
       l'apply Markdown).
     - `apply` d'un JSON ajoutant un champ obligatoire sans valeur par défaut → erreur claire
       (« A default value is required... »), le nombre de champs du type reste inchangé (transaction annulée).
     - `apply` sur un slug inexistant → erreur claire, rien modifié.
     - Fichier Markdown avec une colonne `fields` ajoutée → rejeté (« unknown column(s): fields »).
     - Deux types de même slug `bug-final` (un scope organisation, un scope projet) : `tea type apply`/`tea type
       export` sans `--organization`/`--project` échouent avec le même message que `resolveSingleTicketType` ;
       avec `--organization acme` → résolution et mise à jour correctes.
7. **Limites.** Comme documenté au point 3, la gestion des champs par `apply` n'est possible qu'en JSON (le
   contrat Markdown générique n'a pas de place pour une liste) ; un champ existant qui change de définition
   (type, obligatoire, label) sans changer de `name` n'est pas mis à jour par `apply` (seuls l'ajout et le retrait
   sont gérés, cf. risque de la fiche).
8. **Risques et découvertes.** Le risque anticipé (logique de diff à garder simple, comparaison par `name`) a été
   suivi tel quel. Découverte méthodologique sans rapport avec le code livré : `tea type add` reste volontairement
   interactif pur (seul `tea type update` a été branché sur le mécanisme d'input en Phase 27, par choix explicite
   de cette fiche-là) — une tentative de lui passer du JSON inline pendant la vérification manuelle de cette phase
   s'est bloquée en attente de prompts, confirmant qu'il faut utiliser le pilotage pseudo-terminal pour `type add`
   tant qu'il n'est pas dans le périmètre d'une phase dédiée (aucune phase du Lot 6 ne le demande).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
