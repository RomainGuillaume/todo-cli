# Phase 44 — Audit créé/modifié par : `status`, `organization`, `project`, `user`

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-44.md`

**Objectif :** même mécanique que la Phase 43 (colonnes d'audit `createdByUserId`/`updatedByUserId`, posées via
`ActingUserPort`, affichées par `cat`/`export`), appliquée aux quatre modèles restants : `Status`,
`Organization`, `Project`, `User`.
**Dépend de :** Phase 43 (le pattern — migrations, adaptateur, repository, affichage — est déjà établi et
rodé ; ce ticket le reproduit, il ne l'invente pas).

## Contexte à lire
- Le rapport et le diff de la Phase 43 : pattern de référence exact à reproduire (migrations des deux moteurs,
  extension d'entité, adaptateur persistant, dépendance `ActingUserPort` du repository, affichage `cat`/`export`).
- `src/core/entities/status/status.entity.ts`, `organization/organization.entity.ts`, `project/project.entity.ts`,
  `user/user.entity.ts`.
- `src/infrastructure/databases/sqlite/migrations/20251105_create_organization.ts`, `20251106_create_user.ts`,
  `20251107_create_project.ts`, `20270101_create_status.ts` (+ équivalents PostgreSQL).
- `src/infrastructure/databases/sqlite/adapters/status/status.adapter.ts`,
  `organization/organization.adapter.ts`, `project/project.adapter.ts`, `user/user.adapter.ts`.
- `src/infrastructure/databases/sqlite/repositories/status.repository.ts`, `organization.repository.ts`,
  `project.repository.ts`, `user.repository.ts`.
- `src/interfaces/cli/commands/status/status.command.ts`, `organization/organization.command.ts`,
  `project/project.command.ts`, `user/user.command.ts` : `showXCommand`/`exportXCommand` à étendre.

## Contraintes
- Même règle qu'en Phase 43 : les deux champs sont ajoutés directement sur chacune des 4 entités, pas sur
  `Entity` partagé.
- Migrations dans les deux moteurs (SQLite et PostgreSQL), colonnes nullables, pas de rétro-attribution.
- Affichage limité à `cat`/`export` (pas `ls`), nom résolu via `UserRepository`, vide si `null`.
- Tous les call-sites instanciant ces 4 repositories doivent fournir l'adaptateur `ActingUserPort`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Migrations SQLite + PostgreSQL pour les 4 tables | migrations des deux moteurs | Migration appliquée sans erreur |
| 2 | Étendre les 4 entités | 4 fichiers `*.entity.ts` | Compilation |
| 3 | Adapter les 4 adaptateurs persistants | 4 fichiers `*.adapter.ts` | Tests unitaires |
| 4 | Les 4 repositories consomment `ActingUserPort` | 4 repositories (+ tests) + call-sites | Tests unitaires |
| 5 | Affichage `cat`/`export` sur les 4 commandes | 4 fichiers `*.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] Créer/mettre à jour une organisation, un projet, un statut ou un utilisateur pose/actualise
  `createdByUserId`/`updatedByUserId`.
- [ ] `tea org cat`/`tea project cat`/`tea status cat`/`tea user cat` affichent le nom du créateur/dernier
  modificateur.
- [ ] Lignes déjà existantes : valeur vide, pas d'erreur.
- [ ] Tous les tests existants passent, migrations incluses pour les deux moteurs.

## Vérification
    npm test
    npm run build
    node dist/index.js org cat <slug>
    node dist/index.js project cat <slug>
    node dist/index.js status cat <slug>
    node dist/index.js user cat <idOrName>

## Hors périmètre
- `ticket`/`ticket-type` : déjà fait en Phase 43.
- Affichage dans `ls` : volontairement exclu, comme en Phase 43.

## Risques
Ticket mécanique une fois le pattern de la Phase 43 établi, mais touchant 4 modèles en parallèle : vérifier
qu'aucun des 4 ne diverge du pattern de référence (notamment la gestion du `null` à l'affichage).

## Questions / blocage
Aucun.
