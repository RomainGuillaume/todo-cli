# Rapport — Phase 39 : préférence projet/organisation branchée sur `ticket` et `project`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Les préférences de la Phase 38 sont consommées. `resolveCurrentProject` gagne le palier
   `currentProjectSlug` entre `--project` et « un seul projet existe ». `tea ls` utilise une résolution de périmètre
   dédiée (`--project` → projet préféré → organisation préférée → aucun filtre) et ne peut plus échouer pour « pas de
   sélection ». `tea project ls`/`cat` affichent l'organisation courante.
2. **Fichiers clés.**
   - `src/interfaces/cli/utils/current-project.ts` : `resolveCurrentProject(repo, projectSlug?, preferredProjectSlug?)`
     et nouvelle fonction pure `resolveTicketListScope(input, projects, organizations)` (retourne l'ensemble des
     `projectId` à garder, ou `null` = aucun filtre).
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` : `add` passe la préférence ; `ls` n'appelle plus
     `resolveCurrentProject`, filtre via `scope.projectIds`.
   - `src/interfaces/cli/commands/project/project.command.ts` : `printCurrentOrganization()` appelée par `ls` et `cat`.
3. **Décisions.**
   - La préférence est lue par les commandes (`new ConfigService().load()`), pas dans `resolveCurrentProject`, qui
     reçoit le slug en paramètre : la fonction reste testable sans fichier de config.
   - Préférence **périmée** (le projet/l'organisation n'existe plus) : `resolveCurrentProject` échoue avec un message
     explicite (une mutation ne doit pas viser un autre projet en silence) ; `ls` l'ignore avec un avertissement
     jaune sur stderr et poursuit la cascade (un listing ne doit pas échouer pour une préférence obsolète).
   - Une organisation préférée sans projet donne un périmètre vide (aucun ticket), pas « tous les tickets ».
   - La ligne « Current organization: <slug> » est écrite sur **stderr** (`chalk.gray`) pour ne pas corrompre les
     sorties `--json`/`--md`/redirigées ; elle s'affiche avant le tableau dans un terminal.
4. **Écart avec la fiche.** La fiche cite `ticket update` et `export`/`apply` comme utilisateurs de
   `resolveCurrentProject`. Ce n'est pas le cas dans le code : seuls `add` et `ls` l'appelaient ; `update`, `export` et
   `apply` retrouvent le projet via `ticket.projectId`. Seul `add` est donc modifié, avec `ls` qui change de
   résolution. Aucun autre appelant n'a été ajouté (hors périmètre).
5. **Tests.**
   - `current-project.test.ts` (nouveau, 16 tests) : tous les paliers de `resolveCurrentProject` (dont préférence
     périmée) et de `resolveTicketListScope` (priorités, organisation vide, absence de sélection, avertissements).
   - `cli.test.ts` (+1) : `tea ls` n'échoue plus avec plusieurs projets, avec ou sans préférence ; `--project`
     inconnu → code non nul ; la préférence persistée n'est pas réécrite.
   - `npm test` → 40 fichiers, 366 tests, 366 passants (avant : 39 / 349). Aucun test existant ne dépendait de
     l'ancien échec de `ls`.
6. **Vérifié.** `npm run build` passe. Manuellement sur une base jetable (2 organisations, 3 projets, 3 tickets) :
   sans préférence `ls` liste les 3 tickets ; `--organization acme` en liste 2 ; `--project core` en liste 1 ;
   `ls --project other` liste le ticket d'`other` sans modifier `currentProjectSlug` ; `--organization globex` seule
   liste 1 ticket ; `--organization none` en liste de nouveau 3 ; `--project ghost` → erreur, code 1 ; une préférence
   périmée affiche l'avertissement et liste quand même ; `project ls --json` garde un stdout JSON propre.
7. **Limites.** Le palier préférence de `ticket add` ne s'observe qu'en mode interactif : en mode JSON, `project` est
   obligatoire dans la charge utile et la préférence n'intervient pas. Il est couvert par les tests unitaires de
   `resolveCurrentProject`, pas par un test CLI de bout en bout (pas de saisie interactive scriptée).
8. **Risques et découvertes.** `tea type add` n'a pas d'entrée JSON (interactif uniquement) : pour amorcer la base de
   test manuelle, les types ont été créés par le dépôt de types via un script temporaire (supprimé). Le script de
   vérification manuelle a d'abord bloqué sur ce prompt.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
