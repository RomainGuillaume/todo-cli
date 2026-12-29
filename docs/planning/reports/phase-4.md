# Rapport — Phase 4 : Entité et persistance Organization

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Entité métier `Organization` et sa persistance SQLite complète (modèle, adaptateur, migration,
   repository CRUD), sur le même schéma hexagonal que `TicketType`, sans aucune commande CLI.
2. **Fichiers clés.**
   - `src/core/entities/organization/organization.entity.ts` : `Organization = Entity & {name: string; slug:
     string}`.
   - `src/core/entities/organization/organization.query.ts` : `OrganizationQuery = Query<Organization>`.
   - `src/core/entities/organization/create/create-organization.entity.ts` : `CreateOrganization = {name: string}`
     (le slug n'est pas fourni en entrée, il est dérivé).
   - `src/core/entities/organization/update/update-organization.entity.ts` : `UpdateOrganization = {name: string}`,
     même logique que `Create` (le slug reste dérivé du nom, jamais fourni directement, cohérent avec la contrainte
     « slug généré à partir de name »).
   - `src/core/ports/repositories/organization.repository.port.ts` : mêmes méthodes que
     `TicketTypeRepositoryPort` (`get`, `find`, `create`, `update`, `delete`).
   - `src/infrastructure/databases/sqlite/models/organization/organization.model.ts` : `organizationTableName =
     "organization"`, `OrganizationModel`.
   - `src/infrastructure/databases/sqlite/adaptators/organization/organization.adaptator.ts` :
     `createOrganizationToPersistent`/`updateOrganizationToPersistent` dérivent le slug via `sanitizeString(name)`
     (utilitaire existant, déjà un slugifier minuscule/tirets), `persistentToOrganization` pour le sens inverse.
   - `src/infrastructure/databases/sqlite/migrations/20251105_create_organization.ts` : table `organization(id,
     name, slug UNIQUE, created_at, updated_at)`, timestamp choisi strictement après la dernière migration
     existante (`20251104_create_ticket_field`).
   - `src/infrastructure/databases/sqlite/db-sqlite-client.ts` : migration `20251105_create_organization` ajoutée
     au registre statique `MIGRATIONS` (import + entrée), sinon elle n'aurait jamais été exécutée par
     `ensureReady()`.
   - `src/infrastructure/databases/sqlite/repositories/organization.repository.ts` : `OrganizationRepository`
     (`get`, `findOne`, `find`, `create`, `update`, `delete`), structure et logs identiques à
     `TicketTypeRepository`.
   - `src/infrastructure/databases/sqlite/repositories/organization.repository.test.ts` : mêmes describe/it que
     `ticket-type.repository.test.ts` (mocks du db client et du logger), plus une section d'intégration réelle sur
     SQLite en mémoire (`DbSqliteClient` avec `:memory:`, inspirée de `cli.test.ts`) couvrant le cycle CRUD complet
     et le rejet d'un doublon de `slug` via la contrainte `UNIQUE` SQLite.
3. **Décisions.** Pas de `validator.port.ts` créé (conforme à la consigne : ce pattern existe mais est du code
   mort sur `ticket-type`/`ticket-field`, non reproduit ici). `UpdateOrganization` défini comme `{name: string}`
   plutôt que `Omit<Organization, "id"|"createdAt"|"updatedAt">` (qui aurait inclus `slug`) : le ticket précise que
   le slug est dérivé automatiquement et non fourni en entrée, règle appliquée de façon cohérente à la création et
   à la mise à jour.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 13 fichiers, 138 tests (122 existants + 16 nouveaux pour `OrganizationRepository`), tous
   verts. Le test d'unicité du `slug` est un test d'intégration réel sur une base SQLite en mémoire (pas un mock),
   qui vérifie que la seconde création lève une erreur contenant `UNIQUE constraint failed` (remontée brute de
   `better-sqlite3` via Knex).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (138 passed, dont les 16 tests `organization.repository.test.ts`).
   - `npm run build` → OK, aucune erreur TypeScript.
7. **Limites.** Aucune commande CLI `todo org` n'a été ajoutée (hors périmètre, Phase 8). Aucun rattachement
   projet/utilisateur (clé étrangère ajoutée par les migrations des Phases 5/6, comme prévu par l'ADR-0003).
8. **Risques et découvertes.** Point de vigilance pour les phases suivantes (5, 6) : les migrations SQLite ne sont
   pas découvertes automatiquement par fichier, elles doivent être explicitement enregistrées dans le tableau
   `MIGRATIONS` de `db-sqlite-client.ts` (import + entrée `{name, up, down}`) en plus d'être créées dans
   `migrations/`, sans quoi `ensureReady()` ne les exécute jamais.

## Revue
**Relecteur :** claude-sonnet-5-5 · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| — | — | Aucune anomalie bloquante ou majeure. Entité, port, modèle, adaptateur, migration et repository conformes au patron `ticket-type`. `npm test` (16/16 tests `organization.repository.test.ts`, 190/190 global) et `npm run build` passent. Le test d'intégration réel sur SQLite en mémoire couvre bien le rejet d'un doublon de `slug` via la contrainte `UNIQUE`. | — |
