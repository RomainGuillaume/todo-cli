# Rapport — Phase 40 : format de sortie par défaut branché sur les listings

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `defaultOutputFormat` (Phase 38) est consulté par les six commandes `ls`/`list`/`all` (`ls` ticket,
   `type ls`, `status ls`, `org ls`, `project ls`, `user ls`) quand ni `--format`, ni `--json`, ni `--md` n'est
   fourni. Un format explicite reste prioritaire ; sans préférence, le défaut reste `table`.
2. **Fichiers clés.**
   - `src/interfaces/cli/utils/output-formatter.ts` : `resolveOutputFormat(options, defaultFormat?)`, le défaut ne
     sert que si aucune des trois options n'est fournie (les conflits explicites restent des erreurs).
   - `src/interfaces/cli/utils/default-output-format.ts` (nouveau) : `loadDefaultOutputFormat()`, lit
     `ConfigService.load().defaultOutputFormat`.
   - Six `*.command.ts` : le rendu local reçoit un paramètre optionnel `defaultFormat`, passé uniquement par l'action
     `ls`.
3. **Décisions.**
   - Les rendus locaux (`renderRows`, `renderOrganizations`, `renderUsers`) sont **partagés** entre `ls` et `cat`.
     Brancher la préférence dans le rendu aurait affecté `cat`. Le paramètre `defaultFormat` est donc optionnel et
     seul `ls` le renseigne ; `cat`, `show` et `export` sont inchangés.
   - La lecture de la config est dans un petit utilitaire partagé plutôt que dupliquée dans six actions.
4. **Écart avec la fiche — `config use --format none`.** La commande de vérification de la fiche finit par
   `config use --format none`, or la Phase 38 rejetait toute valeur hors `table|json|md`. Sans changement, la
   vérification n'aurait pas pu passer et aucune préférence de format n'aurait pu être effacée. `none` efface
   désormais `defaultOutputFormat`, comme pour `--project`/`--organization` (`config-use.ts`, aide de l'option mise
   à jour). Ajout minimal et cohérent avec la convention de la Phase 38 ; à valider en relecture.
5. **Tests.**
   - `output-formatter.test.ts` (+3) : le défaut s'applique seulement sans option explicite ; `--format`, `--json`,
     `--md` priment ; les conflits restent rejetés.
   - `config-use.spec.ts` (+1) : `--format none` efface la préférence.
   - `cli.test.ts` (+1) : avec `--format json`, les six `ls` renvoient du JSON ; `--format table` et `--md`
     l'emportent ; `org cat` et `project cat` ne sont pas affectés ; `--format none` rétablit le défaut.
   - `npm test` → 40 fichiers, 371 tests, 371 passants (avant : 40 / 366).
6. **Vérifié.** `npm run build` passe. Manuellement (base jetable) : après `config use --format json`, les six `ls`
   sortent du JSON ; `ls --format table` et `org ls --format table` sortent un tableau ; `org cat` et `status cat`
   restent en tableau ; après `config use --format none`, la clé disparaît du fichier et `org ls` revient au tableau.
7. **Limites.** `ls --md` s'affiche en tableau stylé dans le terminal (comportement existant de
   `renderForDisplay`, hors périmètre), donc le test CLI vérifie seulement que le résultat n'est pas du JSON. Chaque
   `ls` recharge la configuration (une lecture de fichier par appel).
8. **Risques et découvertes.** `cat` de ticket, de type, de statut, etc. passent déjà `{format: resolved.format}` ou
   leur propre `resolveOutputFormat(options)` sans défaut : aucun n'a été modifié.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
