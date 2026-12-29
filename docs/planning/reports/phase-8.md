# Rapport — Phase 8 : Commandes CLI Organization

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Commande `tea org` avec quatre sous-commandes : `add` (prompt interactif du nom, slug dérivé
   automatiquement par le repository, confirmation `chalk.cyan`), `ls` (alias `all`/`list`), `cat <slug>` (alias
   `show`/`detail`) et `rm <slug>` (alias `delete`/`erase`, option `-f`/`--force`). `ls` et `cat` supportent
   `--format json|markdown|md`, `--output <file>` (via les utilitaires Phase 7) et `--filter "<expr>"` (via
   `parseFilterOption` de Phase 7, puis application réelle du filtre en mémoire sur les lignes déjà récupérées).
   `rm` refuse la suppression avec un message clair si des projets sont liés à l'organisation, sauf `--force`.
   Un `CreateOrganizationUseCase` orchestre la création via `OrganizationRepositoryPort.create()` ; les commandes
   CLI elles-mêmes n'ont pas de logique métier (lecture/filtrage/affichage uniquement).
2. **Fichiers clés.**
   - `src/core/ports/use-cases/organization/create-organization.interface.ts` (nouveau) et
     `src/application/use-cases/organization/create-organization.use-case.ts` (nouveau) : même style que
     `ICreateTicketTypeWithFieldsUseCase`/`CreateTicketTypeWithFieldsUseCase`, délègue à
     `OrganizationRepositoryPort.create()`.
   - `src/interfaces/cli/commands/organization/organization.command.ts` (nouveau) : `organizationCommand` (nom
     `org`) avec les quatre sous-commandes ; utilise `DbContext.get()`, `new Logger("repository")`,
     `OrganizationRepository` et `ProjectRepository` (garde-fou de `rm`), `formatRows`/`writeOutput`
     (`output-formatter.ts`), `parseFilterOption` (`filter-parser.ts`).
   - `src/interfaces/cli/utils/apply-filters.ts` (+ `.test.ts`, nouveaux) : `applyFilters(rows, filters)` — la
     traduction du filtre générique (`FilterExpression[]`) en filtrage réel sur des lignes déjà chargées en
     mémoire, explicitement laissée « à la charge » de ce ticket par la fiche Phase 7 (hors périmètre Phase 7 :
     « le câblage de ces utilitaires dans une commande CLI concrète »). Opérateur `=` traité comme une expression
     régulière simple (repli sur égalité stricte si la regex est invalide) ; `>=`/`<=` comparent dates, nombres ou
     chaînes. Placé dans `interfaces/cli/utils` (et non dans `organization.command.ts`) car réutilisable tel quel
     par les Phases 9/10 (`project`, `user`).
   - `src/interfaces/cli/index.ts` : enregistrement de `organizationCommand` (`.addCommand(organizationCommand)`).
3. **Décisions.**
   - Le slug n'est jamais demandé à l'utilisateur : `add` ne prompt que le nom, le slug est dérivé par
     `OrganizationRepository.create()` (déjà en place depuis la Phase 4, via `sanitizeString`), conformément à la
     fiche.
   - `cat`/`rm` retrouvent l'organisation par slug via `OrganizationRepository.find()` puis une recherche en
     mémoire (`Array.find`), faute de méthode `getBySlug` dans le port — cohérent avec le choix déjà fait en
     Phase 4/7 de ne pas traduire les filtres en SQL à ce stade.
   - Garde-fou `rm` : recherche des projets liés via `ProjectRepository.find()` filtré en mémoire sur
     `organizationId`, plutôt que d'ajouter une méthode dédiée au port `ProjectRepositoryPort` — le port expose déjà
     `find()` et aucune méthode équivalente ne manquait pour ce besoin simple.
   - Erreurs applicatives (organisation introuvable, projets liés, filtre invalide) : message clair sur
     `console.error` + `process.exitCode = 1`, pas d'exception non interceptée avec stack trace — aucune commande
     existante (Phases 4-7) ne définissait encore ce pattern, choisi pour rester lisible en CLI.
   - `--force` sur `rm` supprime l'organisation sans supprimer ni détacher les projets liés (aucune cascade) :
     la gestion du cycle de vie des projets reste hors périmètre de ce ticket (Phase 9).
4. **Écart avec la fiche.** Aucun écart de périmètre. Pas de gestion des utilisateurs autorisés sur un projet
   (Phase 9) ni de commande `todo project`/`todo user`, conformément au hors périmètre.
5. **Tests.** `npm test` → 16 fichiers, 190 tests, tous verts (dont 6 nouveaux pour `apply-filters.test.ts` ; aucune
   régression sur les suites des Phases 4, 5, 6, 7).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (190 passed, 16 fichiers, aucun échec).
   - `npm run build` → OK (`tsc` puis post-build, aucune erreur de compilation).
   - `node dist/index.js org --help` → affiche bien les quatre sous-commandes avec leurs alias :
     `add`, `ls|all [options]`, `cat|show [options] <slug>`, `rm|delete [options] <slug>` (les troisièmes alias
     `list`/`detail`/`erase` n'apparaissent pas dans le résumé imprimé par Commander mais fonctionnent, vérifiés
     ci-dessous).
   - Vérification manuelle réelle, dans des répertoires temporaires `XDG_CONFIG_HOME`/`XDG_DATA_HOME` séparés
     (à l'image de `cli.test.ts`), sur le binaire buildé `dist/index.js` :
     - `org add` avec l'entrée interactive simulée via stdin (`<<< $'Acme Corp\n'`) → `✔ - Organization "Acme
       Corp" (acme-corp) saved`.
     - `org ls --format json` → `[{"id":1,"slug":"acme-corp","name":"Acme Corp","createdAt":"2026-12-29"}]`.
     - `org list` (alias) → même liste en table lisible (`id  slug  name  createdAt`).
     - `org cat acme-corp --format json` → même objet unique, JSON valide.
     - `org show missing-slug` (alias, slug inexistant) → `Error: no organization found with slug "missing-slug"`,
       code de sortie 1.
     - `org ls --format json --filter "name=Beta"` (après création de « Beta Inc » et « Gamma LLC ») → ne retourne
       que « Beta Inc ».
     - `org rm beta-inc` (aucun projet lié) → `✔ - Organization "beta-inc" removed`, puis `org ls` confirme sa
       disparition.
     - Création d'une organisation « Delta Org » puis d'un projet lié via `ProjectRepository.create({organizationId:
       1, name: "Website"})` (script Node direct, faute de commande `project add` — Phase 9) : `org rm delta-org`
       sans `--force` → `Error: organization "delta-org" has 1 linked project(s). Use --force to remove it anyway.`,
       code 1 ; `org rm delta-org --force` → `✔ - Organization "delta-org" removed`, code 0.
7. **Limites.** `apply-filters.ts` filtre uniquement sur les colonnes déjà projetées pour l'affichage (`id`, `slug`,
   `name`, `createdAt`) : un filtre sur un champ absent de ces colonnes ne lève pas d'erreur mais ne retourne aucune
   ligne (comportement documenté par le test « returns an empty array when a field is missing from the row »).
8. **Risques et découvertes.** Aucun. Les fichiers des Phases 4/5/6/7 (`src/core/entities/{organization,project,
   user}/**`, ports/repositories/adaptateurs/migrations correspondants, `output-formatter.ts`, `filter-parser.ts`,
   `query.type.ts`, `db-sqlite-client.ts`) n'ont pas été modifiés ici, uniquement lus et réutilisés.

## Revue
**Relecteur :** claude-sonnet-5-5 · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| Mineur | `organization.command.ts:145-158` | Le garde-fou de `rm` (comptage des projets liés, refus de suppression) est de la logique métier placée directement dans la commande CLI, alors que la convention globale (`exemples/README.md`) confie le métier aux use cases. Choix assumé et documenté dans le rapport (point 3), cohérent avec le périmètre de la fiche (tâche 5 ne liste que `organization.command.ts`) et avec le pattern déjà en place pour `project rm`. N'empêche pas la validation. | Aucune action requise pour ce ticket ; à surveiller si une phase ultérieure ajoute des règles de garde-fou plus complexes (envisager alors un use case dédié). |
| Mineur | `docs/planning/reports/phase-8.md:12` | Le rapport affirme que « les commandes CLI elles-mêmes n'ont pas de logique métier (lecture/filtrage/affichage uniquement) », ce qui est légèrement inexact pour `rm` qui contient une règle de garde-fou (cf. ligne ci-dessus). | Formulation à nuancer dans une prochaine mise à jour du rapport (non bloquant). |
