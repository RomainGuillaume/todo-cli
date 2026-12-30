# Rapport — Phase 53 : corrections issues de la relecture du lot 6.1

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Les 5 bugs (B1 à B5), les 3 anomalies de style (A1 à A3), le nettoyage (C1 à C3), les tests manquants (T1 à T4)
   et la documentation (E1 à E3) de la fiche. Pour chaque bug, le test a été écrit d'abord et vu échouer pour la bonne raison
   (voir « Tests »). A2 est **appliquée**, pas bloquée.
   - B1 : `tea user rm` refuse l'utilisateur actif (`Error: "<nom>" is the active user and cannot be removed. Run "tea user use <other user>" first.`, code 1, rien n'est supprimé).
   - B2 : `tea type` affichait déjà l'aide (depuis la phase 36) ; seul le test manquait.
   - B3 : les fields d'un type sortent dans l'ordre de déclaration (`orderBy("id", "asc")`) dans `ls`, `cat` et `type cat`.
   - B4 : `|` et `\` sont échappés à l'écriture des cellules Markdown et relus à l'inverse ; l'aller-retour `export --md` → `apply` est un no-op.
   - B5 : un champ qui devient `required` ne remplit que les clés absentes de `fields`, jamais une valeur `null` explicite.
   - A1 : annonce grise `Using project "<slug>" (current preference)` quand le projet vient de la préférence.
   - A2 : la partie `(slug)` des choix `Nom (slug)` et les deux libellés du choix de portée sont en gris.
   - A3 : le test de `grayHint` asserte le littéral `"\u001B[90m(optional)\u001B[39m"`.
   - C1 : import `resolveCurrentProject` retiré de `ticket.command.ts`. C2 : `missing-default-value.exception.ts` supprimé. C3 : vocabulaire « child » retiré (voir Décisions).
   - T1 à T4 : tests CLI pour `user use`, `field`, `relation`, filtrage de `ls`, et constante de délai nommée.
   - E1 : addendum recopié en fin d'ADR-0007. E2 : README. E3 : cases du lot 6.1.

2. **Fichiers clés.**
   - `interfaces/cli/utils/markdown-table.ts` : `escapeTableCell`, `unescapeTableCell`, `splitTableCells` (découpe sur les `|` non échappés) ; `splitRow` s'appuie dessus.
   - `interfaces/cli/utils/output-formatter.ts` (`formatAsMarkdown` échappe), `ticket-markdown.ts` (`splitTableRow` réutilise `splitTableCells`, label et valeur désechappés), `commands/ticket/ticket.command.ts` (`renderTicketMarkdown` échappe type, statut, titre, label et valeur de field, noms d'audit).
   - `commands/user/user.command.ts` (B1), `utils/current-project.ts` (A1), `utils/scope-prompt.ts`, `project.command.ts`, `user.command.ts` (A2).
   - `application/use-cases/ticket-type/update-field-of-ticket-type.use-case.ts` (B5), `infrastructure/databases/sqlite/repositories/ticket-field.repository.ts` (B3).
   - `interfaces/cli/cli.test.ts` : helpers `seedTicketType`, `SeedField`, `COMMAND_TIMEOUT_MS`, tests B1/B2/B3/B4/T1/T2/T3.
   - Docs : `ADR-0007` (addendum), `README.md`, `lots/lot-6-suite-correction.md`, `tickets/phase-53.md`.

3. **Décisions.**
   - B4 : l'échappement est centralisé dans `markdown-table.ts` ; le `replaceAll("|", "\\|")` manuel du titre de relation a été retiré de `renderTicketMarkdown` pour ne pas échapper deux fois.
   - B5 : « absent » se définit comme `computeBroken` le fait (clé absente de `fields`) ; un `null` explicite est une entrée et est conservé.
   - C3 : `childId` → `relatedId` dans `ticket-relation.command.ts`, commentaire « one section per relation name », titre de test « adds, lists and removes a ticket relation ». `childTicketId` et les colonnes `child_ticket_id` sont conservés (D6).
   - T1 à T3 : les types ne se créent qu'en interactif (`type add`, `type field add`) ; `seedTicketType` les crée donc par les repositories dans `tea/tea.db` du dossier isolé du test.
   - A2 : testée au rendu réel dans un pseudo-terminal avant d'être conservée (voir Vérifié).
   - D1 : périmètre limité aux commandes existantes ; rien n'a été ajouté hors fiche.

4. **Écarts avec la fiche.**
   - B2 : le test passait dès son écriture (pas d'échec initial, rien à corriger côté code). Validé par mutation : ajout temporaire d'un `.action()` résiduel sur `ticketTypeCommand`, le test échoue ; fichier restauré ensuite.
   - `cli.test.ts` a été normalisé en CRLF complet (il mélangeait CRLF et LF) ; le diff git reste lisible car git normalise (autocrlf).
   - Un test T2 existant a reçu une assertion en plus sur la colonne `relations` de `ls` (`1 blocks;`, `1 blocks; 1 relates to;`) pour prouver un critère du lot (E3). Cette assertion a passé du premier coup.

5. **Tests.** `npm test` → 50 fichiers, **484 tests**, tous passants (baseline 459 : +25). Les 25 tests ajoutés : B1 1, B2 1, B3 2, B4 8, B5 1, A1 5, T1 3, T2 4.
   - **Tests de bugs (nom, échec initial, résultat) :**

   | Bug | Test | Échec initial | Après correction |
   |-----|------|---------------|------------------|
   | B1 | `cli.test.ts` « user rm refuses the active user, then removes it once another user is active (B1) » | `expected "tea user rm Alice" to fail` (la commande réussissait : l'utilisateur actif était supprimé) | passe |
   | B2 | `cli.test.ts` « type without a subcommand prints the help and does not open the database (B2) » | aucun : passait avant correction (test manquant uniquement) ; mutation : échoue avec un `.action()` résiduel | passe |
   | B3 | `ticket-field.repository.test.ts` « returns the fields in declaration order, not in name order » (SQLite mémoire) | `expected [ 'Points', 'Note', 'Flag' ] to deeply equal [ 'Points', 'Flag', 'Note' ]` | passe |
   | B3 | `cli.test.ts` « lists the fields of a type in declaration order in ls, cat and type cat (B3) » | `expected 'Points: 5; Note: hi; Flag: true;' to be 'Points: 5; Flag: true; Note: hi;'` | passe |
   | B4 | `output-formatter.test.ts` « escapes a pipe so the row keeps exactly one cell per column » | `expected '| 1 | a | b |' to be '| 1 | a \| b |'` | passe |
   | B4 | `markdown-table.test.ts` « keeps an escaped pipe inside its cell », « reads back exactly what formatRows wrote… » | `Expected 2 cell(s) in the data row to match the header, found 3` | passent |
   | B4 | `ticket-markdown.test.ts` « round-trips a title, a field value and a related ticket title holding \`\|\` and \`\\\` » | `expected '\| **Type** …' to contain '\| **Title** \| a \\\| b \\\\ c\\\\ \|'` | passe |
   | B4 | `cli.test.ts` « round-trips a name holding a pipe through org export --md and org apply (B4) » et « round-trips a ticket title holding a pipe through export --md and apply, with no change (B4) » | `expected … to contain 'A \| B'` ; `… to contain '\| **Title** \| left \\\| right \\\\ end \|'` | passent |
   | B5 | `update-field-of-ticket-type.use-case.test.ts` « keeps an explicit null value and only fills the missing keys when the field becomes required (B5, ADR-0008) » | `expected "spy" to be called 1 times, but got 2 times` | passe |
   | A1 | `current-project.test.ts` « announces, in gray, a project taken from the preference » | `expected "log" to be called 1 times, but got 0 times` | passe (+ 4 tests « announces nothing… », qui passaient déjà) |

   Un test de garde B4 (« still splits on an unescaped pipe that follows an escaped backslash ») passait avant la correction : il protège contre une régression du scanner, pas contre le bug initial.
   - **Tests ajoutés :** T1 (3 tests `user use`), T2 (4 tests `field`/`relation`), T3 (réécriture du test `ls`), A1 (5), B4 (8 : 3 dans `markdown-table`, 2 dans `output-formatter`, 1 dans `ticket-markdown`, 2 dans `cli`), B3 (2), B5 (1), B1 (1), B2 (1).
   - **Tests existants modifiés, et pourquoi :**
     - `ticket-field.repository.test.ts` : titre « …ordered by name… » → « …in declaration order… » et assertion `orderBy("name", "desc")` → `("id", "asc")` : l'ancien test figeait le bug B3.
     - `update-field-of-ticket-type.use-case.test.ts` : « gives the default value to tickets of the type that have no value… » → « …no entry… » ; le ticket `{severity: null}` retiré et le nombre d'appels 2 → 1 : l'ancien test encodait le remplacement du `null`, que B5 interdit.
     - `cli.test.ts` : le test `ls` (« ls no longer fails with several projects… ») est réécrit en test T3 avec trois projets, deux organisations, trois tickets et assertions sur les titres listés ; devenu `async` avec un délai de 60 s. `run` utilise `COMMAND_TIMEOUT_MS = 15_000` (au lieu de 5000, T4).
     - `prompt-style.test.ts` : le test de `grayHint` compare au littéral ANSI (A3) au lieu de `chalk.gray(…)`, qui était tautologique.
     - `ticket.repository.test.ts` : seul le titre change (« child » → « ticket relation », C3).

6. **Vérifié.** Commandes réellement exécutées :
   - `npx tsc --noEmit -p .` → 0 erreur.
   - `npx tsc --noEmit --noUnusedLocals -p .` → plus aucune mention de `resolveCurrentProject`. 5 avertissements subsistent dans des fichiers non touchés par cette phase : `create-ticket-type-with-fields.interface.ts` (`TicketTypeRepositoryPort`), `organization.repository.test.ts` (`seed`), `status.repository.test.ts` (`statusTableName`), `ticket-type.command.ts` (`fields`, `ticketFieldRepository`).
   - `npm test` → 50 fichiers, 484 tests passants (95 s).
   - `npm run build` → OK.
   - `grep -rniE "child" src --include=*.ts`, une fois filtré de `childTicketId|child_ticket_id|node:child_process`, ne renvoie rien. `grep -rn "missing-default-value" src` ne renvoie rien.
   - Manuel dans un dossier jetable (`XDG_*` et `TEA_FILE` isolés, supprimé ensuite) :
     - B1 : `user use Alice` puis `user rm Alice` → message d'erreur nommant `tea user use`, Alice toujours listée ; après `user use Bob`, `user rm Alice` → `User "Alice" removed`.
     - B2 : `tea type` affiche `Usage: tea type [options] [command]`.
     - B3 : `ls --json` → `Points: 5; Flag: true; Note: x | y;` ; ticket sans valeur → `Points: ; Flag: ; Note: ;`.
     - B4 : organisation « A | B » : `org ls --md --output` donne `| 2 | a-b | A \| B | … |` ; `org export a-b --md` puis `org apply` → `change=0`. Ticket au titre `left | right \ end` et au field `x | y` : `export 1 --md` puis `apply` → `change=0`, titre et valeur inchangés en JSON.
     - A1 en pseudo-terminal (`script`, `FORCE_COLOR=1`) : avec préférence, `ESC[90mUsing project "core" (current preference)ESC[39m` avant « Which type of ticket? » ; avec `--project core`, aucune annonce ; sans préférence et avec 2 projets, le prompt « Which project? » sans annonce.
     - A2 en pseudo-terminal : ligne surlignée `ESC[36m❯ Globex ESC[90m(globex)ESC[36mESC[39m`, ligne non surlignée `  Globex ESC[90m(globex)ESC[39m` : le cyan est rétabli puis refermé, le surlignage n'est pas altéré. Sans couleur, le texte reste `Acme (acme)`.
   - E2 : chaque commande citée dans le README a été vérifiée avec `node dist/index.js <cmd> --help` (`config use`, `user use`, `type field add|update|rm`, `field add|rm`, `relation add|rm`, `ls --filter`, `type`, `org`, `project`, `status`).
   - E3 : 15 des 16 cases du lot 6.1 sont cochées. Preuves : C3/grep (relation), `cli.test.ts` T2 et `ls --json` (colonnes `fields`/`relations`), B2 (`type`), `.github/workflows/ci.yml` lu (CI), `cli.test.ts` « persists CLI preferences… » et T3 (`config use`, filtrage), « applies the default output format… » (format par défaut), `current-project.test.ts` (prompt de projet), `audit.test.ts` (créateur/modificateur), T1 (`user use`), `update-field-of-ticket-type.use-case.test.ts` (`field update`), T2 (`broken`, `--filter broken=true`, `field`, `relation`), `ticket-markdown.test.ts` (relations en tableau), `output-formatter.test.ts` (jaune, violet, date), `mutation-result.test.ts` et sorties `change=N` / `add done.` / `update done.` (retour des add/update), A2/A3 (gris).
   - Statut du lot : **non modifié** (décision du lead).

7. **Limites.**
   - Non vérifié : l'exécution du workflow CI sur GitHub (seul le fichier a été lu).
   - Non vérifié : le rendu du contenu d'un ticket « comme du Markdown » (dernière partie d'un critère de livraison) ; la case correspondante du lot reste **décochée**, avec une note.
   - Non vérifié en pseudo-terminal : le prompt de projet de `user.command.ts` (même helper `grayHint` que les autres, compilé et typé).
   - L'annonce A1 est écrite sur la sortie standard avant les questions ; elle apparaît donc aussi quand `tea add` est redirigé.
   - `export --md` ne porte pas l'audit hors ticket (précisé par l'addendum E1, ADR-0006 point 4).
   - Les 5 avertissements `noUnusedLocals` restants sont préexistants et hors périmètre.

8. **Risques et découvertes.**
   - `tea org rm <slug>` supprime en cascade les utilisateurs de l'organisation, y compris l'utilisateur actif ; `currentUserId` pointe alors vers un utilisateur disparu et la création suivante échoue sur `FOREIGN KEY constraint failed`. Observé en test manuel ; le garde-fou de B1 ne couvre que `user rm`. Hors périmètre, non corrigé : à traiter dans une fiche dédiée.
   - Les tests de `cli.test.ts` démarrent un processus tsx par commande : 20 tests en environ 110 s, soit le plus gros du temps de `npm test`.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
