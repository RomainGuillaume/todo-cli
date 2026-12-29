# Rapport — Phase 10 : Commandes CLI User et identité courante

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Commande `tea user` avec `add` (sélection interactive de l'organisation parente — même logique que
   `project add` : prompt `select` d'`@inquirer/prompts` si plusieurs organisations existent, auto-sélection
   silencieuse si une seule, message d'erreur clair invitant à `org add` si aucune organisation n'existe — puis
   prompt du nom), `ls` (alias `all`/`list`), `cat <idOrName>` (alias `show`/`detail`) et `rm <idOrName>` (alias
   `delete`/`erase`). `ls`/`cat` supportent `--format json|markdown|md` et `--output <file>` (Phase 7) ; `ls`
   supporte en plus `--filter "<expr>"` (Phase 7 + `applyFilters`, Phase 8, réutilisé tel quel). `CreateUserUseCase`
   orchestre la création via `UserRepositoryPort.create()` ; la commande CLI n'a pas de logique métier (résolution
   d'id/nom, lecture, filtrage et affichage uniquement). Le schéma de configuration générale est étendu avec un
   champ racine optionnel `currentUserId?: number`, sans valeur par défaut, pour rester rétrocompatible avec les
   fichiers déjà écrits par les Phases 2/3. Un utilitaire `getCurrentUser(db, configService?)` lit ce champ via
   `ConfigService`, demande le nom une seule fois (« Who are you ? ») s'il est absent, crée l'utilisateur
   correspondant (dans l'organisation existante, ou une organisation par défaut créée à la volée si aucune
   n'existe — cf. point 3), puis persiste `currentUserId` via `ConfigService.save()` pour ne plus jamais redemander
   ensuite. Conformément au périmètre du ticket, cet utilitaire n'est intégré dans aucune commande métier existante
   (aucune n'en a besoin dans ce lot) ; il a été vérifié isolément (point 6).
2. **Fichiers clés.**
   - `src/infrastructure/adapters/config/schema.ts` et `type.ts` : ajout de `currentUserId` (optionnel, `z.coerce
     .number().int().positive().optional()` côté schéma) au niveau racine de la configuration.
   - `src/infrastructure/adapters/config/config.service.ts` : `_mergeFileConfig` reporte désormais aussi
     `currentUserId` depuis un fichier de configuration (global ou projet) vers la configuration fusionnée ; `save`
     et `_mergeWithDefaults` géraient déjà ce champ sans modification (spread de `Partial<Config>`).
   - `src/core/ports/use-cases/user/create-user.interface.ts` (nouveau) et
     `src/application/use-cases/user/create-user.use-case.ts` (nouveau) : même style que
     `ICreateProjectUseCase`/`CreateProjectUseCase` (Phase 9), délègue à `UserRepositoryPort.create()`.
   - `src/interfaces/cli/commands/user/user.command.ts` (nouveau) : `userCommand` (nom `user`) avec
     `add`/`ls`/`cat`/`rm` ; utilise `DbContext.get()`, `new Logger("repository")`, `OrganizationRepository`,
     `UserRepository`, `formatRows`/`writeOutput` (Phase 7), `parseFilterOption` (Phase 7), `applyFilters` (Phase
     8, réutilisée sans duplication).
   - `src/interfaces/cli/utils/current-user.ts` (nouveau) : `getCurrentUser()`, utilise `ConfigService`,
     `OrganizationRepository`, `UserRepository`, `CreateOrganizationUseCase` (Phase 8) et `CreateUserUseCase`.
   - `src/interfaces/cli/index.ts` : enregistrement de `userCommand` (`.addCommand(userCommand)`), nom `user`.
3. **Décisions.**
   - **Organisation de l'identité courante en l'absence de toute organisation (point explicitement laissé au choix
     par le ticket).** `getCurrentUser()` ne peut pas créer un utilisateur sans organisation parente (`User.
     organizationId` est obligatoire, cf. Phase 6/ADR-0003). Choix retenu — le plus simple cohérent avec le mode
     local mono-dev décrit au Point 3 de `exemples/README.md` (une seule organisation implicite en usage courant) :
     si aucune organisation n'existe, `getCurrentUser()` en crée une par défaut nommée `"Local"` (slug `local`,
     dérivé automatiquement comme toute organisation, cf. Phase 4) via `CreateOrganizationUseCase`, puis y rattache
     l'utilisateur créé. Si au moins une organisation existe déjà, c'est la première trouvée qui est utilisée (pas
     de prompt de sélection ici : l'utilitaire répond à « qui suis-je », pas à « dans quelle organisation » — une
     question distincte, déjà gérée par `project add`/`user add` au moment voulu). Alternative écartée : faire
     échouer `getCurrentUser()` tant qu'aucune organisation n'existe — rejetée car cela contredirait l'exemple du
     besoin (`todo init` puis directement « Who are you ? » sans étape d'organisation intermédiaire).
   - Identifiant résolu par id ou par nom pour `user cat`/`user rm` (`<idOrName>`), car `User` n'a pas de `slug`
     (seulement `name`, cf. Phase 6) et le ticket demande explicitement « id ou nom » (contrairement à `org`/
     `project` qui résolvent par `slug`). Une chaîne entièrement numérique est interprétée comme un id ; sinon,
     correspondance exacte sur `name`. Nom ambigu (plusieurs utilisateurs du même nom, potentiellement dans des
     organisations différentes) → message d'erreur clair et code de sortie 1, comme pour `resolveSingleUser` dans
     `project.command.ts` (Phase 9).
   - `getCurrentUser()` prend `db` et un `ConfigService` optionnel en paramètres (plutôt que de les construire en
     dur) pour rester testable isolément, cohérent avec l'injection déjà utilisée dans les repositories et use
     cases existants.
4. **Écart avec la fiche.** Aucun. Hors périmètre respecté : aucune authentification/habilitation déléguée à un
   fournisseur externe n'a été introduite.
5. **Tests.** `npm test` → 16 fichiers, 190 tests, tous verts, aucune régression sur les suites des Phases 4, 5, 6,
   7, 8, 9 (en particulier `config.service.spec.ts`, inchangé, reste vert malgré l'ajout de `currentUserId` au
   schéma). Aucun test automatisé n'a été ajouté pour `user.command.ts`/`current-user.ts` : aucune commande CLI
   existante (`org`, `project`, `ticket-type`) n'a de test automatisé dédié à ce stade, cohérent avec le choix déjà
   fait en Phase 8/9 ; `getCurrentUser()` a été vérifié par une exécution manuelle réelle et reproductible (point
   6) plutôt que par un test unitaire, pour couvrir le scénario de bout en bout exigé par le critère d'acceptation
   (deux processus CLI distincts, même `XDG_CONFIG_HOME`).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (190 passed, 16 fichiers, aucun échec).
   - `npm run build` → OK (`tsc` puis post-build, aucune erreur de compilation).
   - `node dist/index.js user --help` → affiche `add`, `ls|all [options]`, `cat|show [options] <idOrName>`, `rm|
     delete <idOrName>` (les troisièmes alias `list`/`detail`/`erase` n'apparaissent pas dans le résumé mais
     fonctionnent, comme en Phase 8/9).
   - Vérification manuelle réelle, dans un répertoire temporaire `XDG_CONFIG_HOME`/`XDG_DATA_HOME` dédié
     (`/tmp/opencode/phase10-manual`, nettoyé en fin de vérification), sur le binaire buildé `dist/index.js` :
     - `org add` (« Acme ») puis `user add` avec une seule organisation → aucun prompt de sélection d'organisation
       affiché (auto-sélection silencieuse), seul le prompt du nom apparaît ; avec stdin simulé (« Alice ») →
       `✔ - User "Alice" saved` ; `user ls --format json` → `[{"id":1,"organizationId":1,"name":"Alice",
       "createdAt":"2026-12-29"}]`.
     - `user cat 1` et `user cat Alice` → même ligne affichée (résolution par id et par nom).
     - `user rm Alice` → `✔ - User "Alice" removed` ; `user ls --format json` → `[]`.
   - Vérification manuelle réelle de l'identité courante (critère d'acceptation « demandée une seule fois, puis
     plus jamais, y compris d'un processus à l'autre »), via un script Node jetable (`tsx`) reproduisant le
     bootstrap de `tea` (chargement de `ConfigService`, construction du client SQLite, `DbContext.set`) puis
     appelant `getCurrentUser(db, configService)`, dans un répertoire temporaire `XDG_CONFIG_HOME`/
     `XDG_DATA_HOME` dédié (`/tmp/opencode/phase10-currentuser`, sans aucune organisation ni utilisateur
     préexistants, nettoyé en fin de vérification) :
     - **Run 1** (premier processus, stdin = « Maxwell ») → prompt `? Who are you ?` affiché, puis
       `Greetings Maxwell !`, puis `CURRENT_USER: {"id":1,"name":"Maxwell","organizationId":1}` ; le fichier
       `config.json` généré contient `{"currentUserId": 1}` ; `tea org ls --format json` confirme la création
       automatique de l'organisation par défaut `"Local"` (slug `local`, id 1).
     - **Run 2** (second processus séparé, même `XDG_CONFIG_HOME`/`XDG_DATA_HOME`, stdin redirigé depuis
       `/dev/null` pour garantir qu'aucun prompt ne peut être satisfait) → aucun prompt affiché, sortie immédiate
       `CURRENT_USER: {"id":1,"name":"Maxwell","organizationId":1}` (même utilisateur, retrouvé via
       `currentUserId` persisté puis `UserRepository.findOne()`), confirmant que le nom n'est demandé qu'une seule
       fois et que la persistance survit bien d'un processus CLI à l'autre.
7. **Limites.** `applyFilters`/`formatRows` filtrent/affichent uniquement les colonnes déjà projetées (`id`,
   `organizationId`, `name`, `createdAt`) : un filtre sur un champ absent de ces colonnes ne retourne aucune ligne
   (comportement déjà documenté en Phase 8). `getCurrentUser()` ne gère pas le cas où plusieurs organisations
   existent déjà sans qu'aucune identité courante ne soit connue : la première organisation trouvée est utilisée
   silencieusement (cf. décision point 3) plutôt que de demander à l'utilisateur de choisir — acceptable en mode
   local mono-dev (Point 6 du besoin), mais à revisiter si un mode multi-organisations plus strict est demandé plus
   tard.
8. **Risques et découvertes.** Le risque documenté dans la fiche (rétrocompatibilité du fichier de configuration
   générale déjà écrit par Phases 2/3) a été traité : `currentUserId` est un champ racine optionnel sans valeur par
   défaut, absent des fixtures de `config.service.spec.ts` (inchangées) et des configurations par défaut
   (`default.ts`, inchangé) ; les tests existants de configuration restent verts sans modification. Aucun fichier
   des Phases 4/5/6/7/8/9 n'a été modifié au-delà de `config.service.ts`/`schema.ts`/`type.ts` (extension additive
   uniquement) ; `OrganizationRepository`, `UserRepository`, `CreateOrganizationUseCase`, `formatRows`,
   `writeOutput`, `parseFilterOption`, `applyFilters` ont été lus et réutilisés sans modification.

## Revue
**Relecteur :** Claude (subagent reviewer) · **Verdict :** validé

Vérifications réelles effectuées : `npm test` (190/190 verts, aucune modification de `config.service.spec.ts` ni
`default.ts`), `npm run build` (OK), `node dist/index.js user --help` (sous-commandes `add`/`ls|all`/`cat|show`/
`rm|delete` présentes), scénario CLI réel (`org add` → `user add` avec auto-sélection d'organisation unique →
`user ls --format json` → `user cat` par id et par nom → `user rm`), et scénario de persistance de l'identité
courante sur deux processus Node séparés (même `XDG_CONFIG_HOME`/`XDG_DATA_HOME`) : run 1 avec stdin « Maxwell »
affiche le prompt une seule fois et persiste `currentUserId` dans `config.json` ; run 2 avec stdin `/dev/null`
ne redemande rien et retrouve le même utilisateur. Conventions respectées (anglais, JSDoc uniquement, `public`
obligatoire dans les classes, architecture hexagonale : les use cases délèguent au port, les commandes CLI ne
contiennent pas de logique métier). Le champ `currentUserId` est bien optionnel et additif. La décision de créer
automatiquement une organisation « Local » en l'absence de toute organisation est raisonnable et bien
documentée (section 3 du rapport, alternatives explicitées) : cohérente avec le mode standalone du Point 3 de
`exemples/README.md` et nécessaire pour respecter l'exemple du Point 6 (« Who are you ? » sans étape
d'organisation intermédiaire). Le rapport décrit fidèlement le code réel.

| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| info | `src/interfaces/cli/utils/current-user.ts` | Aucune commande métier n'utilise encore `getCurrentUser()` dans ce lot (cohérent avec le périmètre de la fiche). | Aucune ; à suivre dans un lot ultérieur qui en aura besoin. |
