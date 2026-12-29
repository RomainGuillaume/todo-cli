# Phase 5 — Entité et persistance Project

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-5.md`

**Objectif :** créer l'entité métier `Project` (liée à une `Organization`) et la table de liaison `project_user`,
sur le même schéma hexagonal que `TicketType`, sans commande CLI.
**Dépend de :** Phase 4.

## Contexte à lire
- `src/core/entities/organization/` (Phase 4) : structure de référence.
- `src/infrastructure/databases/sqlite/migrations/20251104_create_ticket_field.ts` : exemple de migration avec clé
  étrangère et `ON DELETE CASCADE`.
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : schéma des tables `project` et `project_user`.

## Contraintes
- `project.organization_id` : FK NOT NULL vers `organization`, `ON DELETE CASCADE`.
- `project.slug` : unique **par organisation** (contrainte composite `organization_id + slug`), pas globalement
  unique.
- `project_user(project_id, user_id, created_at)` : clé primaire composite `(project_id, user_id)`, FK vers
  `project` et `user` (la table `user` existe à partir de la Phase 6 ; la migration de `project_user` peut être
  livrée dans cette phase du moment qu'elle référence une table `user` déjà créée — à coordonner avec la Phase 6,
  ou décaler la création de `project_user` en fin de Phase 6 si l'ordre d'exécution des migrations l'exige).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Entité `Project`, `CreateProject`, `UpdateProject`, `ProjectQuery` | `src/core/entities/project/**` | Compilation |
| 2 | Port `ProjectRepositoryPort` (incluant `addUser`, `removeUser`, `listUsers`) | `src/core/ports/repositories/project.repository.port.ts` | Compilation |
| 3 | Migration `create_project` (avec FK organization, slug unique par organisation) | `migrations/<timestamp>_create_project.ts` | Migration appliquée |
| 4 | Migration `create_project_user` (table de liaison) | `migrations/<timestamp>_create_project_user.ts` | Migration appliquée (après la table `user` de Phase 6) |
| 5 | Modèle + adaptateur persistant ↔ entité | `models/project/`, `adaptators/project/` | Compilation |
| 6 | Repository SQLite (`get`, `find`, `create`, `update`, `delete`, `addUser`, `removeUser`, `listUsers`) + tests | `repositories/project.repository.ts`, `.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] Un projet est toujours créé avec une organisation existante (erreur sinon).
- [ ] Deux projets de la même organisation ne peuvent pas partager le même `slug` ; deux organisations différentes
  le peuvent.
- [ ] `addUser`/`removeUser`/`listUsers` fonctionnent sur `project_user`.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Commandes CLI (`todo project ...`) : cf. Phase 9.

## Risques
L'ordre des migrations entre `project_user` (Phase 5) et `user` (Phase 6) doit être respecté : si la table `user`
n'existe pas encore au moment du développement de cette phase, livrer `project_user` à la fin de la Phase 6 à la
place (signaler l'écart dans le rapport).

## Questions / blocage
Aucun.
