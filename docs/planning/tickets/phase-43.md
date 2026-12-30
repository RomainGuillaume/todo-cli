# Phase 43 — Audit créé/modifié par : `ticket` et `ticket-type`

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-43.md`

**Objectif :** `Ticket` et `TicketType` gagnent `createdByUserId`/`updatedByUserId` (nullables), posés via
`ActingUserPort` à la création/mise à jour, affichés (nom résolu) par `cat`/`export` à côté de
`createdAt`/`updatedAt`.
**Dépend de :** Phase 42 (`ActingUserPort`).

## Contexte à lire
- `docs/planning/adr/ADR-0007-utilisateur-agissant-et-audit.md` : points 3 et 4.
- `src/core/entities/entity.type.ts` : type `Entity` partagé par **tous** les modèles — **ne pas** y ajouter les
  deux champs dans ce ticket (cf. Contraintes), pour que ce ticket compile et soit vérifiable indépendamment de la
  Phase 44.
- `src/core/entities/ticket/ticket.entity.ts`, `src/core/entities/ticket-type/ticket-type.entity.ts` : types à
  étendre directement.
- `src/infrastructure/databases/sqlite/migrations/20270104_create_ticket.ts`, `20251103_create_ticket_type.ts`
  (+ équivalents `src/infrastructure/databases/postgres/migrations/`) : modèle de migration à suivre (le projet
  supporte SQLite **et** PostgreSQL, cf. Lot 5 — toute migration doit exister des deux côtés).
- `src/infrastructure/databases/sqlite/adapters/ticket/ticket.adapter.ts`,
  `.../ticket-type/ticket-type.adapter.ts` : fonctions `createXToPersistent`/`persistentToX` à étendre.
- `src/infrastructure/databases/sqlite/repositories/ticket.repository.ts`,
  `.../ticket-type.repository.ts` : `create()`/`update()`, points où poser les deux colonnes.
- `src/interfaces/cli/commands/ticket/ticket.command.ts` (`showTicketCommand`, `exportTicketCommand`),
  `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` (`showTicketTypeCommand`,
  `exportTicketTypeCommand`) : points d'affichage à étendre.
- Tous les sites qui construisent `new TicketRepository(logger, db)`/`new TicketTypeRepository(logger, db)` (dans
  les commandes et dans les use-cases qui rouvrent un dépôt en transaction, ex.
  `add-field-to-ticket-type.use-case.ts` appelé depuis `ticket-type.command.ts`) : à adapter si le constructeur
  gagne une dépendance `ActingUserPort`.

## Contraintes
- **Ne pas modifier le type partagé `Entity`** : ajouter `createdByUserId: Id | null` et `updatedByUserId: Id |
  null` directement sur `Ticket` et `TicketType` (pas sur `Entity`), pour que ce ticket reste indépendant et
  compilable sans toucher aux 4 autres modèles (Phase 44 fera de même pour eux ; une éventuelle consolidation sur
  `Entity` une fois les deux tickets terminés est une amélioration future, hors périmètre).
- Migration : deux colonnes nullables `created_by_user_id`/`updated_by_user_id` sur `ticket` et `ticket_type`,
  `FOREIGN KEY ... REFERENCES user(id)` nullable (pas de contrainte `NOT NULL`, pas de valeur par défaut
  inventée) — **dans les deux moteurs** (SQLite et PostgreSQL), fichiers de migration distincts mais équivalents,
  comme toutes les migrations existantes du projet.
- Lignes déjà existantes en base : `NULL` des deux côtés, aucune rétro-attribution (ADR-0007, alternative
  écartée).
- `TicketRepository`/`TicketTypeRepository` gagnent une dépendance `ActingUserPort` (constructeur), utilisée
  uniquement dans `create()`/`update()` : `create()` pose `createdByUserId` (figé) et `updatedByUserId` (égal au
  créateur) ; `update()` ne réécrit que `updatedByUserId`.
- `cat`/`export` (pas `ls`, pour ne pas surcharger la colonne déjà dense de `ticket ls`) affichent le nom de
  l'utilisateur créateur/modificateur (résolu via `UserRepository`), à côté de `createdAt`/`updatedAt` ; `null`
  s'affiche comme une valeur vide, jamais comme une erreur.
- Tous les call-sites qui instancient `new TicketRepository(...)`/`new TicketTypeRepository(...)` (y compris dans
  des transactions, ex. `db.getClient().transaction(...)` dans `ticket-type.command.ts`) doivent fournir
  l'adaptateur CLI d'`ActingUserPort` (Phase 42).

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Migrations SQLite + PostgreSQL : colonnes d'audit sur `ticket`/`ticket_type` | migrations des deux moteurs | Migration appliquée sans erreur |
| 2 | Étendre `Ticket`/`TicketType` avec les deux champs | `ticket.entity.ts`, `ticket-type.entity.ts` | Compilation |
| 3 | Adapter les adaptateurs persistants (`ticket.adapter.ts`, `ticket-type.adapter.ts`) | idem | Tests unitaires |
| 4 | `TicketRepository`/`TicketTypeRepository` consomment `ActingUserPort` dans `create`/`update` | repositories (+ `.test.ts`) + tous les call-sites instanciant ces classes | Tests unitaires |
| 5 | Affichage `cat`/`export` (nom résolu, vide si `null`) | `ticket.command.ts`, `ticket-type.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] Créer un ticket/type alors qu'un utilisateur actif est configuré (`currentUserId`) pose
  `createdByUserId`/`updatedByUserId` sur la ligne créée.
- [ ] Mettre à jour un ticket/type ne modifie que `updatedByUserId`, `createdByUserId` reste figé.
- [ ] `tea cat <id>`/`tea type cat <slug>` affichent le nom du créateur/dernier modificateur.
- [ ] Les lignes déjà existantes en base (créées avant ce ticket) affichent une valeur vide, pas une erreur.
- [ ] Tous les tests existants passent, migrations incluses pour les deux moteurs de BDD.

## Vérification
    npm test
    npm run build
    node dist/index.js cat <id>
    node dist/index.js type cat <slug>

## Hors périmètre
- `status`, `organization`, `project`, `user` : Phase 44.
- Affichage dans `ls` : volontairement limité à `cat`/`export` (cf. contraintes).
- Rétro-attribution des lignes existantes : jamais faite (ADR-0007).

## Risques
Ce ticket touche potentiellement plus de fichiers que la norme habituelle (tous les call-sites de
`TicketRepository`/`TicketTypeRepository`, y compris dans les transactions des use-cases de gestion de champs) :
si le nombre de fichiers modifiés dépasse largement la taille habituelle d'un ticket, le signaler explicitement
dans le rapport plutôt que de rogner sur la correction.

## Questions / blocage
Aucun.
