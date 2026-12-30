# Phase 53 — Corrections issues de la relecture du lot 6.1

**Statut :** fait
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** bug
**Niveau :** difficile · **Rapport :** `../reports/phase-53.md`

**Objectif :** corriger les écarts relevés par la relecture de conformité des phases 34 à 52 (écarts à la demande
initiale, défauts de robustesse, tests manquants, code mort, documentation). Aucun nouveau périmètre fonctionnel : tout
ce qui suit est un correctif d'une phase déjà livrée.
**Dépend de :** Phases 34 à 52.

## Contexte à lire
- Rapport de relecture du lot 6.1 (réponse de la session de relecture, non versionnée) : les numéros « M1… m10 »
  ci-dessous y renvoient. Chaque tâche cite la preuve (`fichier:ligne`) mesurée à la relecture, sur le commit `15391cb`.
- `docs/planning/lots/lot-6-suite-correction.md` : demande initiale et critères de livraison.
- `docs/planning/adr/ADR-0007-utilisateur-agissant-et-audit.md` (point 4) et `ADR-0008-...md` (points 2 et 3).
- `src/interfaces/cli/commands/ticket/ticket.command.ts` (branche interactive de `createTicketCommand`, ~l.446-456 ;
  import de `resolveCurrentProject`, l.21 ; commentaire l.216).
- `src/interfaces/cli/utils/current-project.ts` (`resolveCurrentProjectOrPrompt`).
- `src/interfaces/cli/commands/user/user.command.ts` (`rm`, `useUserCommand`, `projectConfigDefinesCurrentUser`).
- `src/infrastructure/databases/sqlite/repositories/ticket-field.repository.ts` (`find()`, l.116 : `orderBy("name", "desc")`).
- `src/interfaces/cli/utils/output-formatter.ts` (`formatAsMarkdown`) et `src/interfaces/cli/utils/markdown-table.ts`
  (`splitRow` : coupe sur chaque `|`, sans gérer `\|`).
- `src/application/use-cases/ticket-type/update-field-of-ticket-type.use-case.ts` et
  `src/core/entities/ticket/ticket-broken.ts`.
- `src/interfaces/cli/commands/ticket-relation/ticket-relation.command.ts` (`childId`).
- `src/interfaces/cli/utils/scope-prompt.ts`, `current-project.ts`, `project.command.ts` (~l.333), `user.command.ts`
  (~l.226) : libellés de choix `Nom (slug)`.
- `README.md`, `src/interfaces/cli/cli.test.ts`, `src/interfaces/cli/utils/prompt-style.test.ts`.

## Contraintes
**Règle de bug (AGENTS.md) :** pour chacune des tâches B1, B2, B3, B4 et B5, écrire d'abord le test qui échoue et
reproduit le défaut, constater l'échec, puis corriger. Le rapport indique pour chacune le nom du test et son échec
initial.

**Décisions du lead (elles ne sont pas à rediscuter dans ce ticket) :**
- D1 — `tea add` interactif : quand le projet vient de la préférence `currentProjectSlug` (ni `--project`, ni choix
  par prompt, ni projet unique implicite), le CLI l'annonce par une ligne grise `Using project "<slug>" (current
  preference)` écrite sur stdout, avant les autres prompts. Pas d'annonce dans les autres cas.
- D2 — Utilisateur actif supprimé : `tea user rm` refuse de supprimer l'utilisateur actif (`currentUserId` résolu
  par `ConfigService`) avec une erreur claire qui indique d'abord `tea user use <autre>`, code de sortie 1, rien
  supprimé. `CliActingUserAdapter` ne change pas (ADR-0007 : pas d'accès base dans l'adaptateur).
- D3 — Audit dans `export --md` : le contrat d'aller-retour (tableau mono-ligne relu par `apply`) prime. L'audit reste
  exporté en JSON seulement pour `type`, `org`, `project`, `status`, `user`. On amende l'ADR-0007 en conséquence
  (tâche E1) au lieu de modifier le format Markdown. Le ticket garde son audit dans `export --md` (inchangé).
- D4 — « Champ manquant » (ADR-0008) = **clé absente** de `ticket.fields`. `computeBroken` reste inchangé ; c'est
  `UpdateFieldOfTicketTypeUseCase` qui s'aligne (une valeur `null` explicite n'est plus remplacée par le défaut).
- D5 — Ordre des champs d'un type = ordre de déclaration (`id` croissant), partout (`ls`, `cat`, `type cat`).
- D6 — `childTicketId` (clé JSON publique des schémas d'input et de la persistance) est conservé : décision de la
  phase 34, non remise en cause. Tout **autre** « child » du code applicatif est renommé.
- D7 — Hors périmètre confirmé (cf. section dédiée) : `config use` masqué par un fichier projet, auto-relation,
  `docs/documentation.md`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| B1 | (M2) `user rm` refuse l'utilisateur actif (D2) | `user.command.ts`, `cli.test.ts` | Test CLI : `user use A`, `user rm A` → code 1, message, A toujours présent ; `user rm B` (non actif) fonctionne ; un `org add` après le refus réussit |
| B2 | (M3) `tea type` sans sous-commande affiche l'aide | `cli.test.ts` | Test CLI : `tea type` → sortie contient `Usage: tea type` et liste les sous-commandes, code non nul, aucune requête en base (pas de `tea.db` créé) |
| B3 | (m1) Ordre de déclaration des champs (D5) | `ticket-field.repository.ts` (+ `.test.ts`), tests dépendant de l'ordre | Test repository : 3 champs créés dans l'ordre `Points, Flag, Note` → `find()` les renvoie dans cet ordre ; test CLI `ls`/`type cat` sur le même ordre |
| B4 | (m2) `\|` dans une cellule de `formatAsMarkdown` : échappé en `\|` ; `splitRow` (`markdown-table.ts`) coupe sur les `\|` non échappés et dé-échappe les cellules | `output-formatter.ts`, `markdown-table.ts` (+ `.test.ts`) | Tests : titre `a \| b` → ligne à N cellules ; aller-retour `org add '{"name":"A \| B"}'` puis `org export --md --output` puis `org apply` sans erreur ni altération du nom ; tableau principal d'un ticket au titre contenant `\|` : `export --md` puis `apply` → `change=0` |
| B5 | (m4) `UpdateFieldOfTicketTypeUseCase` : n'applique le défaut qu'aux tickets dont la **clé est absente** (D4) | `update-field-of-ticket-type.use-case.ts` (+ `.test.ts`) | Test : ticket avec `severity: null` + champ passé `required` avec défaut → valeur `null` conservée ; ticket sans la clé → défaut appliqué |
| A1 | (M1) Annonce du projet pris dans la préférence (D1) | `current-project.ts` ou `ticket.command.ts` (+ `current-project.test.ts`) | Test unitaire : annonce seulement dans le cas « préférence » (pas pour `--project`, prompt, projet unique) ; vérification manuelle en pseudo-terminal |
| A2 | (m5) Griser la partie parenthésée des libellés de choix (`(slug)`, `(usable by …)`) avec `grayHint` | `scope-prompt.ts`, `current-project.ts`, `project.command.ts`, `user.command.ts` | Vérification manuelle en pseudo-terminal avec `FORCE_COLOR=1` : le choix surligné reste lisible (pas de couleur cassée après la partie grise). Si le rendu est mauvais, ne pas modifier et le signaler dans le rapport (statut `bloqué` pour cette seule tâche) |
| A3 | (m5) Test de `grayHint` non tautologique : assertion sur la séquence `ESC[90m` avec `chalk.level = 1` au lieu de `toBe(chalk.gray(...))` | `prompt-style.test.ts` | Test existant réécrit |
| C1 | (m6) Supprimer l'import inutilisé `resolveCurrentProject` | `ticket.command.ts` | `npx tsc --noEmit --noUnusedLocals -p .` ne signale plus ce symbole |
| C2 | (m6) Supprimer `MissingDefaultValueException` (plus levée nulle part) après vérification par `grep` qu'aucun import ne subsiste | `src/core/errors/validation/missing-default-value.exception.ts` | Compilation, tests verts |
| C3 | (m6, D6) Renommer `childId` → `relatedId` (variables, type `ends`), le commentaire « child relation » (l.216) et le titre de test `adds, lists and removes a child ticket relation` | `ticket-relation.command.ts`, `ticket.command.ts`, `ticket.repository.test.ts` | `grep -rniE "child" src --include=*.ts` ne retourne plus que `childTicketId`, `child_ticket_id` (SQL), `node:child_process` |
| T1 | (m8) Tests CLI de `user use` : écriture dans le fichier utilisateur ; écriture dans `TEA_FILE` quand il définit `currentUserId` ; erreur sur nom inconnu / ambigu sans rien persister | `cli.test.ts` | 3 tests avec assertions sur le contenu des fichiers |
| T2 | (m8) Tests CLI de `field add\|rm` et `relation add\|rm` : conversion NUMBER/BOOLEAN, champ inconnu, `broken` passe à `true`/`false`, doublon et absence de relation refusés | `cli.test.ts` ou fichier dédié | Assertions sur le contenu (`cat --json`, code de sortie), pas seulement l'absence d'erreur |
| T3 | (m8) Renforcer le test du filtrage de `ls` (`cli.test.ts:132-150`) : créer des tickets dans 2 projets/2 organisations et asserter **quels tickets** sont listés pour chaque préférence | `cli.test.ts` | Le test échoue si le filtrage par organisation/projet est cassé |
| T4 | Marquer chaque appel `run`/`execFileSync` de `cli.test.ts` avec un timeout cohérent et documenté (les tests de ce fichier durent jusqu'à 14 s) | `cli.test.ts` | `npm test` ne passe pas par un timeout de 5 s par commande sur un runner lent : timeout par appel porté à 15 s |
| E1 | (M4, D3) Addendum à l'ADR-0007 (texte ci-dessous) | `ADR-0007-...md` | Relecture |
| E2 | (m3) Mettre à jour `README.md` : table des commandes (corriger `tea type`, ajouter `config use`, `user use`, `type field add\|update\|rm`, `field add\|rm`, `relation add\|rm`, `--filter "broken=true"`, préférences CLI, audit créé/modifié par, retour `change=N`/bannière) | `README.md` | Relecture : toute commande citée existe (`node dist/index.js <cmd> --help`) |
| E3 | Cocher les critères de livraison du lot 6.1 satisfaits après cette phase, et laisser décochés avec une note ceux qui ne le sont pas ; ne **pas** changer le statut du lot (décision du lead) | `lot-6-suite-correction.md` | Chaque case cochée est prouvée par un test ou une commande citée dans le rapport |

**Texte de l'addendum E1 (à recopier tel quel en fin d'ADR-0007) :**

> ## Addendum (phase 53)
> Le point 4 est précisé : le nom du créateur et du dernier modificateur est affiché par `cat`/`show` pour les six
> modèles, et exporté par `export --json` pour tous. En `export --md`, seul le ticket l'affiche (lignes de métadonnées
> ignorées par `apply`) ; pour `type`, `org`, `project`, `status` et `user`, le Markdown reste un tableau mono-ligne
> strictement égal au schéma d'entrée relu par `apply` (ADR-0006 point 4) et ne porte donc pas l'audit.

## Critères d'acceptation
- [x] `tea user rm` sur l'utilisateur actif échoue avec un message qui nomme `tea user use`, code 1, aucune suppression ; après changement d'utilisateur actif, la suppression réussit.
- [x] `tea type` affiche l'aide, avec un test qui l'asserte.
- [x] Les champs d'un type sortent dans l'ordre de déclaration dans `ls`, `cat` et `type cat`.
- [x] Un `|` dans un titre ou un nom ne décale plus les colonnes d'un `ls --md --output` ni d'un export ; l'aller-retour `export --md` → `apply` d'un titre contenant `|` est un no-op (`change=0`).
- [x] Un champ devenu `required` ne remplace plus une valeur `null` explicite ; il remplit seulement les clés absentes.
- [x] `tea add` interactif avec une préférence de projet annonce `Using project "<slug>" (current preference)` en gris, et n'annonce rien dans les autres cas.
- [x] Les libellés de choix `Nom (slug)` ont leur partie parenthésée en gris, sans altérer le choix surligné (ou la tâche A2 est explicitement signalée `bloquée` dans le rapport).
- [x] `npx tsc --noEmit --noUnusedLocals -p .` ne signale plus `resolveCurrentProject` ; `MissingDefaultValueException` n'existe plus ; le vocabulaire « child » ne subsiste que pour `childTicketId` et les colonnes SQL.
- [x] Tests CLI ajoutés pour `user use`, `field`, `relation` et le filtrage de `ls`, avec assertions sur le contenu.
- [x] ADR-0007 porte l'addendum E1 ; `README.md` décrit les commandes du lot 6.1 existantes ; les cases du lot 6.1 sont cochées ou annotées.
- [x] `npm test`, `npx tsc --noEmit -p .` et `npm run build` passent ; le nombre de tests augmente (jamais ne diminue).

## Vérification
    npx tsc --noEmit -p .
    npx tsc --noEmit --noUnusedLocals -p .
    npm test
    npm run build
    grep -rniE "child" src --include=*.ts
    # scénario manuel dans un répertoire sous /tmp/opencode, avec XDG_CONFIG_HOME, XDG_DATA_HOME et TEA_FILE isolés,
    # commandes lancées avec </dev/null et timeout, logs filtrés par grep -v '^{"level' :
    node dist/index.js user use <A> && node dist/index.js user rm <A>
    node dist/index.js type
    node dist/index.js org add '{"name":"A | B"}' && node dist/index.js org export a-b --md --output /tmp/opencode/x/o.md && node dist/index.js org apply /tmp/opencode/x/o.md
    (sleep 2; printf '\r') | timeout 20 script -qec "node dist/index.js add" /dev/null | cat -v

## Hors périmètre
- `config use` écrit seulement dans le fichier utilisateur : un fichier projet (`teapot.json`) définissant la même
  clé la masque (piège connu, phases 38/45) — à traiter dans un lot dédié.
- `tea user use` écrit dans `teapot.json` quand il définit `currentUserId` (phase 45, décision conservée) : seul un
  test est ajouté (T1).
- Relation d'un ticket vers lui-même : acceptée (décision de la phase 25).
- `updatedBy` remis à `null` quand aucun utilisateur n'est actif (ADR-0007 point 3, conservé) et relecture de la
  config à chaque écriture (coût non mesuré).
- `docs/documentation.md` : obsolète bien avant ce lot (`todo-cli`, Deno) ; sa réécriture est un ticket à part. Cette
  phase ne le touche pas.
- Variables inutilisées antérieures au lot (`ticket-type.command.ts` ~l.446 et ~l.1014,
  `create-ticket-type-with-fields.interface.ts`).
- `export --md` sur la sortie standard rendu en tableaux stylés (phases 24 et 26) : comportement existant.
- Le test d'intégration PostgreSQL (`db-postgres-client.test.ts`) lance un conteneur Docker, donc s'exécute aussi
  en CI : à arbitrer par le lead (gate par variable d'environnement) dans un autre ticket, la demande étant « TU
  uniquement ».
- Toute modification de `computeBroken`, des migrations ou du schéma SQL.

## Risques
- Ticket plus large que la norme (~20 fichiers, la règle des workflow-templates est de moins de 15). Si le
  développeur le juge ingérable, il s'arrête après les tâches de la section « bug » (B1 à B5) et « A », passe le
  ticket en `bloqué` avec la liste des tâches non faites, **sans** découper lui-même : le lead scindera.
- B3 (ordre des champs) peut casser des tests qui supposent l'ordre actuel (`name` décroissant) : les corriger
  est attendu, mais chaque test modifié est listé dans le rapport avec la raison.
- B4 : `markdown-table.ts` est partagé par tous les `apply` Markdown ; les tests existants doivent rester verts et
  un titre/nom contenant `\` doit être couvert.
- A2 : Inquirer met le message entier en gras et colore le choix surligné ; imbriquer du gris peut réinitialiser la
  couleur du choix. D'où la vérification manuelle imposée et la porte de sortie `bloqué` limitée à cette tâche.
- B1 : si `currentUserId` est défini dans `teapot.json` et dans le fichier utilisateur, c'est la valeur résolue par
  `ConfigService.load()` qui fait foi (celle que lit `CliActingUserAdapter`).

## Questions / blocage
Aucun.
