# Rapport — Phase 9 : Commandes CLI Project

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Commande `tea project` avec `add` (sélection interactive de l'organisation parente — prompt `select`
   d'`@inquirer/prompts` si plusieurs organisations existent, auto-sélection silencieuse si une seule, message
   d'erreur clair invitant à `org add` si aucune organisation n'existe — puis prompt du nom, slug dérivé
   automatiquement), `ls` (alias `all`/`list`), `cat <slug>` (alias `show`/`detail`, affiche en plus la liste des
   utilisateurs autorisés) et `rm <slug>` (alias `delete`/`erase`, option `-f`/`--force`), ainsi que les
   sous-commandes `project user add <project> <user>` et `project user rm <project> <user>` pour gérer les
   utilisateurs autorisés sur `project_user`. `ls`/`cat` supportent `--format json|markdown|md`, `--output <file>`
   (Phase 7) et `--filter "<expr>"` (Phase 7 + `applyFilters`, Phase 8, réutilisé tel quel). `cat`/`rm`/`user
   add`/`user rm` supportent en plus `--organization <slug>` pour lever l'ambiguïté d'un slug de projet partagé par
   plusieurs organisations (cf. point 3). `rm` refuse la suppression si des tickets sont liés, sauf `--force` (cf.
   écart ci-dessous). `CreateProjectUseCase` orchestre la création via `ProjectRepositoryPort.create()` ; les
   commandes CLI n'ont pas de logique métier (résolution de slugs/noms, lecture, filtrage et affichage uniquement).
2. **Fichiers clés.**
   - `src/core/ports/use-cases/project/create-project.interface.ts` (nouveau) et
     `src/application/use-cases/project/create-project.use-case.ts` (nouveau) : même style que
     `ICreateOrganizationUseCase`/`CreateOrganizationUseCase` (Phase 8), délègue à `ProjectRepositoryPort.create()`.
   - `src/interfaces/cli/commands/project/project.command.ts` (nouveau) : `projectCommand` (nom `project`) avec
     `add`/`ls`/`cat`/`rm` + sous-commande `user` (`add`/`rm`) ; utilise `DbContext.get()`, `new
     Logger("repository")`, `OrganizationRepository`, `ProjectRepository`, `UserRepository`, `formatRows`/
     `writeOutput` (Phase 7), `parseFilterOption` (Phase 7), `applyFilters` (Phase 8, réutilisée sans duplication).
   - `src/interfaces/cli/index.ts` : enregistrement de `projectCommand` (`.addCommand(projectCommand)`), nom
     `project`.
3. **Décisions.**
   - **Ambiguïté de slug (point explicitement laissé au choix par le ticket).** `project.slug` n'est unique que
     par organisation (ADR-0003), donc deux projets d'organisations différentes peuvent partager le même slug.
     Choix retenu — le plus simple cohérent avec le reste du code (`organization.command.ts` ne traduit déjà pas
     les filtres en SQL et travaille en mémoire) :
     - `cat <slug>` : si le slug correspond à plusieurs projets, affiche **toutes** les lignes correspondantes avec
       leur `organizationId` (colonne déjà présente dans les lignes affichées) plutôt que d'échouer — aucune
       commande `org cat`/`user cat` n'existe encore pour résoudre un id d'organisation en nom, donc l'option «
       demander un filtrage » aurait nécessité un aller-retour CLI supplémentaire pour un gain limité à ce stade.
       Une option `--organization <slug>` permet de cibler directement un seul projet si besoin (filtre les
       candidats par organisation avant de les afficher).
     - `rm <slug>` et `project user add/rm <project> <user>` : une opération destructive ou de modification ne
       doit jamais s'appliquer au mauvais projet par accident. Si le slug est ambigu, la commande refuse
       explicitement (`Error: slug "..." is ambiguous, it exists in N organizations. Use --organization <slug> to
       disambiguate.`, code de sortie 1) plutôt que d'agir sur le premier trouvé ou sur tous les candidats.
   - `--organization <slug>` est un filtre appliqué en mémoire sur `organizationId` (résolu depuis le slug via
     `OrganizationRepository.find()`), cohérent avec le choix déjà fait en Phase 4/8 de ne pas traduire ces
     recherches en SQL à ce stade.
   - Résolution de l'utilisateur par son nom (`UserRepositoryPort`/`UserRepository` n'ont pas de notion de slug,
     seulement `name`, cf. Phase 6) : correspondance exacte sur `name`. Si aucun utilisateur ne correspond ou si le
     nom est ambigu (plusieurs utilisateurs du même nom, potentiellement dans des organisations différentes),
     message d'erreur clair et code de sortie 1 — aucune commande `user` (Phase 10, non livrée) n'existe encore
     pour lister/désambiguïser les utilisateurs par un identifiant plus précis, donc aucune résolution plus fine
     n'a été tentée ici.
   - `cat` affiche la liste des utilisateurs autorisés via une colonne `users` (noms joints par `, `), construite en
     appelant `ProjectRepository.listUsers(project.id)` pour chaque ligne — uniquement pour `cat` (vue détail),
     pas pour `ls` (liste), pour ne pas multiplier les requêtes sur une liste potentiellement longue de projets
     alors que le besoin exprimé (point 9 du README) ne concerne que le détail d'un projet.
   - `renderRows` généralise `renderOrganizations` de la Phase 8 (mêmes étapes filtre/format/sortie) mais prend des
     lignes déjà projetées en paramètre plutôt que des entités, pour pouvoir servir aussi bien `ls` (colonnes sans
     `users`) que `cat` (colonnes avec `users`) sans dupliquer la logique de rendu.
4. **Écart avec la fiche.** Conformément au risque documenté dans la fiche (table `ticket` non livrée avant le Lot
   4/Phase 17) : la vérification « tickets déjà liés » dans `rm` est un no-op explicite, `hasLinkedTickets()` dans
   `project.command.ts`, qui retourne toujours `false` et ne référence aucune table absente, documenté par une
   JSDoc indiquant qu'elle sera complétée en Phase 17. Conséquence : `rm` sans `--force` fonctionne toujours
   aujourd'hui comme si aucun ticket n'était jamais lié (vérifié ci-dessous) ; le critère d'acceptation « `rm`
   échoue si des tickets sont liés » ne pourra être vérifié qu'à partir de la Phase 17, comme prévu et accepté par
   le ticket. Aucun autre écart de périmètre : pas de rôles fins par utilisateur sur un projet (simple
   présence/absence dans `project_user`, conformément au hors périmètre et à l'ADR-0003).
5. **Tests.** `npm test` → 16 fichiers, 190 tests, tous verts, aucune régression sur les suites des Phases 4, 5, 6,
   7, 8 (aucun test automatisé n'a été ajouté pour `project.command.ts` : aucune commande CLI existante — `org`,
   `ticket-type` — n'a de test automatisé dédié à ce stade, cohérent avec le choix déjà fait en Phase 8).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (190 passed, 16 fichiers, aucun échec).
   - `npm run build` → OK (`tsc` puis post-build, aucune erreur de compilation).
   - `node dist/index.js project --help` → affiche `add`, `ls|all [options]`, `cat|show [options] <slug>`, `rm|
     delete [options] <slug>`, `user` (les troisièmes alias `list`/`detail`/`erase` n'apparaissent pas dans le
     résumé mais fonctionnent, comme en Phase 8).
   - `node dist/index.js project user --help` → affiche `add [options] <project> <user>` et `rm [options] <project>
     <user>`.
   - Vérification manuelle réelle, dans des répertoires temporaires `XDG_CONFIG_HOME`/`XDG_DATA_HOME` dédiés
     (`/tmp/opencode/phase9-manual{,2}`, nettoyés en fin de vérification), sur le binaire buildé `dist/index.js` :
     - `project add` sans aucune organisation existante → `Error: no organization found. Create one first with
       "todo org add".`, code de sortie 1, aucun projet créé.
     - `org add` (« Acme Corp ») puis `project add` avec une seule organisation → aucun prompt de sélection
       d'organisation affiché (auto-sélection silencieuse), seul le prompt du nom apparaît ; `project add` avec
       stdin simulé (`Website`) → `✔ - Project "Website" (website) saved` ; `project ls --format json` → projet
       rattaché à `organizationId: 1`.
     - `org add` (« Beta Inc ») puis `project add` avec deux organisations : le prompt `select` « Which
       organization does this project belong to? » apparaît bien avec les deux organisations listées par
       `nom (slug)`. Un test en pipe simple (`<<<`) sur ce prompt chaîné `select` → `input` est resté bloqué
       indéfiniment après la sélection : c'est une limitation connue d'`@inquirer/prompts` quand `stdin` est un
       tube non-TTY (déjà présente pour les prompts chaînés de `ticket-type add`, aucune régression introduite
       ici) — confirmé en reproduisant la même commande via un vrai pseudo-terminal (`pty.openpty()`, script
       Python jetable) : le flux `select` (Enter → « Beta Inc ») puis `input` (« Beta Project ») s'est déroulé sans
       blocage, avec `✔ - Project "Beta Project" (beta-project) saved` à la fin, `project ls` confirmant les deux
       projets dans leurs organisations respectives (`organizationId: 1` et `2`).
     - Création directe d'un utilisateur « Maxwell » (organisation 1) via un script Node jetable appelant
       `UserRepository.create()` (faute de commande `todo user add`, Phase 10 non livrée) : `project cat website
       --format json` → `"users": ""` ; `project user add website Maxwell` → `✔ - User "Maxwell" authorized on
       project "website"` ; `project cat website --format json` → `"users": "Maxwell"` ; `project user rm website
       Maxwell` → `✔ - User "Maxwell" revoked from project "website"` ; `project cat website --format json` →
       `"users": ""` à nouveau.
     - `project rm website` (aucun ticket lié, puisque `hasLinkedTickets()` retourne toujours `false` à ce stade) →
       `✔ - Project "website" removed`, code 0, `project ls` confirme sa disparition.
     - Ambiguïté de slug : création directe d'un second projet « Beta Project » (slug `beta-project`) dans
       l'organisation « Acme Corp » (organisation 1), en plus de celui déjà existant dans « Beta Inc » (organisation
       2). `project cat beta-project --format json` (sans `--organization`) → affiche les deux lignes, chacune avec
       son `organizationId` (1 et 2). `project cat beta-project --organization acme-corp --format json` → une seule
       ligne (`organizationId: 1`). `project rm beta-project` (sans `--organization`) → `Error: slug
       "beta-project" is ambiguous, it exists in 2 organizations. Use --organization <slug> to disambiguate.`, code
       1. `project rm beta-project --organization acme-corp` → `✔ - Project "beta-project" removed`, code 0 ; `project
       ls` confirme qu'il ne reste que le projet de l'organisation « Beta Inc ».
     - `project cat nope` (slug inexistant) → `Error: no project found with slug "nope"`, code de sortie 1.
7. **Limites.** `applyFilters`/`formatRows` filtrent/affichent uniquement les colonnes déjà projetées (`id`,
   `organizationId`, `slug`, `name`, `createdAt`, et `users` pour `cat`) : un filtre sur un champ absent de ces
   colonnes ne retourne aucune ligne (comportement déjà documenté en Phase 8). La résolution d'un utilisateur par
   son nom (`project user add/rm`) ne gère pas la désambiguïsation fine en cas d'homonymie entre organisations
   (pas de commande `user` encore disponible pour lister les utilisateurs par un identifiant plus précis) : limite
   acceptée en l'absence de la Phase 10.
8. **Risques et découvertes.** Le risque documenté dans la fiche (table `ticket` absente) s'est matérialisé comme
   prévu et a été traité par le no-op `hasLinkedTickets()`, sans impact sur les critères vérifiables à ce stade.
   Aucun fichier des Phases 4/5/6/7/8 n'a été modifié ici, uniquement lu et réutilisé (`ProjectRepository`,
   `UserRepository`, `OrganizationRepository`, `formatRows`, `writeOutput`, `parseFilterOption`, `applyFilters`).

## Revue
**Relecteur :** claude-sonnet-5-5 · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| Mineure | `project.command.ts:216` (et `user.command.ts:125`, Phase 10, hors périmètre) | Message d'erreur `no organization found. Create one first with "todo org add".` référence un nom de binaire `todo` qui n'existe pas : le binaire réel est `tea` (`package.json` `bin`), confirmé par `tea project --help`. Cosmétique, sans impact sur le comportement ni les critères d'acceptation. | Remplacer `"todo org add"` par `"tea org add"` dans `project.command.ts` (et signaler le même correctif pour `user.command.ts` à la Phase 10). |
| — | — | Reste du périmètre conforme : `ICreateProjectUseCase`/`CreateProjectUseCase` reproduisent fidèlement le patron `ICreateOrganizationUseCase`/`CreateOrganizationUseCase` (Phase 8) ; `project.command.ts` suit la structure d'`organization.command.ts` (`add`/`ls`/`cat`/`rm` + sous-commande `user`), code en anglais, aucun commentaire hors JSDoc, `public` présent sur les membres de classe concernés. Vérifications manuelles réelles reproduites dans un environnement `XDG_CONFIG_HOME`/`XDG_DATA_HOME` temporaire isolé : auto-sélection silencieuse de l'organisation unique, prompt `select` affiché et fonctionnel avec 2 organisations (reproduit via un vrai pseudo-terminal), `project user add/rm` visibles immédiatement dans `project cat` (colonne `users`), ambiguïté de slug entre organisations gérée comme documenté (`cat` affiche toutes les lignes avec `organizationId`, `rm`/`user add`/`user rm` refusent avec message clair et code 1, `--organization` lève l'ambiguïté), `rm` sans `--force` fonctionne (no-op `hasLinkedTickets` documenté en JSDoc, ne référence aucune table absente, cohérent avec le risque anticipé par la fiche). `npm test` (190/190, 16 fichiers) et `npm run build` passent sans erreur. Le rapport décrit fidèlement le code réel, y compris l'écart documenté sur les tickets liés et les choix de désambiguïsation. | — |
