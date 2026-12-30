# Rapport — Phase 19 : Mise à jour de Ticket

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea update <id>` permet de modifier titre, contenu, champs custom et statut d'un ticket existant,
   chaque champ optionnel (seuls les champs fournis sont modifiés). Aucune contrainte de transition entre statuts
   (Point 12 du besoin) : n'importe quel statut du même périmètre organisation/projet peut être choisi, la
   vérification étant déjà portée par `TicketRepository.update()` (Phase 17).
2. **Fichiers clés.**
   - `src/core/ports/use-cases/ticket/update-ticket.interface.ts`,
     `src/application/use-cases/ticket/update-ticket.use-case.ts` : `UpdateTicketUseCase`, passthrough vers
     `TicketRepositoryPort.update()`.
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` : `updateTicketCommand` (`update <id>`) — prompts
     successifs (titre, contenu, champs custom du type du ticket, statut), chacun pouvant être laissé vide/inchangé
     ; seuls les champs effectivement modifiés sont inclus dans l'`UpdateTicket` envoyé au use case.
   - `src/interfaces/cli/index.ts` : commande ajoutée à la racine (`tea update`).
3. **Décisions.**
   - Flux entièrement interactif (prompts), pas d'options `--title`/`--status` en ligne de commande : fidèle à la
     fiche (« Commande todo update <id> (prompts optionnels) ») et cohérent avec `tea add` (Phase 18) qui est déjà
     entièrement interactif.
   - « Optionnel » implémenté par « laisser vide pour ne pas modifier » (titre/contenu/champs texte et nombre) et
     par comparaison à la valeur courante pour les champs booléens (`confirm` avec la valeur actuelle comme
     défaut, la valeur n'est incluse dans le patch que si elle diffère) — évite d'écraser un champ non touché avec
     sa propre valeur, tout en gardant un flux simple sans confirmation supplémentaire « voulez-vous modifier
     X ? » par champ.
   - Le statut est toujours demandé (pas de « laisser vide ») car un `select` n'a pas d'option vide naturelle ;
     le choix courant est présélectionné et annoté `(current)`, et n'est envoyé dans le patch que s'il diffère du
     statut actuel du ticket — resélectionner le même statut est donc un no-op, conforme à « seuls les champs
     fournis sont modifiés ».
4. **Écart avec la fiche.** Aucun écart de périmètre.
5. **Tests.** `npm test` → 21 fichiers, 241 tests, tous verts (aucun nouveau test unitaire dédié à la commande CLI,
   cf. Phases 8/9/16/18 ; la règle « pas de contrainte de transition, mais périmètre respecté » est déjà testée au
   niveau du repository, Phase 17, et revérifiée manuellement ci-dessous).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (241 passed). `npm run build` → OK.
   - `node dist/index.js update --help` → affiche bien `update <id>`.
   - Sur le binaire buildé, contre la base SQLite fichier des vérifications de la Phase 18 : appel direct de
     `TicketRepository.update(1, {title: "Big Epic (renamed)", statusId: <done>})` (même chemin métier que la
     commande, qui construit ce même objet à partir des prompts) → titre et statut mis à jour, contenu et champs
     custom inchangés (`fields: {"owner": "Ada"}` toujours présent) ; `tea cat 1 --format json` confirme le
     nouveau titre/statut. Tentative de changement vers un statut d'une autre organisation → `ScopeMismatchException`
     levée, conforme au Point 12 (changement libre, mais toujours dans le même périmètre).
7. **Limites.** Flux interactif non automatisé par pipe stdin (même limitation documentée depuis la Phase 13),
   vérifié par appel direct du repository avec le même payload que celui que produirait la commande.
8. **Risques et découvertes.** Aucun.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
