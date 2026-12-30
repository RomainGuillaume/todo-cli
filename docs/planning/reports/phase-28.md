# Rapport — Phase 28 : `status` — mécanisme d'input + export/apply

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea status add [input]` accepte désormais le mécanisme d'input (interactif/JSON/fichier, Phase 23).
   `tea status export <slug> [--json|--md] [--output <file>]` et `tea status apply <file>` sont disponibles, sur le
   contrat Markdown générique "table à une ligne" (ADR-0006 point 4), sans nouvelle commande `update` (hors
   périmètre, ADR-0006 point 8).
2. **Fichiers clés.**
   - `src/interfaces/cli/commands/status/status.command.ts` : `createStatusCommand` branché sur
     `resolveInputOrPrintError(input_, createStatusInputSchema, "create")` ; `resolveScopeFromSlugs()` (nouveau)
     résout `organizationSlug`/`projectSlug` en un `Scope`, avec des erreurs explicites (ni l'un ni l'autre, les
     deux à la fois, slug introuvable) — réutilisé par `add` et `apply`. `toInputRow()` (nouveau) projette un
     `Status` dans la forme exacte de `updateStatusInputSchema` (`slug`, `icon`, `name`, `organizationSlug`,
     `projectSlug`), distincte de `toDetailRow()` (colonnes d'affichage de `cat`, non ré-ingérables). `export`
     réutilise `formatRows`/`resolveSingleStatus` (même mécanisme que `cat`/`ls`, pas de nouveau rendu) ; `apply`
     lit le fichier (JSON direct, ou Markdown via `markdownTableToObject(raw, updateStatusInputSchema)`), valide
     contre `updateStatusInputSchema`, résout le statut visé par son `slug` via `resolveSingleStatus` (+
     `--organization`/`--project` en option de la commande, pour la désambiguïsation), puis délègue à
     `StatusRepository.update` déjà existant (aucun ajout nécessaire côté repository, contrairement au risque
     anticipé par la fiche).
3. **Décisions.**
   - **Colonnes d'export distinctes de `cat`.** La fiche dit qu'`export` « réutilise le rendu de `cat` » ; au sens
     mécanisme (même fonction `formatRows`, mêmes options `--json`/`--md`/`--output`), c'est le cas, mais les
     *colonnes* diffèrent : `cat` affiche des colonnes de présentation (`createdAt`, `scope` calculé), alors que
     l'ADR-0006 point 4 exige que le Markdown exporté corresponde exactement aux clés du schéma d'input
     (`slug`/`icon`/`name`/`organizationSlug`/`projectSlug`) pour être ré-ingérable tel quel par `apply` via
     `markdownTableToObject`. Même choix que pour `ticket` en Phase 26 (JSON d'export distinct de `cat --json`).
   - **`--organization`/`--project` sur `apply` désambiguïsent le statut ciblé, pas le nouveau scope.** Le fichier
     peut contenir `organizationSlug`/`projectSlug` pour *changer* le rattachement du statut (ADR-0003 autorise un
     nouveau scope à la mise à jour) ; les options `--organization`/`--project` de la commande, elles, servent à
     retrouver *quel* statut existant est visé quand son `slug` seul est ambigu (même rôle que sur `cat`/`rm`),
     conformément à la fiche (« + `--organization`/`--project` si ambigu, comme `resolveSingleStatus` »).
   - **`StatusRepository.update` était déjà suffisant.** Le risque de la fiche anticipait un ajout éventuel ; la
     méthode existait déjà (utilisée nulle part encore côté CLI avant cette phase) et accepte exactement
     `{icon, name, organizationId, projectId}`, donc aucun changement de repository n'a été nécessaire.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 36 fichiers, 309 tests, 308 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. Aucun nouveau test unitaire dédié (le mécanisme générique — `resolveInput`, `markdownTableToObject`
   — est déjà testé depuis la Phase 23) ; cette phase est couverte par une vérification manuelle bout en bout
   détaillée ci-dessous, comme pour les Phases 26/27.
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 308/309 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (organisation `acme` + projet `website` créés par pseudo-terminal) :
     - `tea status add '{"icon":"✅","name":"Done","organizationSlug":"acme"}'` → statut créé sans prompt.
     - `tea status add` avec `organizationSlug` **et** `projectSlug` → erreur claire, rien créé ; idem sans aucun
       des deux, et avec un `organizationSlug` inconnu — `tea status ls` confirme qu'aucun statut parasite n'a été
       créé après ces trois échecs.
     - `tea status export done --json --output done.json` → `{"slug":"done","icon":"✅","name":"Done",
       "organizationSlug":"acme"}` (clé absente pour le scope non utilisé, pas de `null` superflu).
     - Édition du `name` dans `done.json` puis `tea status apply done.json` → `✔ - Status "completed" updated...`
       **(découverte attendue, pas un bug)** : le slug est recalculé depuis le nouveau nom par l'adaptateur
       existant (même comportement que `ticket-type`), donc le statut n'est plus trouvable sous l'ancien slug
       `done` après renommage — documenté ici pour utilisateur futur du round-trip.
     - `tea status export completed --md --output completed.md` → table à 5 colonnes
       (`slug|icon|name|organizationSlug|projectSlug`) ; édition manuelle (icône + rescope organisation→projet) ;
       `tea status apply completed.md` → `tea status cat completed --project website` confirme l'icône et le
       scope `project:website`.
     - `tea status apply` sur un `slug` inexistant → `Error: no status found with slug "ghost"`, rien modifié.
     - `tea status apply` sur un Markdown aux colonnes incorrectes → erreur détaillée listant les colonnes
       manquantes.
     - Deux statuts de même slug `completed` dans des scopes différents (organisation vs projet) :
       `tea status apply`/`tea status export` sans `--organization`/`--project` → même message d'erreur que
       `resolveSingleStatus` ; avec `--organization acme` → résolution et mise à jour correctes.
7. **Limites.** Comme documenté par l'ADR-0006 point 8, aucune commande `status update` n'est ajoutée ; `apply`
   reste la seule voie de mise à jour fichier/JSON pour ce modèle.
8. **Risques et découvertes.** Le risque anticipé (`StatusRepositoryPort` sans méthode de mise à jour) ne s'est pas
   matérialisé. La découverte réelle est le recalcul du slug à partir du nom lors d'un `apply` qui renomme un
   statut (comportement hérité, cohérent avec `ticket-type`) : un round-trip `export` → `apply` qui modifie
   uniquement `name` déplace le point de référence du fichier suivant (son `slug` d'origine devient invalide) ;
   ce n'est pas un bug mais un point à garder en tête pour un usage répété de `apply` sur le même fichier après un
   renommage.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
