# Rapport — Phase 16 : Commandes CLI Status

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `todo status add/ls/cat/rm` (alias `all`/`list`, `show`/`detail`, `delete`/`erase`), même modèle
   que `todo type` (Phases 13-14) : formats `table`/`json`/`markdown`/`md`, `--output`, `--filter` (`ls`),
   désambiguïsation `--organization`/`--project` (`cat`/`rm`), garde-fou de suppression en no-op documenté (table
   `ticket` pas encore livrée, Phase 17).
2. **Fichiers clés.**
   - `src/core/ports/use-cases/status/create-status.interface.ts`,
     `src/application/use-cases/status/create-status.use-case.ts` : `CreateStatusUseCase`, délègue à
     `StatusRepositoryPort.create()` (même style que `CreateOrganizationUseCase`/`CreateProjectUseCase`).
   - `src/interfaces/cli/commands/status/status.command.ts` (nouveau) : `statusCommand` (nom `status`), quatre
     sous-commandes. `add` prompte le rattachement (`promptForScope`, Phase 13), puis l'icône et le nom.
   - `src/interfaces/cli/index.ts` : enregistrement de `statusCommand`.
3. **Décisions.** Aucune décision nouvelle : réutilisation directe de `promptForScope` (Phase 13) et de la
   structure `ls`/`cat`/`rm` de `ticket-type.command.ts` (Phase 14), adaptée aux colonnes `icon`/`slug`/`name` de
   `Status` (pas de colonne `fields`, propre à `TicketType`).
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 20 fichiers, 233 tests, tous verts (aucun nouveau test unitaire : comme pour
   `organization`/`project`/`ticket-type`, aucune commande CLI n'a de fichier de test dédié dans ce code, la
   vérification passe par la build + les tests du repository sous-jacent, déjà couverts Phase 15 — et par la
   vérification manuelle ci-dessous).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (233 passed).
   - `npm run build` → OK.
   - `node dist/index.js status --help` → affiche bien `add`, `ls|all`, `cat|show`, `rm|delete`.
   - Sur le binaire buildé, contre une vraie base SQLite fichier, après amorçage direct via les repositories
     (organisation + deux status) : `status ls` (table) et `status ls --format json` affichent bien `icon slug
     name createdAt` ; `status cat done --format json` affiche le détail avec `scope: "organization:acme"` ;
     `status cat missing` → `Error: no status found with slug "missing"`, code 1 ; `status rm in-progress` (aucun
     ticket lié, garde-fou no-op) → `✔ - Status "in-progress" removed`, confirmé disparu de `status ls` ensuite.
7. **Limites.** Flux interactif `status add` non testé par pipe stdin, même limitation documentée au rapport
   Phase 13 (mélange `select`/`input` dans un pipe non-TTY) ; vérifié par lecture de code (réutilisation exacte de
   `promptForScope`, déjà exercé en Phase 13) plutôt que par exécution automatisée.
8. **Risques et découvertes.** Aucun.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
