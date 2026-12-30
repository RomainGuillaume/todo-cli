# Rapport — Phase 29 : `organization`/`project`/`user` — mécanisme d'input + export/apply

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea org add`, `tea project add`, `tea user add` acceptent désormais le mécanisme d'input
   (interactif/JSON/fichier, Phase 23). Chacun des trois modèles gagne `export`/`apply`, sur le même contrat
   générique que `status` (Phase 28) : table Markdown à une ligne alignée sur le schéma d'input. Aucune nouvelle
   commande `update` (ADR-0006 point 8).
2. **Fichiers clés.**
   - `src/core/entities/{organization,project,user}/*.input-schema.ts` : ajout d'un champ de ciblage dans chaque
     schéma de mise à jour (absent en Phase 23, qui n'avait pas encore conçu `apply`) — `slug` pour organization et
     project (+ `organizationSlug` pour project, qui joue aussi le rôle de désambiguïsation), `idOrName` pour user
     (même résolution que `resolveSingleUser`).
   - `src/interfaces/cli/commands/organization/organization.command.ts`,
     `project/project.command.ts`, `user/user.command.ts` : `createXCommand` branchées sur
     `resolveInputOrPrintError`, interactif inchangé en mode sans argument ; `exportXCommand`/`applyXCommand`
     ajoutées pour les trois, suivant exactement le squelette de Phase 28 (`toInputRow()` dédiée par modèle,
     colonnes = `Object.keys(updateXInputSchema.shape)`, `apply` lit JSON direct ou `markdownTableToObject`, valide,
     résout l'entité visée via les résolveurs existants (`resolveSingleProject`/`resolveSingleUser`, ou une
     recherche directe par `slug` pour organization qui est globalement unique), puis délègue au `*.repository.ts`
     `.update()` déjà existant pour les trois modèles (aucun ajout de repository nécessaire).
   - `resolveOrganizationForCreate()` (dupliquée dans `project.command.ts` et `user.command.ts`, même pattern que
     la duplication pré-existante de `resolveSingleUser`/`findUsersByIdOrName` dans ce code) : résout
     `organizationSlug` optionnel en mode JSON/fichier, avec le même repli « une seule organisation → l'utiliser »
     que le prompt interactif (commentaire du schéma de Phase 23), sinon erreur explicite si aucune/plusieurs
     organisations sans slug fourni.
3. **Décisions.**
   - **Champs de ciblage ajoutés aux schémas de mise à jour.** Les schémas de Phase 23 ne portaient que les champs
     mutables (`name`), sans moyen d'identifier l'entité visée par un `apply` — logique, Phase 23 ne concevait que
     la validation de payload, pas encore `apply`. Cette phase les complète (`slug`/`organizationSlug`/`idOrName`
     selon le modèle), en cohérence avec `ticket`/`ticket-type`/`status` qui portent déjà un identifiant
     (`id`/`slug`) dans leur schéma de mise à jour.
   - **`idOrName` exporté comme l'id de l'utilisateur, pas son nom.** Le nom n'est pas garanti unique (d'où
     l'erreur d'ambiguïté de `resolveSingleUser`) ; exporter l'id (stable, résolu sans ambiguïté par
     `findUsersByIdOrName`) rend le round-trip `export`→`apply` fiable même si deux utilisateurs partagent un nom.
   - **`organizationSlug` sur `apply project` sert à la fois de nouvelle valeur et de désambiguïsation.** Comme pour
     `status` en Phase 28 : le champ du fichier peut changer le rattachement affiché à l'export (si l'entité en
     avait un besoin de rescope — ici non utilisé car `UpdateProject`/`UpdateUser` ne portent que `name`), tandis
     que l'option `--organization` de la commande `apply`/`export` sert à retrouver quel projet existant est visé
     quand son `slug` seul est ambigu (même rôle que sur `cat`/`rm`) ; en pratique le `organizationSlug` du fichier
     est aussi utilisé en repli pour la désambiguïsation si `--organization` n'est pas fourni.
   - **Pas de rescope possible via `apply` pour `organization`/`project`/`user`.** `UpdateOrganization`,
     `UpdateProject` et `UpdateUser` ne portent que `{name}` au niveau persistance (pas d'`organizationId`) : seul
     le nom est modifiable par `apply`, conformément à ce que les commandes existantes permettaient déjà (aucune
     commande `update` de rattachement n'existait avant cette phase, et ADR-0006 point 8 n'en demande pas).
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 36 fichiers, 309 tests, 308 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. Les tests `organization.input-schema.test.ts`/`project.input-schema.test.ts`/
   `user.input-schema.test.ts` existants (Phase 23) restent verts malgré l'ajout d'un champ optionnel aux schémas
   de mise à jour. Pas de nouveau test unitaire dédié : le mécanisme générique est déjà couvert, cette phase est
   vérifiée bout en bout manuellement (même approche que Phases 26/27/28, « volume de code répétitif sur trois
   modèles similaires », cf. risque de la fiche, mitigé en factorisant la logique dans `resolveInput`/
   `markdownTableToObject` plutôt qu'en la dupliquant).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 308/309 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle :
     - `tea org add '{"name":"Acme"}'` et `'{"name":"Globex"}'` → créés sans prompt ; `'{"name":""}'` → erreur
       Zod détaillée, rien créé.
     - `tea project add project.json` (fichier `{"organizationSlug":"acme","name":"Website"}`) → créé ;
       `tea project add '{"name":"NoOrg"}'` avec 2 organisations existantes et sans `organizationSlug` → erreur
       claire, aucun projet parasite créé.
     - `tea user add user.md` (table `organizationSlug|name`) → utilisateur créé sans prompt.
     - `tea org export acme --json` → `{"slug":"acme","name":"Acme"}` ; édition du `name`, `tea org apply` →
       `tea org cat` confirme le nouveau nom (slug recalculé en `acme-corp`, comportement hérité de l'adaptateur,
       cohérent avec les Phases 27/28) ; `tea org apply` sur un slug inexistant → erreur claire.
     - `tea project export website --md` → table `slug|organizationSlug|name` ; édition du `name`, `tea project
       apply` → `tea project cat` confirme ; fichier Markdown aux colonnes incomplètes → erreur détaillée
       (« missing column(s): organizationSlug ») ; deux projets de même slug `shared` dans deux organisations
       différentes → `tea project apply`/`tea project export` sans `--organization` échouent avec le même message
       que `resolveSingleProject` (« ambigu... Use --organization »), avec `--organization acme-corp` → résolution
       et mise à jour correctes.
     - `tea user export Alice --json` → `{"idOrName":"1","name":"Alice"}` ; édition du `name`, `tea user apply` →
       `tea user ls` confirme le nouveau nom.
7. **Limites.** Comme pour la Phase 28, aucune commande `update` dédiée n'est ajoutée pour ces trois modèles ;
   `apply` reste la seule voie de mise à jour fichier/JSON. Le rescope (changer l'organisation d'un projet ou d'un
   utilisateur) n'est pas possible via `apply`, car non supporté par les entités de mise à jour existantes
   (hors périmètre de cette phase, qui ne porte que sur le mécanisme d'input/export/apply).
8. **Risques et découvertes.** Le risque anticipé (volume de code répétitif sur trois modèles similaires) s'est
   matérialisé comme attendu mais est resté maîtrisé : chaque commande `export`/`apply` réutilise `resolveInput`/
   `markdownTableToObject`/`formatRows` (mécanisme partagé, Phase 23/24) et ne duplique que le petit nombre de
   lignes propres à chaque modèle (projection en ligne, résolution de l'entité visée), suivant le style de
   duplication ciblée déjà présent dans ce code (ex. `resolveSingleUser` dupliqué entre `project.command.ts` et
   `user.command.ts` avant même cette phase).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
