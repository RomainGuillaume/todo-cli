# Rapport — Phase 6 : Entité et persistance User

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Entité métier `User` (liée à une `Organization`) et sa persistance SQLite complète (modèle,
   adaptateur, migration, repository CRUD), sur le même schéma hexagonal que `TicketType`/`Organization`, sans
   aucune commande CLI.
2. **Fichiers clés.**
   - `src/core/entities/user/user.entity.ts` : `User = Entity & {organizationId: Id; name: string}`.
   - `src/core/entities/user/user.query.ts` : `UserQuery = Query<User>`.
   - `src/core/entities/user/create/create-user.entity.ts` : `CreateUser = {organizationId: Id; name: string}`.
   - `src/core/entities/user/update/update-user.entity.ts` : `UpdateUser = {name: string}` (l'organisation n'est
     pas modifiable après création, non demandé par le ticket, cohérent avec l'absence de ré-attachement
     d'organisation évoquée nulle part dans l'ADR-0003/le ticket).
   - `src/core/ports/repositories/user.repository.port.ts` : mêmes méthodes que `OrganizationRepositoryPort`
     (`get`, `find`, `create`, `update`, `delete`).
   - `src/infrastructure/databases/sqlite/models/user/user.model.ts` : `userTableName = "user"`, `UserModel`
     (`organization_id` optionnel dans le type persistant, car absent du payload d'update).
   - `src/infrastructure/databases/sqlite/adaptators/user/user.adaptator.ts` :
     `createUserToPersistent`/`updateUserToPersistent`/`persistentToUser`. `updateUserToPersistent` n'inclut
     volontairement pas `organization_id` (seul `name` est modifiable), pour ne pas écraser la colonne avec `NULL`
     lors d'un `UPDATE`.
   - `src/infrastructure/databases/sqlite/migrations/20251106_create_user.ts` : table `user(id, organization_id
     INTEGER NOT NULL, name, created_at, updated_at)` avec `FOREIGN KEY (organization_id) REFERENCES
     organization(id) ON DELETE CASCADE ON UPDATE CASCADE`, timestamp choisi strictement après
     `20251105_create_organization`.
   - `src/infrastructure/databases/sqlite/db-sqlite-client.ts` : migration `20251106_create_user` ajoutée au
     registre statique `MIGRATIONS` (import + entrée), après `20251105_create_organization` (ordre respecté,
     la table `user` dépend de `organization` par FK).
   - `src/infrastructure/databases/sqlite/repositories/user.repository.ts` : `UserRepository` (`get`, `findOne`,
     `find`, `create`, `update`, `delete`), structure et logs identiques à `OrganizationRepository`.
   - `src/infrastructure/databases/sqlite/repositories/user.repository.test.ts` : mêmes describe/it que
     `organization.repository.test.ts` (mocks du db client et du logger), plus une section d'intégration réelle
     sur SQLite en mémoire (`DbSqliteClient` avec `:memory:`) couvrant le cycle CRUD complet, le rejet d'une
     création avec une `organization_id` inexistante (contrainte `FOREIGN KEY`), et la suppression en cascade
     d'un utilisateur quand son organisation est supprimée.
3. **Décisions.**
   - Pas de `validator.port.ts` créé (conforme à la consigne : pattern mort non reproduit).
   - **Changement partagé** : `db-sqlite-client.ts` n'activait nulle part explicitement `PRAGMA foreign_keys =
     ON`. Vérification faite : `better-sqlite3` est compilé avec `SQLITE_DEFAULT_FOREIGN_KEYS=1`
     (`node_modules/better-sqlite3/deps/defines.gypi:14`), donc l'enforcement des contraintes `FOREIGN KEY` est
     déjà actif par défaut sur chaque connexion, y compris pour la FK déjà présente depuis la Phase 1 sur
     `ticket_field.ticket_type_id`. Le critère d'acceptation du ticket (rejet d'une `organization_id`
     inexistante) était donc déjà satisfait sans intervention de ma part. J'ai néanmoins ajouté un hook
     `pool.afterCreate` dans `_buildKnex()`, qui active explicitement ce pragma sur chaque connexion créée par
     le pool, par précaution défensive (ne pas dépendre silencieusement d'un détail de compilation non
     documenté du driver `better-sqlite3`, qui pourrait changer dans une future version). Ce n'est pas une
     correction d'un comportement cassé : retirer ce hook puis relancer `user.repository.test.ts` fait toujours
     passer les 3 tests d'intégration FK (rejet FK invalide, CRUD complet, cascade delete), confirmant que les
     FK étaient déjà appliquées sans lui. Aucune régression constatée sur les tests existants, avec ou sans le
     hook.
   - `UserModel.organization_id` est typé optionnel (`number | null | undefined`) uniquement pour permettre à
     `updateUserToPersistent` de ne pas le renseigner (contrairement à `create`), suivant le même principe que
     Phase 4 où seuls les champs réellement modifiables apparaissent dans le payload persistant d'update.
   - Table `project_user` **non créée** dans ce ticket, conformément aux instructions explicites (prise en
     charge par l'agent de la Phase 5, qui s'appuie sur la table `user` livrée ici).
4. **Écart avec la fiche.** Aucun écart de périmètre. Seul ajout non listé explicitement dans les tâches : le
   hook `pool.afterCreate` activant explicitement `PRAGMA foreign_keys = ON` (mesure défensive, non requise
   pour satisfaire le critère d'acceptation « Un utilisateur est toujours créé avec une organisation existante
   (erreur sinon) » puisque `better-sqlite3` l'appliquait déjà par défaut ; documenté ci-dessus).
5. **Tests.** `npm test` → 14 fichiers, 155 tests (138 existants + 17 nouveaux pour `UserRepository`), tous verts.
   Les tests d'intégration réels sur SQLite en mémoire couvrent : rejet de la FK invalide (`FOREIGN KEY
   constraint failed`), cycle CRUD complet avec une organisation existante, et suppression en cascade.
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (155 passed, dont les 17 tests `user.repository.test.ts`).
   - `npm run build` → OK, aucune erreur TypeScript.
7. **Limites.** Aucune commande CLI `todo user` n'a été ajoutée (hors périmètre, Phase 10). Aucune identité
   courante simplifiée (hors périmètre, Phase 10). Pas de champ d'authentification (mot de passe/token),
   conformément à la contrainte du ticket. Table `project_user` non créée (Phase 5).
8. **Risques et découvertes.** Les FK étaient déjà appliquées par défaut sur toute connexion `better-sqlite3`
   (compilation `SQLITE_DEFAULT_FOREIGN_KEYS=1`), y compris pour `ticket_field.ticket_type_id` qui était donc
   déjà enforcée avant ce ticket, contrairement à ce qu'une première version de ce rapport affirmait à tort. Le
   hook `pool.afterCreate` ajouté ne change donc pas de comportement observable ; il documente et sécurise
   explicitement cette garantie au cas où elle dépendrait d'un détail de build non garanti par la documentation
   officielle du driver. Aucun test existant n'a été impacté par ce changement.

## Revue
**Relecteur :** Claude (session de relecture) · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| Corrigée | rapport §3, §4, §8 | Anomalie précédente corrigée : le rapport (§3, §4, §8) affirme désormais correctement que `better-sqlite3` est compilé avec `SQLITE_DEFAULT_FOREIGN_KEYS=1` (`node_modules/better-sqlite3/deps/defines.gypi:14`), que les FK étaient déjà appliquées par défaut (y compris pour `ticket_field.ticket_type_id`, avant ce ticket), et que le hook `pool.afterCreate` est une mesure défensive/explicite et non une correction d'un comportement cassé. Narration vérifiée cohérente avec le constat empirique (retrait du hook → tests FK toujours verts). | Aucune. |

Revue complète : entité `User`, port, modèle, adaptateur, migration `create_user`, `UserRepository` et ses tests conformes aux conventions (anglais, JSDoc, `public`, schéma hexagonal identique à `Organization`). Critères d'acceptation vérifiés par un test d'intégration SQLite réel (rejet FK invalide, CRUD complet, cascade delete). `npm test` (190/190) et `npm run build` passent. Code de production inchangé depuis le premier passage (seul le texte du rapport a été corrigé, conformément à la demande).
