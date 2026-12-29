# Rapport — Phase 11 : Assistant `todo init`

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Commande `tea init` (marquée `withoutDatabase`, cf. Phase 3) qui exécute un assistant interactif :
   choix du template d'organisation (`solo`/`solo-multi`/`solo-remote`, ADR-0004) via `select`, puis choix de la
   base de données (SQLite/PostgreSQL) via `select` avec PostgreSQL toujours sélectionnable, puis résolution des
   identités (organisation/utilisateur fixes ou demandées selon le template, projet(s) unique dérivé du dépôt
   courant ou multiples déclarés explicitement). La configuration résultante est persistée au bon niveau
   (`.tea.json` du dépôt pour `solo`, configuration générale `~/.config/tea/config.json` pour `solo-multi`/
   `solo-remote`, cf. ADR-0004), puis l'organisation, l'utilisateur et le(s) projet(s) sont créés via
   `ApplyOrganizationTemplateUseCase`. Le hook `installDbReadyHook` (Phase 3) détecte désormais l'absence de toute
   configuration avant de charger la configuration par défaut en silence : il affiche l'avertissement
   `WARNING: there is no configuration found here!`, demande `Would you want to initialize a new project? [Y/n]`,
   et en cas de réponse positive réutilise exactement le même assistant (`runInitWizard`, exporté par
   `init.command.ts` et importé par le hook) avant de poursuivre la commande demandée initialement ; en cas de
   réponse négative, la commande est interrompue par une exception explicite (message clair, remonté par le
   `catch` déjà présent dans `src/bin/tea.ts`). `tea init` relancé alors qu'une configuration existe déjà (projet
   ou générale) demande confirmation avant de relancer l'assistant, sans jamais écraser silencieusement.
2. **Fichiers clés.**
   - `src/infrastructure/adapters/config/config.service.ts` : `_resolveProjectConfigPath` devient publique
     (`getProjectConfigPath()`), pour être réutilisable hors de la classe (détection + assistant) ; `save()` est
     refactorée pour déléguer à une méthode privée `_persist(configPath, partial)`, et une nouvelle méthode
     publique `saveProject(partial)` l'utilise pour écrire dans le fichier de config **projet** au lieu du fichier
     général — même validation et même logique de fusion que `save()`, seule la cible change.
   - `src/interfaces/cli/utils/config-detection.ts` (nouveau, testé) : `hasExistingConfiguration(configService)`,
     réutilisée par le hook et par `init.command.ts`, conformément à la consigne de factorisation de la fiche.
   - `src/application/use-cases/init/organization-template.enum.ts`, `config-scope.enum.ts`,
     `organization-templates.ts` (nouveaux) : catalogue en dur des 3 templates d'organisation (ADR-0004) —
     identités fixes ou à demander, projet unique ou multiples, portée de la configuration (projet/générale),
     client BDD suggéré par défaut.
   - `src/core/entities/init/apply-organization-template.entity.ts`,
     `src/core/ports/use-cases/init/apply-organization-template.interface.ts`,
     `src/application/use-cases/init/apply-organization-template.use-case.ts` (nouveaux, testés) :
     `ApplyOrganizationTemplateUseCase`, agnostique du template (ne reçoit que les noms déjà résolus), délègue à
     `CreateOrganizationUseCase`/`CreateUserUseCase`/`CreateProjectUseCase` (Phases 8/9/10) — aucune duplication de
     logique métier.
   - `src/interfaces/cli/commands/init/init.command.ts` (nouveau) : prompts (`@inquirer/prompts`), orchestration
     de l'assistant (`runInitWizard`, exportée) et commande `initCommand` elle-même.
   - `src/interfaces/cli/hooks/db-ready.hook.ts` : intégration de la détection + de l'avertissement/prompt +
     réutilisation de `runInitWizard`.
   - `src/interfaces/cli/index.ts` : enregistrement de `initCommand`.
   - `src/interfaces/cli/cli.test.ts` : le test préexistant `"initializes and reopens SQLite for type"` lançait
     `tea type` sans aucune configuration ; avec le nouveau comportement du hook, cela déclencherait désormais
     l'assistant interactif (bloquant en environnement non interactif). Le test a été corrigé a minima en
     appelant `tea config init` avant `tea type`, pour retrouver le comportement testé (démarrage silencieux sur
     configuration par défaut) sans toucher aux assertions existantes. Ajout d'un test `"registers the init
     command"` (`tea init --help`) couvrant la tâche 5 de la fiche.
3. **Décisions.**
   - **Portée de persistance par template.** La fiche demande « crée la configuration (projet et/ou générale
     selon le template) » sans détailler l'association. Décision : `solo` → config **projet** (`.tea.json`), car
     ADR-0004 le décrit comme « lié au repo courant » ; `solo-multi`/`solo-remote` → config **générale**, car ces
     templates couvrent explicitement plusieurs projets/dépôts sur la même machine. Alternative écartée : tout
     mettre en config générale par simplicité — rejetée car `solo` est explicitement repo-scope dans l'ADR.
   - **Les deux questions (template, BDD) sont posées pour tous les templates.** La fiche liste les deux comme
     deux étapes distinctes de l'assistant (pas un choix exclusif par template) ; la colonne « BDD par défaut » de
     l'ADR est utilisée uniquement comme valeur par défaut du `select` (`default: definition.defaultDbClient`),
     jamais comme restriction : l'utilisateur peut toujours choisir l'autre client BDD, conformément à l'exemple
     du Point 2 de `exemples/README.md`.
   - **Aucun garde-fou supplémentaire sur le choix PostgreSQL.** Conformément à la fiche (« l'erreur... apparaîtra
     plus tard à l'usage, pas au moment du choix »), le choix PostgreSQL est accepté sans blocage ; la
     configuration est persistée, puis la tentative de construction du client BDD pour créer les entités échoue
     avec l'`UnknownException` déjà existante (`buildDbClient`, Lot 5 non livré) — comportement volontaire, pas
     une régression à corriger ici.
   - **Abandon de l'assistant depuis le hook = exception, pas `process.exit`.** Pour rester cohérent avec le seul
     point de sortie déjà existant (`src/bin/tea.ts` intercepte toute erreur, affiche son message, positionne
     `exitCode = 1`), le refus (`n`) lève une `Error` au lieu d'appeler `process.exit()` (sans précédent dans la
     base de code) : un hook qui se contente de `return` laisserait Commander exécuter l'action suivante, ce qui
     ne respecte pas « interrompt la commande » de la fiche.
   - **`ApplyOrganizationTemplateUseCase` ne connaît pas les templates.** Le use case ne reçoit que des noms déjà
     résolus (organisation, utilisateur, liste de projets) : la correspondance template → noms fixes/demandés
     vit dans la commande CLI (I/O) via le catalogue `ORGANIZATION_TEMPLATES` (données, pas du métier). Cela
     respecte « les commandes du cli n'ont pas de métier » tout en évitant de faire porter au use case une
     connaissance de la présentation (quelles questions poser).
4. **Écart avec la fiche.** Aucun. Hors périmètre respecté : aucun déploiement du mode entreprise (4ᵉ scénario)
   n'a été ajouté comme template `init`.
5. **Tests.** `npm test` → 19 fichiers, 199 tests, tous verts (aucune régression sur les suites des Lots 1/2,
   notamment `config.service.spec.ts` inchangé). Nouveaux tests unitaires : `config-detection.test.ts` (détection
   réutilisable, tâche 1 de la fiche) et `apply-organization-template.use-case.test.ts` (création
   organisation/utilisateur/projets, use case réutilisable). Conformément à la fiche, l'intégration dans le hook
   (tâche 3) et l'application des templates via l'assistant complet (tâches 2/4) sont couvertes par vérification
   manuelle (point 6), pas par des tests automatisés : simuler des prompts `select`/`confirm` d'`@inquirer/prompts`
   nécessite un vrai pseudo-terminal (voir point 6), ce qui dépasserait le cadre d'un test unitaire/CI pour ce
   ticket.
6. **Vérifié.**
   - `npm test` → OK (199 passed, 19 fichiers, aucun échec).
   - `npm run build` → OK (`tsc` puis post-build, aucune erreur de compilation).
   - `node dist/index.js init --help` → affiche la description et les options de la commande.
   - Vérification manuelle réelle (pseudo-terminal Python `pty`, car `@inquirer/prompts` nécessite un vrai TTY
     pour les prompts `select`/`confirm`, non simulable par simple redirection de stdin), dans des répertoires
     temporaires `XDG_CONFIG_HOME`/`XDG_DATA_HOME` dédiés (nettoyés en fin de vérification) :
     - `tea init` en l'absence de toute configuration, template `solo`, BDD SQLite (chemin par défaut
       `.tea/tea.db` accepté) → `.tea.json` créé dans le dépôt avec `currentUserId` et `ticketTypeTemplate` ;
       `org ls`/`project ls`/`user ls` confirment la création d'une organisation `local`, d'un utilisateur `you`
       et d'un projet nommé d'après le dossier courant.
     - Commande quelconque (`org ls`) sans configuration → avertissement affiché, prompt `Would you want to
       initialize a new project? [Y/n]` (réponse par défaut `Y`) → assistant identique à `tea init` exécuté, puis
       `org ls` s'exécute normalement ensuite et affiche l'organisation nouvellement créée (comportement conforme
       à l'exemple du Point 2 de `exemples/README.md`).
     - Même scénario avec réponse `n` → message clair `Aborted: a configuration is required to run this command.`,
       code de sortie non nul, aucune configuration créée.
     - `tea init` relancé sur un répertoire où une configuration existe déjà → prompt de confirmation ; réponse
       `n` → `Aborted: existing configuration left untouched.`, rien n'est modifié.
     - Template `solo-multi` → organisation `local` et utilisateur `you` fixes (non demandés), deux projets
       déclarés explicitement (« alpha », « beta ») créés et liés à la même organisation, configuration écrite
       dans le fichier général (`$XDG_CONFIG_HOME/tea/config.json`), aucun `.tea.json` créé dans le dépôt.
7. **Limites.** Le choix PostgreSQL dans l'assistant reste fonctionnellement incomplet tant que le Lot 5 n'est pas
   livré (dette documentée, cf. ADR-0004 et fiche). Le template `solo-remote` ne configure pas de véritable client
   API distant (hors périmètre de ce lot, seul le choix du client BDD PostgreSQL est proposé) : son comportement
   réel est aujourd'hui identique à `solo-multi` côté CLI local, la distinction portant uniquement sur les noms
   demandés plutôt que fixes et sur la BDD suggérée par défaut.
8. **Risques et découvertes.** Aucune régression sur les Lots 1/2 : les seules modifications de fichiers
   préexistants sont additives (`config.service.ts`, `schema.ts`, `type.ts`, `db-ready.hook.ts`, `index.ts`) et un
   seul test préexistant a dû être ajusté (`cli.test.ts`, cf. point 2), documenté explicitement ici car il reflète
   un changement de comportement attendu et demandé par cette fiche (l'absence de configuration n'est plus
   silencieuse).
