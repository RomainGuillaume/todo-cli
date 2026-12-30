# Rapport — Phase 43 : audit créé/modifié par (`ticket`, `ticket-type`)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `Ticket` et `TicketType` portent `createdByUserId`/`updatedByUserId` (nullables), posés via
   `ActingUserPort` dans `create()`/`update()` des deux repositories, et affichés (nom résolu, vide si inconnu) par
   `cat` et `export`.
2. **Fichiers clés.**
   - Migrations `20270106_add_audit_to_ticket_and_ticket_type.ts` (SQLite **et** PostgreSQL, enregistrées dans
     `db-sqlite-client.ts`/`db-postgres-client.ts`) : 2 colonnes nullables par table, `REFERENCES user(id) ON DELETE
     SET NULL`.
   - `ticket.entity.ts`, `ticket-type.entity.ts` (champs ajoutés directement, `Entity` inchangé),
     `update-ticket-type.entity.ts` (les deux champs exclus de l'`Omit`), modèles et adaptateurs SQLite.
   - `ticket.repository.ts`, `ticket-type.repository.ts` : 3e paramètre de constructeur `ActingUserPort` (obligatoire).
   - `interfaces/cli/utils/audit.ts` (nouveau) : `resolveAuditNames`, `formatAuditDate`.
   - `ticket.command.ts`, `ticket-type.command.ts`, `init.command.ts` : injection de `CliActingUserAdapter` à tous les
     call-sites (y compris transactions) ; affichage.
   - `utils/ticket-markdown.ts` : labels d'audit réservés, ignorés au parsing.
3. **Décisions.**
   - `create()` pose créateur = modificateur ; `update()` ne réécrit que `updated_by_user_id`.
   - `cat` ticket : colonnes `createdAt`, `createdBy`, `updatedAt`, `updatedBy` ; `cat` type : `createdBy`,
     `updatedAt`, `updatedBy` (`createdAt` existait déjà). Markdown ticket : 4 lignes `Created at/by`, `Updated
     at/by`. `null` ou utilisateur supprimé → cellule vide (`null` en JSON).
   - `ls` inchangé (conforme à la fiche).
4. **Écarts avec la fiche (à valider en relecture).**
   - `export` Markdown d'un **type** n'affiche pas l'audit : son contrat est un tableau mono-ligne dont les colonnes
     doivent correspondre exactement à `updateTicketTypeInputSchema` (`markdownTableToObject`) ; en ajouter casserait
     `type apply`. L'export JSON du type, lui, porte `createdAt/By`, `updatedAt/By`.
   - Pour `export` ticket (Markdown et JSON), les lignes/clés d'audit sont en lecture seule : le parseur Markdown les
     ignore (4 libellés réservés : `Created at`, `Created by`, `Updated at`, `Updated by` ; un champ personnalisé
     portant ce libellé serait ignoré à `apply`), et le schéma JSON non strict les écarte. Round-trip `export` →
     `apply` vérifié.
   - Les types créés par `tea init` ont un créateur `null` : `currentUserId` n'est écrit en config qu'après leur
     création dans l'assistant. Non modifié (hors périmètre).
   - Ticket plus large que la norme (cf. Risques) : 27 fichiers touchés, dont ~12 de tests (fixtures `Ticket`/
     `TicketType` et constructeurs).
5. **Tests.** `npm test` → 42 fichiers, 390 tests, tous passants (avant : 41 / 379). Nouveaux : repositories
   (audit posé à la création, seul `updatedBy` réécrit, `null` sans utilisateur, ligne antérieure → `null`),
   `audit.test.ts`, rendu/parsing Markdown avec lignes d'audit.
6. **Vérifié.** `npm run build` passe. Manuel sur base temporaire : type créé avant `currentUserId` → créateur vide ;
   ticket créé par Alice puis modifié par Bob → `createdBy` Alice, `updatedBy` Bob (`cat`, `cat --md`, `export
   --json`/`--md`) ; `type update` change `updatedBy` seulement ; `apply` d'un export Markdown OK. Migration SQLite :
   `up` idempotente et `down` vérifiés sur base en mémoire avec FK activées.
7. **Limites.** Migration PostgreSQL non exécutée (pas de serveur disponible) ; elle suit le modèle des migrations
   existantes (`columnExists` via `information_schema`, table `user` entre guillemets).
8. **Risques et découvertes.** `Entity` n'est pas consolidé (Phase 44 / amélioration future). Les autres commandes
   d'écriture (`status`, `org`, `project`, `user`) ne sont pas auditées avant la Phase 44.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
