# Rapport — Phase 21 : Renommage du fichier de config projet `.tea.json` → `teapot.json`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Le fichier de config projet s'appelle désormais `teapot.json` (plus un dotfile) à la racine du
   repo. `getProjectConfigPath()` retourne `<cwd>/teapot.json` par défaut ; `TEA_FILE` continue de surcharger le
   chemin complet, comportement inchangé. Rien d'autre n'a été touché (commande `tea`, préfixe `TEA_*`, dossiers
   `~/.config/tea`/`~/.local/share/tea`).
2. **Fichiers clés.**
   - `src/infrastructure/adapters/config/config.service.ts` : `getProjectConfigPath()` construit désormais
     `./teapot.json` (au lieu de `./.tea.json`), commentaires mis à jour.
   - `src/infrastructure/adapters/config/config.service.spec.ts` : chemin de test `PROJECT_PATH` et libellés de
     tests mis à jour sur `teapot.json`.
   - `src/application/use-cases/init/config-scope.enum.ts` : commentaire d'exemple mis à jour.
   - `teapot.json` (racine du repo) : fichier de config projet existant renommé via `git mv` depuis `.tea.json`,
     contenu inchangé.
3. **Décisions.** Aucune divergence avec l'addendum ADR-0001 : remplacement net, pas de fallback sur `.tea.json`.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 22 fichiers, 243 tests, 242 passants ; l'unique échec
   (`src/interfaces/cli/cli.test.ts`, « initializes and reopens SQLite for type ») est préexistant et sans lien
   avec ce ticket : reproduit à l'identique sur la base de la branche avant les changements de cette phase
   (`git stash` + `npm test`).
6. **Vérifié.** Commandes lancées :
   - `npm test -- --run src/infrastructure/adapters/config` → 3 fichiers, 54 tests, tous verts.
   - `npm test` → 242/243 (échec préexistant confirmé non lié, voir point 5).
   - `npm run build` → OK, aucune erreur de compilation.
   - `grep -rn "\.tea\.json"` sur le repo : plus aucune occurrence hors ADR (`ADR-0001`, `ADR-0002`) et rapports/
     tickets historiques des phases déjà closes (2, 3, 11, 12), laissés tels quels car ils documentent l'état du
     projet au moment où ils ont été écrits.
7. **Limites.** Aucune.
8. **Risques et découvertes.** Aucun risque rencontré, changement localisé comme anticipé par la fiche.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
