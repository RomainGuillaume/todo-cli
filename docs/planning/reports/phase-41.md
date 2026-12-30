# Rapport — Phase 41 : `tea add` interactif demande le projet si ambigu

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** En mode interactif, `tea add` ouvre un `select` « Which project? » quand plusieurs projets existent,
   sans `--project` ni préférence `currentProjectSlug`. Il n'échoue plus avec « several projects exist ».
2. **Fichiers clés.**
   - `src/interfaces/cli/utils/current-project.ts` : nouvelle `resolveCurrentProjectOrPrompt(repo, projectSlug?,
     preferredProjectSlug?)`.
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` : seule la branche interactive de `add` l'appelle.
3. **Décisions.**
   - La variante ne prompte que dans le cas ambigu. Tous les autres cas (dont les erreurs : projet inconnu,
     préférence périmée, aucun projet) sont délégués tels quels à `resolveCurrentProject`, qui n'est pas modifiée.
   - Les choix sont affichés `Nom (slug)`.
   - Le mode JSON/fichier de `add`, `update`, `export` et `apply` sont inchangés.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `current-project.test.ts` (+5) : prompt dans le cas ambigu ; pas de prompt avec préférence, avec
   `--project`, ou avec un seul projet ; les erreurs restent sans prompt. `@inquirer/prompts` est simulé.
   `npm test` → 40 fichiers, 376 tests, 376 passants (avant : 371).
6. **Vérifié.** `npm run build` passe. Manuellement (base jetable, 2 projets, TTY simulé avec `script`) : `tea add`
   affiche « Which project? » avec les deux projets ; avec `config use --project core`, aucun prompt de projet
   (on passe directement à l'étape suivante) ; `tea add '{...}'` sans `project` échoue toujours sans prompt.
7. **Limites.** Pas de test CLI de bout en bout du prompt (saisie interactive non scriptée dans la suite) ; il est
   couvert par les tests unitaires et la vérification manuelle.
8. **Risques et découvertes.** Aucun.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
