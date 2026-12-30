# Rapport — Phase 47 : champs obligatoires a posteriori et indicateur `broken` (ADR-0008)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Le blocage `MissingDefaultValueException` est levé : un champ `required` sans défaut peut être ajouté
   à un type existant. `Ticket` porte un `broken: boolean` persisté (colonne jamais nulle, `false` par défaut),
   recalculé à chaque création/mise à jour d'un ticket et à chaque évolution des champs de son type, affiché dans
   `ls`/`cat` et filtrable avec `--filter "broken=true"`.
2. **Fichiers clés.**
   - `core/entities/ticket/ticket-broken.ts` (+ test) : `computeBroken(champsDéclarés, fields)`.
   - `core/entities/ticket/ticket.entity.ts`, `create/`, `update/` : `broken` (`CreateTicket`/`UpdateTicket` : champ
     interne posé par le use-case).
   - Migrations `20270108_add_broken_to_ticket` (SQLite et PostgreSQL), enregistrées dans les deux clients.
   - `ticket.adapter.ts` (+ nouveau test), `ticket.model.ts` : (dé)sérialisation, lecture en booléen quel que soit le
     moteur.
   - Use-cases `add-field-to-ticket-type`, `remove-field-from-ticket-type`, `update-field-of-ticket-type`,
     `create-ticket`, `update-ticket` (+ tests).
   - `interfaces/cli/commands/ticket/ticket.command.ts` : colonne `broken` (`ls`/`cat`), nouveaux paramètres des
     use-cases. `ticket-type.command.ts` : suppression des `catch` devenus morts.
3. **Décisions.**
   - « Manquant » = clé absente de `ticket.fields`. Une valeur vide, `0`, `false` ou `null` explicite compte comme
     renseignée (fiche : « clé manquante »).
   - `CreateTicketUseCase`/`UpdateTicketUseCase` reçoivent `TicketFieldRepositoryPort` ; le repository ne calcule rien.
     `UpdateTicketUseCase` relit le ticket pour connaître son type et ses `fields` courants, et recalcule à chaque
     update, y compris quand le payload ne contient pas de `fields`.
   - `Remove` met désormais à jour tous les tickets du type (et non plus seulement ceux qui avaient la clé), car un
     ticket cassé par le champ retiré n'a justement pas la clé.
   - Colonne `broken` placée après `status` dans `ls`/`cat`.
4. **Écarts avec la fiche (à valider en relecture).**
   - `UpdateFieldOfTicketTypeUseCase` (Phase 46) est réaligné, comme prévu dans le rapport 46 : garde-fou retiré ;
     quand `required` change (dans un sens ou l'autre), `broken` est recalculé pour les tickets du type (un champ
     devenu optionnel peut réparer des tickets). La fiche ne le listait pas explicitement.
   - Les trois `catch (MissingDefaultValueException)` de `ticket-type.command.ts` (`field add`, `field update`,
     `type apply`) sont supprimés car morts. La classe d'exception n'est plus levée nulle part ; elle est conservée
     (suppression non demandée).
5. **Tests.** `npm test` → 47 fichiers, 431 tests, tous passants (avant : 411). Nouveaux ou adaptés : `computeBroken`,
   add/remove/update de champ (accepté sans défaut, ticket cassé, réparation, indépendance du statut), create/update
   ticket (calcul, réparation, autre type, statut), adaptateur.
6. **Vérifié.** `npm run build` passe. Manuel sur base temporaire : ajout d'un champ requis sans défaut via
   `type apply` → tickets (statut `done`) en `broken: true` ; `ls --filter "broken=true"` / `"broken=false"` filtrent ;
   `update 1 '{"fields":{"severity":"high"}}'` repasse le ticket 1 à `false` ; un nouveau ticket sans valeur est
   créé cassé ; retirer le champ répare les tickets restants. La migration s'applique sur une base neuve (SQLite).
7. **Limites.** Migration PostgreSQL non exécutée (pas de serveur). `field add` interactif non lancé faute de TTY
   (même use-case que `type apply`, couvert). Les tickets existants avant migration prennent `broken = false`
   sans recalcul rétroactif ; ils se recalculent à leur prochaine modification.
8. **Risques et découvertes.** Phase 48 s'appuiera sur ce recalcul. Les champs `broken` n'apparaissent pas dans
   `export`/`apply` de tickets (hors périmètre).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
