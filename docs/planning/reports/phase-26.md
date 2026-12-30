# Rapport — Phase 26 : `ticket export`/`apply`

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `tea export <id> [--json|--md] [--output <file>]` exporte un ticket (Markdown identique à `cat
   --md`, ou JSON structuré pour `apply`), et `tea apply <file>` applique un fichier JSON ou Markdown à un ticket
   existant (jamais une création), avec un parseur Markdown dédié, inverse exact de `renderTicketMarkdown`.
2. **Fichiers clés.**
   - `src/interfaces/cli/utils/ticket-markdown.ts` (+ `.test.ts`, nouveaux) : `parseTicketMarkdown` — table
     clé/valeur (`Type` ignoré car immuable, `ID`, `Status`, `Title`, puis tout autre champ custom), section
     `Content`, une section par relation (`- \`id\` titre`). Rejette toute déviation de structure (ligne
     mal formée, section `Content` absente, ligne de child invalide) avec une erreur détaillée
     (`TicketMarkdownError`). Testé par aller-retour via `renderTicketMarkdown` (désormais exportée).
   - `src/interfaces/cli/commands/ticket/ticket.command.ts` : `exportTicketCommand`/`applyTicketCommand`.
     `export` réutilise `renderTicketMarkdown` telle quelle pour `--md` (aucune nouvelle logique de rendu) ; pour
     `--json`, produit directement la forme attendue par `apply` (`id`, `title`, `status` en slug, `content`,
     `fields`, `children`), plutôt que la ligne d'affichage de `cat --format json` (chaînes jointes, non
     ré-ingérable). `apply` lit le fichier, résout le ticket par son `id` (JSON : validé par
     `updateTicketInputSchema` ; Markdown : `parseTicketMarkdown`), erreur détaillée si le ticket n'existe pas,
     puis délègue à `UpdateTicketUseCase` (Phase 25) — jamais de création.
3. **Décisions.**
   - **`Type` ignoré à l'`apply`.** Le type d'un ticket ne change jamais après création (contrainte déjà en
     place, `TicketRepository.update`) ; la ligne `Type` du Markdown est donc parsée pour la structure mais son
     contenu n'est jamais utilisé pour construire le correctif, évitant d'avoir à résoudre un slug qui ne sert à
     rien.
   - **`Status` résolu par slug ou nom.** Le texte affiché par `renderTicketMarkdown` est `${icon} ${name}` (pas
     de slug visible) ; `apply` matche la valeur parsée contre `status.slug` **ou** `status.name` parmi les
     statuts visibles depuis le projet du ticket, pour rester fidèle au rendu existant sans le modifier (cf.
     contrainte « l'export ne doit pas dupliquer le rendu déjà utilisé par `cat` »).
   - **Dédoublonnage des children à l'`apply` (bug réel trouvé en vérification manuelle, point 6).** Un premier
     essai laissait `apply` renvoyer tels quels les children du fichier vers `UpdateTicketUseCase` (additif,
     Phase 25) : réappliquer un export non modifié provoquait une violation de contrainte `UNIQUE` sur
     `ticket_relation` (relation déjà existante). Corrigé par `filterUnlinkedChildren` (nouvel utilitaire partagé
     entre les chemins JSON et Markdown d'`apply`), qui ne retient que les children absents de
     `listChildren(ticketId)` avant de les transmettre à `UpdateTicketUseCase` : un `export` → `apply` sans
     modification est désormais un no-op sur les relations, un round-trip avec un nouveau child l'ajoute, comme
     attendu par le risque documenté dans la fiche.
4. **Écart avec la fiche.** Aucun au-delà du point déjà documenté en Phase 25 (commandes `tea export`/`tea apply`
   à la racine, pas de sous-groupe `ticket`).
5. **Tests.** `npm test` → 34 fichiers, 305 tests, 304 passants ; l'unique échec (`cli.test.ts`, préexistant) est
   sans lien. Nouveaux tests : `ticket-markdown.test.ts` (aller-retour complet via `renderTicketMarkdown`,
   `_No content_` → chaîne vide, 3 cas de rejet structurel détaillés).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK.
   - `npm test` → 304/305 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
   - Vérification manuelle réelle (organisation/projet/type/statut créés par pseudo-terminal, deux tickets créés
     via `tea add` JSON, cf. Phase 25) :
     - `tea export 1 --md --output exported.md` et `tea cat 1 --md --output cat.md` → `diff` : fichiers
       strictement identiques.
     - Édition manuelle de `exported.md` (titre + contenu modifiés) puis `tea apply exported.md` → `tea cat 1
       --json` reflète les deux changements.
     - `tea export 2 --json --output t2.json` (ticket avec un child `blocks:1`), édition du `title`, puis `tea
       apply t2.json` → titre mis à jour, child `blocks:1` toujours présent (pas de doublon).
     - **Bug trouvé et corrigé** (point 3) : ré-exporter puis ré-appliquer le même fichier sans modification
       provoquait une erreur SQL `UNIQUE constraint failed` sur `ticket_relation` ; après correction
       (`filterUnlinkedChildren`), la même séquence est un no-op silencieux côté relations, revérifié aussi bien
       en JSON qu'en Markdown.
     - `tea apply bad.json` avec `{"id": 999, "title": "nope"}` → `Error: no ticket found with id "999"`, rien
       modifié.
     - `tea apply bad.md` avec une ligne `ID` malformée → erreur détaillée citant la ligne en cause.
7. **Limites.** Comme documenté par la fiche, `apply` ne crée jamais de ticket ; par ailleurs `apply` n'efface
   jamais une relation retirée du fichier (seul l'ajout est pris en charge, cohérent avec le caractère additif de
   `UpdateTicketUseCase` depuis la Phase 25) — non demandé explicitement par cette fiche, documenté ici en cas de
   besoin futur.
8. **Risques et découvertes.** Le risque anticipé par la fiche (round-trip Markdown) a révélé un bug réel
   (doublons de relations), corrigé et revérifié (point 3/6) : le test d'intégration ajouté en Phase 23
   (aller-retour structurel) ne couvrait pas ce cas applicatif (relations déjà en base), d'où l'importance de la
   vérification manuelle bout en bout au-delà des tests unitaires.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
