# Rapport — Phase 15 : Entité et persistance Status

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Entité métier `Status` (`icon`, `slug`, `name`) rattachée à une organisation ou un projet (même
   règle « exactement l'un des deux » que `TicketType`, ADR-0003) et sa persistance SQLite complète, sur le même
   schéma hexagonal que `TicketType` après la Phase 13-14. Aucune commande CLI (Phase 16). Pas de machine à états.
2. **Fichiers clés.**
   - `src/core/entities/status/status.entity.ts`, `create/create-status.entity.ts`,
     `update/update-status.entity.ts`, `status.query.ts` : même structure que `ticket-type` (slug exclu de
     `UpdateStatus`, dérivé du nom).
   - `src/core/ports/repositories/status.repository.port.ts` : mêmes méthodes que `TicketTypeRepositoryPort`.
   - `src/infrastructure/databases/sqlite/migrations/20270101_create_status.ts` (nouveau, table créée directement
     avec `slug`/`organization_id`/`project_id` dès le départ — contrairement à `ticket_type` qui a dû les ajouter
     a posteriori en Phases 13-14 — plus deux index uniques partiels par périmètre, même pattern qu'en Phase 14.
   - `models/status/status.model.ts`, `adaptators/status/status.adaptator.ts` : `slug` dérivé via
     `sanitizeString(name)`.
   - `repositories/status.repository.ts` (+ `.test.ts`) : `StatusRepository` (`get`, `findOne`, `find`, `create`,
     `update`, `delete`), `assertExactlyOneScope` (Phase 13) réutilisé tel quel en tête de `create()`/`update()` —
     aucune nouvelle logique de validation écrite, confirmant le choix de l'extraire dès la Phase 13.
3. **Décisions.** Aucune décision nouvelle : réutilisation directe des patrons établis en Phases 4 (repository
   CRUD + tests mock + intégration SQLite réelle) et 13/14 (`assertExactlyOneScope`, slug dérivé + index uniques
   partiels, FK nullable `ON DELETE CASCADE`).
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 20 fichiers, 233 tests, tous verts (22 nouveaux pour `StatusRepository` : CRUD mocké,
   rejet de rattachement invalide à la création et à la mise à jour, et intégration SQLite réelle — création
   attachée à une organisation/à un projet, rejet FK, rejet de doublon de slug dans une même organisation,
   autorisation du même slug entre deux organisations, suppression en cascade).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (233 passed).
   - `npm run build` → OK, aucune erreur TypeScript.
7. **Limites.** Aucune commande CLI `todo status` (hors périmètre, Phase 16).
8. **Risques et découvertes.** Aucun.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
