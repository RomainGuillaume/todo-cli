# Rapport — Phase 36 : `tea type` sans sous-commande affiche l'aide

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea type` invoqué sans sous-commande affiche désormais l'aide Commander par défaut, comme `tea
   user`/`tea status`/`tea project`/`tea org`, au lieu de dumper la liste brute des types (`console.log(response.data)`).
2. **Fichiers clés.**
   - `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : suppression de
     `.arguments("[name:string]")` et de l'`.action(...)` résiduel de `ticketTypeCommand`. Rien d'autre modifié ;
     les sous-commandes sont intactes. Les imports restent tous utilisés par les sous-commandes.
   - `src/interfaces/cli/cli.test.ts` : voir « Écart » ci-dessous.
3. **Décisions.** Aucune au-delà de la fiche : aucune logique d'affichage ajoutée, c'est le comportement par défaut
   de Commander pour un groupe sans action.
4. **Écart avec la fiche — test existant adapté.** Le critère « aucun test existant ne casse » n'était pas tenable
   tel quel : `cli.test.ts > initializes and reopens SQLite for type` appelait `tea type` et attendait `"[]"`, soit
   exactement le comportement supprimé (de plus, Commander écrit l'aide sur stderr avec un code de sortie 1, ce qui
   fait échouer `execFileSync`). Le test vise l'ouverture/réouverture de SQLite, pas l'affichage de `tea type` : il
   appelle maintenant `tea type ls` (`toContain("slug")`, l'en-tête étant présent même sur une base vide). L'intention
   du test est préservée ; seule la commande utilisée change. À valider en relecture.
5. **Tests.** `npm test` → 37 fichiers, 327 tests, 327 passants. Aucun nouveau test : le changement est une
   suppression de code et le comportement relève de Commander.
6. **Vérifié.**
   - `npm test` → 327/327.
   - `npm run build` → OK.
   - `node dist/index.js type` → aide de la commande `tea type`, au même format que `node dist/index.js user`.
   - `node dist/index.js type ls` → liste des types inchangée.
   - Sur une base vide et isolée (`/tmp/opencode`, supprimée ensuite) : `type ls` crée et ouvre `tea.db` normalement.
7. **Limites.** Comme pour `tea user`, l'aide affichée sans sous-commande sort avec le code 1 (comportement
   Commander par défaut, voulu par la fiche).
8. **Risques et découvertes.** Un test dépendait indirectement de l'action résiduelle (point 4) ; aucun autre usage
   trouvé.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
