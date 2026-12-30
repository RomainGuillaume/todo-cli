# Rapport — Phase 46 : `tea type field update <slug> <field> [input]`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Nouvelle commande `tea type field update <slug> <field> [input]` (avec `--organization`/`--project`)
   qui modifie `label`, `required`, `type` et/ou la valeur par défaut d'un champ déclaré sur un type. `<field>` est
   résolu par `name` ou `label`. Entrée via le mécanisme générique (JSON inline, fichier JSON/Markdown) ou mode
   interactif pré-rempli avec les valeurs actuelles (« leave empty to keep … »).
2. **Fichiers clés.**
   - `core/entities/ticket-field/ticket-field.input-schema.ts` (+ test) : `updateTicketFieldInputSchema`
     (`label`, `required`, `type`, `defaultValue`, tous optionnels ; `defaultValue: null` efface le défaut).
   - `application/use-cases/ticket-type/update-field-of-ticket-type.use-case.ts` (+ test) :
     `UpdateFieldOfTicketTypeUseCase`.
   - `infrastructure/databases/sqlite/adapters/ticket-field/ticket-field.adapter.ts` (+ nouveau test).
   - `interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `updateTicketTypeFieldCommand`,
     `promptFieldUpdate`, enregistrement dans le groupe `field`.
3. **Décisions.**
   - Garde-fou `MissingDefaultValueException` conservé : un champ qui deviendrait obligatoire sans défaut (y compris
     en effaçant le défaut d'un champ obligatoire) est refusé, même message que `field add`, code de sortie 1.
   - Répercussion sur les tickets : changer le `label`, le `type` ou le défaut ne modifie jamais les valeurs déjà
     saisies (pas de conversion lors d'un changement de type). Seul le passage d'un champ à `required` donne la valeur
     par défaut aux tickets du type qui n'ont pas de valeur (absente ou `null`), même principe que
     `AddFieldToTicketTypeUseCase`.
   - `type` accepte les valeurs numériques de l'enum, comme le schéma d'export des champs (Phase 30).
4. **Écarts avec la fiche (à valider en relecture).**
   - `updateTicketFieldToPersistent` recalculait `name` à partir du `label` : changer un libellé aurait renommé la
     clé stockée dans `ticket.fields`. L'adaptateur utilise désormais `value.name` (le use-case le passe inchangé).
     Aucun autre appelant de `TicketFieldRepository.update` n'existait.
   - Le point « répercussion sur les tickets » se limite au cas `required` ci-dessus : les autres changements n'ont
     rien à répercuter sur les valeurs existantes.
5. **Tests.** `npm test` → 45 fichiers, 411 tests, tous passants (avant : 400). Nouveaux : schéma d'input, use-case
   (7 cas : champ introuvable, label seul, required sans défaut, effacement du défaut d'un champ obligatoire,
   défaut modifié sans toucher aux tickets, passage à required avec remplissage, changement de type sans conversion),
   adaptateur (clé `name` conservée).
6. **Vérifié.** `npm run build` passe. Manuel sur base temporaire (type et champs créés par script, ticket via CLI) :
   changement de label OK (clé conservée, résolution du champ par label OK) ; `{"required": true}` sans défaut →
   erreur claire, code 1 ; changement de défaut OK ; `required` + défaut → le ticket sans valeur reçoit le défaut ;
   champ inconnu et payload vide → erreur claire. Le mode interactif n'a pas été exécuté (pas de TTY).
7. **Limites.** La valeur par défaut n'est pas validée par rapport au type du champ (comme `field add`).
8. **Risques et découvertes.** Phase 47 : levée prévue du garde-fou (indicateur `broken`, ADR-0008) ; `field update`
   devra alors être réaligné. Ordre réel conforme au découpage (46 avant 47).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
