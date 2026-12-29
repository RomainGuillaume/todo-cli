# Phase 6 — Entité et persistance User

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** simple · **Rapport :** `../reports/phase-6.md`

**Objectif :** créer l'entité métier `User` (liée à une `Organization`) et sa persistance SQLite, sur le même
schéma hexagonal que `TicketType`, sans commande CLI.
**Dépend de :** Phase 4.

## Contexte à lire
- `src/core/entities/organization/` (Phase 4) : structure de référence.
- `docs/planning/adr/ADR-0003-modele-organisation-projet-user.md` : schéma de la table `user`.
- `docs/planning/tickets/phase-5.md` : coordination sur `project_user` si la table `user` n'existe pas encore au
  moment de la Phase 5.

## Contraintes
- `user.organization_id` : FK NOT NULL vers `organization`, `ON DELETE CASCADE`.
- Pas de champ d'authentification (mot de passe, token) dans cette phase : `User` reste une identité sommaire
  (`name`), conformément au Point 6 du besoin pour le mode local mono-dev.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Entité `User`, `CreateUser`, `UpdateUser`, `UserQuery` | `src/core/entities/user/**` | Compilation |
| 2 | Port `UserRepositoryPort` | `src/core/ports/repositories/user.repository.port.ts` | Compilation |
| 3 | Migration `create_user` (avec FK organization) | `migrations/<timestamp>_create_user.ts` | Migration appliquée |
| 4 | Si non livrée en Phase 5 : migration `create_project_user` | `migrations/<timestamp>_create_project_user.ts` | Migration appliquée |
| 5 | Modèle + adaptateur persistant ↔ entité | `models/user/`, `adaptators/user/` | Compilation |
| 6 | Repository SQLite (`get`, `find`, `create`, `update`, `delete`) + tests | `repositories/user.repository.ts`, `.test.ts` | Tests verts |

## Critères d'acceptation
- [ ] Un utilisateur est toujours créé avec une organisation existante (erreur sinon).
- [ ] Le repository SQLite couvre `get`, `find`, `create`, `update`, `delete`.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Commandes CLI (`todo user ...`) et identité courante simplifiée : cf. Phase 10.
- Authentification/habilitations déléguées à un fournisseur externe.

## Risques
Aucun risque particulier.

## Questions / blocage
Aucun.
