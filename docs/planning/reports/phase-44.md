# Rapport — Phase 44 : audit créé/modifié par (`status`, `organization`, `project`, `user`)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `Status`, `Organization`, `Project` et `User` portent `createdByUserId`/`updatedByUserId`
   (nullables), posés via `ActingUserPort` dans `create()`/`update()` des 4 repositories, et affichés (nom résolu,
   vide si inconnu) par `cat` et `export`. Même mécanique que la Phase 43.
2. **Fichiers clés.**
   - Migrations `20270107_add_audit_to_status_organization_project_user.ts` (SQLite **et** PostgreSQL, enregistrées
     dans `db-sqlite-client.ts`/`db-postgres-client.ts`) : 2 colonnes nullables par table, `REFERENCES user(id) ON
     DELETE SET NULL ON UPDATE CASCADE`, idempotentes.
   - 4 `*.entity.ts` (champs ajoutés directement, `Entity` inchangé), `update-status.entity.ts` (champs exclus de
     l'`Omit`), 4 modèles et 4 adaptateurs SQLite (`actingUserId` optionnel).
   - 4 repositories : 3e paramètre de constructeur `ActingUserPort` (obligatoire) ; tous les call-sites passent
     `new CliActingUserAdapter()`.
   - `interfaces/cli/utils/audit.ts` : ajout de `AUDIT_DETAIL_COLUMNS`, `toAuditCells`, `toAuditJson`.
   - `organization`/`project`/`status`/`user` `.command.ts` : affichage.
3. **Décisions.**
   - `cat` : colonnes `createdBy`, `updatedAt`, `updatedBy` ajoutées après `createdAt` (existant), pour les 4
     commandes ; `ls` inchangé (conforme à la fiche).
   - `export --json` : clés `createdAt`, `createdBy`, `updatedAt`, `updatedBy` (`null` si inconnu). `apply` les
     ignore (schémas non stricts) : round-trip vérifié pour les 4 modèles.
   - `null` ou utilisateur supprimé → cellule vide (`null` en JSON), comme en Phase 43.
4. **Écarts avec la fiche (à valider en relecture).**
   - `export --md` n'affiche pas l'audit pour les 4 modèles : son tableau mono-ligne doit correspondre exactement
     aux colonnes du schéma d'entrée (`markdownTableToObject`) ; en ajouter casserait `apply` (même choix qu'en
     Phase 43 pour `type`). L'audit n'est exporté qu'en JSON.
   - La table `user` référence elle-même `user(id)` : le premier utilisateur créé, ou tout utilisateur créé sans
     `currentUserId`, a un créateur `null`.
   - Ticket large : ~35 fichiers touchés, dont l'essentiel en tests (fixtures d'entités et constructeurs).
5. **Tests.** `npm test` → 42 fichiers, 400 tests, tous passants (avant : 390). Nouveaux : pour chacun des 4
   repositories, audit posé à la création / seul `updatedBy` réécrit à la mise à jour / `null` sans utilisateur
   (base SQLite en mémoire) ; `toAuditCells`/`toAuditJson`.
6. **Vérifié.** `npm run build` passe. Manuel sur base temporaire : lignes créées sans utilisateur agissant → cellules
   vides ; entités créées par Alice puis modifiées par Bob (via `apply`) → `createdBy` Alice, `updatedBy` Bob dans
   `org cat`, `user cat`, `project cat`, `status cat` et dans `export --json` ; `export` (JSON et Markdown) puis
   `apply` OK. Migration SQLite : `up` idempotente et `down` vérifiés sur base en mémoire avec FK activées.
7. **Limites.** Migration PostgreSQL non exécutée (pas de serveur disponible) ; elle suit le modèle de la Phase 43
   (`columnExists`, noms de table entre guillemets, car `user` est un mot réservé).
8. **Risques et découvertes.** Les commandes d'écriture ne sont auditées que lorsque `currentUserId` est défini ; la
   commande de changement d'utilisateur actif est la Phase 45.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
