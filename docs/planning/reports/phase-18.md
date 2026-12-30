# Rapport — Phase 18 : Commandes CLI Ticket : création et lecture

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea add` (création interactive : type, titre, contenu, champs custom du type, statut initial),
   `tea ls [types]` (liste du projet courant, filtrable par slug(s) de type) et `tea cat <id>` (détail
   table/json/markdown, rendu Markdown inspiré de `exemples/TestExemple.md`). Ces trois commandes sont
   enregistrées **à la racine** du programme (`tea add`/`tea ls`/`tea cat`, pas sous un sous-espace `tea ticket`),
   conformément aux exemples (`todo add`, `todo ls`, `todo cat E00010`).
2. **Fichiers clés.**
   - `src/core/ports/use-cases/ticket/create-ticket.interface.ts`,
     `src/application/use-cases/ticket/create-ticket.use-case.ts` : `CreateTicketUseCase`, passthrough vers
     `TicketRepositoryPort.create()` — la validation de périmètre type/statut est déjà portée par le repository
     (Phase 17), conformément à son propre critère d'acceptation.
   - `src/interfaces/cli/utils/current-project.ts` (nouveau) : `resolveCurrentProject(projectRepository,
     projectSlug?)` — résout le « projet courant » : `--project <slug>` explicite, sinon le projet unique s'il n'y
     en a qu'un, sinon erreur demandant de désambiguïser.
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` (nouveau) : `createTicketCommand` (`add`),
     `listTicketCommand` (`ls`), `showTicketCommand` (`cat`). `isVisibleFromProject` détermine si un type/statut
     (rattaché à une organisation ou à un projet) est utilisable depuis un projet donné.
   - `src/interfaces/cli/index.ts` : les trois commandes ajoutées directement sur le programme racine.
3. **Décisions.**
   - **« Projet courant » non persisté** : aucune notion de `currentProjectId` n'existe dans la configuration
     (seul `currentUserId` existe, Phase 6/Point 6). Plutôt que d'étendre le schéma de configuration (hors
     périmètre de cette fiche, qui ne le mentionne pas), le projet est résolu à la demande : `--project <slug>`
     explicite, ou auto-sélection s'il n'existe qu'un seul projet (cas standalone le plus courant, ADR-0004),
     sinon message d'erreur explicite. **Point à documenter pour une itération future** si le besoin d'un « projet
     courant » mémorisé se confirme (cf. Point 3 du besoin, modes d'utilisation).
   - Champs custom stockés sous la clé `field.name` (identifiant technique, déjà unique) plutôt que `field.label`
     (texte libre, non garanti unique) — cohérent avec la contrainte de la Phase 17 (« le ticket stocke les
     valeurs, pas la redéfinition du champ »).
   - Rendu Markdown dédié pour `cat --format markdown` (fonction `renderTicketMarkdown`), distinct du
     `formatRows` générique (Phase 7) : la structure attendue (tableau résumé + section `##### Content` + une
     section par relation enfant) ne correspond pas à un simple tableau de colonnes plates. `--format json`/`table`
     réutilisent en revanche `formatRows` sur une ligne aplatie (comme les autres `cat`), `fields`/`children`
     sérialisés en texte.
   - `tea ls` sans argument type liste tous les tickets du projet résolu ; `tea ls epic,us` filtre en mémoire sur
     les slugs de type (pas de traduction SQL, cohérent avec le choix déjà fait en Phase 8 pour les filtres
     génériques).
4. **Écart avec la fiche.** Aucun écart de périmètre. `tea cat` ne prend pas de `--project` (un ticket se retrouve
   par son id, déjà sans ambiguïté, un id SQLite `AUTOINCREMENT` étant global, pas par projet).
5. **Tests.** `npm test` → 21 fichiers, 241 tests, tous verts (aucun nouveau : pas de commande CLI testée par un
   fichier dédié dans ce code, cf. Phases 8/9/16 — la logique métier sous-jacente est déjà couverte par
   `ticket.repository.test.ts`, Phase 17). Vérification manuelle ci-dessous à la place.
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (241 passed). `npm run build` → OK.
   - Sur le binaire buildé, contre une vraie base SQLite fichier, après amorçage direct via les repositories
     (organisation, projet « Website », types Epic/UserStory, champ requis « Owner » sur Epic, statut « Todo »,
     un ticket Epic avec un champ custom et un contenu, un ticket UserStory, relation `UserStory` entre les
     deux) :
     - `tea ls` → table avec les deux tickets, couleur/slug de type, icône/nom de statut.
     - `tea ls epic` et `tea ls epic,userstory` → filtrage par type correct.
     - `tea ls --format json` → JSON valide.
     - `tea cat 1 --format json` → détail avec `fields: {"owner": "Ada"}` et `children: "UserStory:2"`.
     - `tea cat 1 --format markdown` → tableau Type/ID/Status/Title/Owner, section `##### Content`, section
       `##### UserStory` listant le ticket enfant — structurellement comparable à `TestExemple.md`.
     - `tea cat 999` → `Error: no ticket found with id "999"`, code 1.
     - Après création d'un second projet : `tea ls` (sans `--project`) → `Error: several projects exist, use
       --project <slug> to pick one.`, code 1 ; `tea ls --project website` → fonctionne normalement.
7. **Limites.** Flux interactif complet de `tea add` (select type → input titre/contenu → champs custom → select
   statut) non automatisé par pipe stdin, même limitation que documentée au rapport Phase 13 ; vérifié par lecture
   de code et par la création directe de tickets via le repository (chemin métier identique, seule la collecte
   interactive des réponses change). Pas de notion de « projet courant » persistée (cf. Décisions).
8. **Risques et découvertes.** Si un besoin futur introduit un `currentProjectId` en configuration (symétrique à
   `currentUserId`), `resolveCurrentProject` devra être étendu pour le lire en première intention, avant la
   règle du « projet unique » — changement localisé à ce seul fichier.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
