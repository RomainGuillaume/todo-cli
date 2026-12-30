# Rapport — Phase 24 : Rendu markdown stylisé + raccourcis `--json`/`--md`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** L'affichage `--format md`/`markdown` est désormais stylisé dans le terminal (gras, puces, tableau
   coloré) via `marked`/`marked-terminal`, sans changer la structure Markdown brute sous-jacente (nécessaire au
   round-trip `export`/`apply` des phases suivantes). `--json`/`--md` fonctionnent partout où `--format` existait
   déjà (`ls`/`cat` de `ticket`, `ticket-type`, `status`, `organization`, `project`, `user`), et sont rejetés
   explicitement s'ils sont combinés entre eux ou avec `--format`.
2. **Fichiers clés.**
   - `package.json` : ajout des dépendances `marked`/`marked-terminal` (toutes deux ESM, cohérentes avec
     `"type": "module"`).
   - `src/interfaces/cli/utils/output-formatter.ts` (+ `.test.ts`) : `renderForDisplay(content, format)` stylise
     le contenu déjà produit par `formatRows`/`renderTicketMarkdown` **uniquement** pour l'affichage terminal
     (format markdown/md) ; `resolveOutputFormat(options)` résout `--format`/`--json`/`--md` en un seul format
     effectif, erreur explicite si plusieurs sources sont fournies à la fois.
   - `src/interfaces/cli/commands/{organization,project,user,status,ticket-type,ticket}/*.command.ts` : options
     `--json`/`--md` ajoutées sur chaque commande `ls`/`cat` existante, appel à `resolveOutputFormat` avant tout
     traitement, et `console.log(renderForDisplay(content, resolved.format))` au lieu de `console.log(content)`
     pour l'affichage (le chemin `--output` continue d'écrire le contenu brut, structurel).
3. **Décisions.**
   - **Séparation stricte affichage/fichier.** `formatRows`/`renderTicketMarkdown` continuent de produire du
     Markdown brut (inchangé structurellement, testé par aller-retour en Phase 23) ; seul le chemin
     `console.log` passe par `renderForDisplay`. Cela satisfait à la fois le critère d'acceptation (rendu stylisé
     à l'écran) et le risque documenté par la fiche (pas de pollution ANSI dans un fichier `--output`), vérifié
     manuellement (point 6).
   - **`resolveOutputFormat` centralisé plutôt que dupliqué.** Un seul utilitaire partagé résout les trois
     sources (`--format`/`--json`/`--md`) et la détection de conflit, réutilisé à l'identique par les 6 fichiers
     de commande plutôt que de réécrire la logique dans chacun.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 31 fichiers, 294 tests, 293 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. 7 nouveaux tests sur `output-formatter.ts` (`renderForDisplay` laisse `table`/`json` intacts, stylise
   `markdown`/`md` différemment du brut ; `resolveOutputFormat` accepte chaque source seule, rejette toute
   combinaison).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 293/294 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (répertoire temporaire, `XDG_CONFIG_HOME`/`XDG_DATA_HOME` dédiés) :
     `tea org ls --json --md` → erreur claire (« Use only one of --json, --md, not several at once ») ;
     `tea org ls --md` → tableau stylisé (couleurs ANSI, bordures `cli-table3`) au lieu d'un tableau Markdown brut ;
     `tea org cat acme --md --output out.md` puis `cat -A out.md` → contenu strictement brut (`| id | slug | ... |`,
     aucune séquence ANSI), alors que la même commande sans `--output` affiche la version stylisée (séquences
     `\x1b[...m` visibles avec `cat -A`) : confirme le risque documenté par la fiche.
7. **Limites.** Aucune au-delà du périmètre de la fiche (export/apply et le mécanisme de format d'input côté
   mutation restent pour les Phases 25 et suivantes).
8. **Risques et découvertes.** Aucun découvert au-delà du risque déjà anticipé par la fiche (pollution ANSI d'un
   fichier `--output`), explicitement vérifié au point 6.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
