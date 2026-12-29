# Rapport — Phase 12 : Templates de types de ticket

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Catalogue en dur de 3 templates de types de ticket (`default`/`light`/`jira`, ADR-0004), proposé
   par l'assistant `tea init` (Phase 11) juste avant la création effective des entités : `default` ne crée aucun
   type, `light` crée `epic`/`us`/`ticket`/`bug`, `jira` crée `epic`/`story`/`task`/`bug`/`subtask`. Chaque type du
   template choisi est créé via `CreateTicketTypeWithFieldsUseCase` (Lot 2, réutilisé tel quel, sans aucun champ
   personnalisé). La Phase 13 (rattachement organisation/projet des `TicketType`) n'étant pas livrée, les types
   créés restent globaux (comportement actuel du Lot 2, inchangé) ; conformément à la fiche, le template choisi
   est a minima documenté dans la configuration du projet/générale (nouveau champ `ticketTypeTemplate`).
2. **Fichiers clés.**
   - `src/application/use-cases/init/ticket-type-template.enum.ts`, `ticket-type-templates.ts` (nouveaux, testés) :
     `TicketTypeTemplateEnum` et le catalogue `TICKET_TYPE_TEMPLATES` (`Record<TicketTypeTemplateEnum,
     readonly CreateTicketType[]>`), couleurs alignées sur l'exemple du Point 7 de `exemples/README.md` (🟪 epic,
     🟩 us, 🟦 ticket, 🟥 bug) et étendues pour `jira` (🟩 story, 🟦 task, 🟧 subtask).
   - `src/infrastructure/adapters/config/type.ts`, `schema.ts` : ajout d'un champ racine optionnel
     `ticketTypeTemplate?: string` (documenté comme dette temporaire le temps de la Phase 13 — JSDoc dédiée sur le
     type), additif et rétrocompatible comme `currentUserId` en Phase 10.
   - `src/interfaces/cli/commands/init/init.command.ts` (Phase 11) : `promptTicketTypeTemplate()` (prompt
     `select`, défaut `default`), appel à `CreateTicketTypeWithFieldsUseCase` pour chaque type du template choisi,
     et persistance de `ticketTypeTemplate` dans la configuration (même fichier que le reste de l'assistant, cf.
     Phase 11 point 3).
3. **Décisions.**
   - **Noms des types identiques à la fiche/l'ADR, sans champ `slug` séparé.** `exemples/README.md` (Point 7)
     montre un couple slug/nom (`us`/`UserStory`) dans un exemple d'affichage, mais `TicketType` (Lot 2) n'a
     aucun champ `slug` aujourd'hui (seulement `id`/`color`/`name`). La fiche et l'ADR-0004 donnent directement la
     liste `epic`, `us`, `ticket`, `bug` comme catalogue à créer : ces valeurs sont utilisées telles quelles comme
     `name`, sans introduire un champ `slug` qui serait un changement de périmètre/architecture non demandé par ce
     ticket.
   - **Rattachement Phase 13 : champ de configuration plutôt que modification du schéma `TicketType`.**
     Conformément à la fiche (« si la Phase 13 n'est pas encore livrée, rattacher au minimum le template choisi
     dans la configuration du projet, et documenter l'écart dans le rapport »), le champ `ticketTypeTemplate` est
     ajouté à `Config` plutôt qu'à l'entité `TicketType` : la fiche anticipe explicitement ce choix et précise
     qu'aucun nouveau ticket n'est nécessaire quand la Phase 13 arrivera (l'interface du use case ne change pas).
   - **Couleur de `subtask` (non spécifiée par l'ADR) : orange.** Seul le template `light` a un exemple de couleur
     complet dans `exemples/README.md` ; pour `jira`/`subtask` (sans exemple), une couleur visuellement distincte
     des 4 autres types du même template a été choisie (`ORANGE`), sans signification métier particulière.
4. **Écart avec la fiche.** Un seul écart, explicitement anticipé et autorisé par la fiche elle-même (section
   « Risques ») : les types créés ne sont pas rattachés à l'organisation/au projet au niveau base de données
   (Phase 13 non livrée à ce jour) ; seul le nom du template choisi est conservé dans la configuration.
5. **Tests.** `npm test` → 19 fichiers, 199 tests, tous verts. Nouveau test unitaire dédié au catalogue
   (`ticket-type-templates.test.ts`, tâche 3 de la fiche) : vérifie que `default` ne produit aucun type et que
   `light`/`jira` produisent exactement les noms attendus, dans l'ordre. Le catalogue lui-même (tâche 1) est
   validé par la compilation (`npm run build`), comme demandé par la fiche.
6. **Vérifié.**
   - `npm test` → OK (199 passed, 19 fichiers, aucun échec).
   - `npm run build` → OK, aucune erreur de compilation.
   - Vérification manuelle réelle (même méthode pseudo-terminal qu'en Phase 11) : `tea init` avec le template
     `light` → `tea type` liste bien 4 types (`epic` violet, `us` vert, `ticket` bleu, `bug` rouge) ; `.tea.json`
     contient `"ticketTypeTemplate": "light"`. `tea init` avec le template `default` → `tea type` retourne `[]`
     (aucun type créé) et `.tea.json` contient `"ticketTypeTemplate": "default"`.
7. **Limites.** Tant que la Phase 13 n'est pas livrée, deux projets différents utilisant des templates différents
   (ou un même projet ré-initialisé avec un autre template) partagent malgré tout la même liste globale de types
   de ticket (limitation déjà existante du Lot 2, non introduite par ce ticket) : seul le nom du dernier template
   appliqué est conservé dans la configuration, pas un historique ni un rattachement réel par projet.
8. **Risques et découvertes.** Aucun risque nouveau identifié au-delà de celui déjà documenté dans la fiche
   (dépendance d'ordre avec la Phase 13, explicitement acceptée comme non bloquante).
