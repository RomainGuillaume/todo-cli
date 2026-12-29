# Rapport — Phase 5 : Entité et persistance Project

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Entité métier `Project` (liée à une `Organization`) et sa persistance SQLite complète (modèle,
   adaptateur, migrations, repository CRUD + gestion des utilisateurs autorisés), sur le même schéma hexagonal que
   `TicketType`/`Organization`/`User`, sans aucune commande CLI. La table de liaison `project_user` a été livrée
   directement dans cette phase (et non décalée en fin de Phase 6) : la table `user` existait déjà au moment du
   développement (migration `20251106_create_user`), donc la coordination entre les deux phases a réussi et le
   risque identifié au ticket et dans l'ADR-0003 ne s'est pas matérialisé.
2. **Fichiers clés.**
   - `src/core/entities/project/project.entity.ts` : `Project = Entity & {organizationId: Id; name: string; slug:
     string}`.
   - `src/core/entities/project/project.query.ts` : `ProjectQuery = Query<Project>`.
   - `src/core/entities/project/create/create-project.entity.ts` : `CreateProject = {organizationId: Id; name:
     string}` (le slug n'est pas fourni en entrée, il est dérivé, comme pour `Organization`).
   - `src/core/entities/project/update/update-project.entity.ts` : `UpdateProject = {name: string}`, même logique
     que `Create` (slug dérivé, organisation non modifiable après création).
   - `src/core/ports/repositories/project.repository.port.ts` : mêmes méthodes CRUD que
     `OrganizationRepositoryPort`/`UserRepositoryPort` (`get`, `find`, `create`, `update`, `delete`), plus
     `addUser(projectId, userId): Promise<void>`, `removeUser(projectId, userId): Promise<void>`,
     `listUsers(projectId): Promise<User[]>` (type `User` importé de la Phase 6).
   - `src/infrastructure/databases/sqlite/models/project/project.model.ts` : `projectTableName = "project"`,
     `ProjectModel`.
   - `src/infrastructure/databases/sqlite/models/project/project-user.model.ts` : `projectUserTableName =
     "project_user"`, `ProjectUserModel` (table de liaison, pas d'entité métier dédiée : pas de `id`/`createdAt
     et updatedAt` d'`Entity`, juste `project_id`, `user_id`, `created_at`, conformément au schéma ADR-0003).
   - `src/infrastructure/databases/sqlite/adaptators/project/project.adaptator.ts` :
     `createProjectToPersistent`/`updateProjectToPersistent` dérivent le slug via `sanitizeString(name)` (même
     utilitaire que Phase 4), `persistentToProject` pour le sens inverse.
   - `src/infrastructure/databases/sqlite/migrations/20251107_create_project.ts` : table `project(id,
     organization_id INTEGER NOT NULL FK → organization ON DELETE CASCADE, name, slug, created_at, updated_at,
     UNIQUE(organization_id, slug))` — unicité composite, pas de `UNIQUE` global sur `slug` seul.
   - `src/infrastructure/databases/sqlite/migrations/20251108_create_project_user.ts` : table `project_user
     (project_id FK → project ON DELETE CASCADE, user_id FK → user ON DELETE CASCADE, created_at, PRIMARY
     KEY(project_id, user_id))`.
   - `src/infrastructure/databases/sqlite/db-sqlite-client.ts` : les deux migrations ajoutées au registre statique
     `MIGRATIONS`, dans l'ordre organization → user → project → project_user (respect des dépendances FK).
   - `src/infrastructure/databases/sqlite/repositories/project.repository.ts` : `ProjectRepository` (`get`,
     `findOne`, `find`, `create`, `update`, `delete`, `addUser`, `removeUser`, `listUsers`), structure et logs
     identiques à `OrganizationRepository`/`UserRepository`. `listUsers` fait une jointure SQL `project_user ⋈
     user` et réutilise `persistentToUser` (adaptateur de la Phase 6) pour rester cohérent avec le mapping déjà
     défini, plutôt que de dupliquer la logique de conversion.
   - `src/infrastructure/databases/sqlite/repositories/project.repository.test.ts` : mêmes describe/it que
     `organization.repository.test.ts`/`user.repository.test.ts` (mocks du db client et du logger) pour le CRUD,
     plus des tests mockés pour `addUser`/`removeUser`/`listUsers`, plus deux sections d'intégration réelle sur
     SQLite en mémoire (`DbSqliteClient` avec `:memory:`) : une pour `organization_id` inexistante / unicité
     composite du `slug` / cascade de suppression, une pour `project_user` (autorisation/listing/révocation, FK
     utilisateur inexistant, cascades à la suppression du projet et à la suppression de l'utilisateur).
3. **Décisions.**
   - Pas de `validator.port.ts` créé (conforme à la consigne, cohérent avec les Phases 4/6).
   - `project_user` n'a pas de type d'entité métier dédié dans `src/core/entities/` : c'est une pure table de
     liaison exposée uniquement via les trois méthodes du port (`addUser`/`removeUser`/`listUsers`), jamais comme
     ressource CRUD autonome — cohérent avec l'ADR-0003 qui ne lui attribue pas de notion de rôle/permission.
   - `listUsers` retourne `User[]` (type de la Phase 6) directement, sans nouveau DTO : le ticket autorisait
     explicitement à « adapter les types de retour si besoin », mais `User[]` suffisait sans adaptation.
   - Timestamps des migrations : `20251107_create_project` et `20251108_create_project_user`, strictement après
     `20251106_create_user`, dans l'ordre demandé par le ticket.
4. **Écart avec la fiche.** Aucun. Le risque documenté dans la fiche (devoir décaler `project_user` en fin de
   Phase 6) ne s'est pas produit : la table `user` était déjà livrée, donc `project_user` a pu être créée
   directement ici, comme l'alternative privilégiée par le ticket.
5. **Tests.** `npm test` → 15 fichiers, 184 tests (155 existants + 29 nouveaux pour `ProjectRepository`), tous
   verts. Tests d'intégration réels sur SQLite en mémoire couvrant : rejet d'une `organization_id` inexistante
   (`FOREIGN KEY constraint failed`), rejet d'un `slug` dupliqué dans la même organisation (`UNIQUE constraint
   failed`), acceptation du même `slug` dans deux organisations différentes, cycle CRUD complet, cascade de
   suppression projet→organisation, et pour `project_user` : autorisation/listing/révocation d'utilisateurs,
   rejet d'un `user_id` inexistant, cascade à la suppression du projet et à la suppression de l'utilisateur.
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (184 passed, dont les 29 tests `project.repository.test.ts`).
   - `npm run build` → OK, aucune erreur TypeScript.
7. **Limites.** Aucune commande CLI `todo project` n'a été ajoutée (hors périmètre, Phase 9). Aucune notion de
   rôle/permission fine sur `project_user` (hors périmètre du lot, cf. ADR-0003).
8. **Risques et découvertes.** Aucun nouveau risque identifié. Le pragma `PRAGMA foreign_keys = ON` activé en
   Phase 6 sur chaque connexion du pool a bien permis de vérifier par des tests d'intégration réels les deux FK de
   `project` et les deux FK de `project_user`.

## Revue
**Relecteur :** claude-sonnet-5 · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| — | — | Aucune anomalie : code conforme au périmètre, aux conventions (anglais, `public`, JSDoc uniquement) et à l'ADR-0003 ; critères d'acceptation vérifiés par des tests d'intégration réels (FK organisation, unicité composite du slug, `addUser`/`removeUser`/`listUsers` avec cascades) ; `npm test` (190 tests) et `npm run build` passent. | — |
