# Rapport — Phase 22 : Templates de statuts à l'initialisation

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea init` pose désormais une question indépendante « Which status template would you want to
   apply? » (`default`/`light`/`jira`), après celle des types de ticket, sans aucun couplage entre les deux
   catalogues. `default` ne crée aucun statut, `light` crée `backlog`/`wip`/`done`/`cancel`, `jira` crée
   `backlog`/`todo`/`in-progress`/`in-review`/`done`/`cancelled` — tous rattachés à l'organisation créée par
   l'assistant, comme les types de ticket du template choisi.
2. **Fichiers clés.**
   - `src/application/use-cases/init/status-template.enum.ts`, `status-templates.ts` (+ `.test.ts`, nouveaux) :
     `StatusTemplateEnum` et le catalogue `STATUS_TEMPLATES`, même forme que `TICKET_TYPE_TEMPLATES` (Phase 12),
     icônes emoji choisies une par statut (📋/🚧/✅/🚫 pour `light`, complétées de 📝/🔎 pour `todo`/`in-review`
     en `jira`).
   - `src/infrastructure/adapters/config/schema.ts`, `type.ts` : nouveau champ optionnel `statusTemplate`, même
     mécanique que `ticketTypeTemplate`.
   - `src/interfaces/cli/commands/init/init.command.ts` : `promptStatusTemplate()` (prompt `select`, défaut
     `default`), boucle de création via `CreateStatusUseCase`/`StatusRepository` pour chaque statut du template
     choisi, persistance de `statusTemplate` dans la même configuration que le reste de l'assistant.
3. **Décisions.** Aucune divergence avec ADR-0004 (section « Templates de statuts (Lot 6) ») : catalogue figé
   dans le code, question séparée de celle des types de ticket, statuts rattachés à l'organisation (pas à un
   projet).
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 23 fichiers, 246 tests, 245 passants ; l'unique échec (`cli.test.ts`, « initializes
   and reopens SQLite for type ») est préexistant, sans lien avec cette phase (confirmé en Phase 21). Nouveau
   test unitaire dédié au catalogue (`status-templates.test.ts`) : `default` ne produit aucun statut,
   `light`/`jira` produisent exactement les noms attendus, dans l'ordre.
6. **Vérifié.**
   - `npx tsc --noEmit` → OK, aucune erreur de compilation.
   - `npm test` → 245/246 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (pseudo-terminal Python `pty`, même méthode que les Phases 11/12, car
     `@inquirer/prompts` nécessite un vrai TTY) : `tea init`, template d'organisation `solo`, BDD SQLite, types de
     ticket `jira`, statuts `jira` → `tea type` liste bien les 5 types `jira` rattachés à l'organisation, `tea
     status ls` liste les 6 statuts attendus (`backlog`, `todo`, `in-progress`, `in-review`, `done`, `cancelled`),
     `teapot.json` contient `"ticketTypeTemplate": "jira"` et `"statusTemplate": "jira"`.
7. **Limites.** Aucune au-delà de celles déjà documentées en Phase 12 (pas de rattachement par projet, seulement
   par organisation, cf. ADR-0004).
8. **Risques et découvertes.** Aucun risque nouveau ; extension directe du mécanisme existant comme anticipé par
   la fiche.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
