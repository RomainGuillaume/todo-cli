# Rapport — Phase 49 : relations d'un ticket en tableau Markdown

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Dans `cat --md` et `export --md`, chaque section de relation (`##### <relationName>`) contient un
   tableau Markdown des tickets reliés (colonnes `type`, `id`, `status`, `title`, `createdAt`) au lieu de puces.
   `parseTicketMarkdown` lit ce tableau : l'aller-retour `export --md` → `apply` reste préservé.
2. **Fichiers clés.**
   - `interfaces/cli/commands/ticket/ticket.command.ts` : `renderTicketMarkdown` construit les lignes avec
     `toDisplayRow` puis `formatRows(..., {format: "md"})`, donc le même rendu qu'un `ls`.
   - `interfaces/cli/utils/ticket-markdown.ts` : `parseRelationTable` (en-tête + séparateur + N lignes), remplace
     `RELATION_BULLET`.
   - `interfaces/cli/utils/ticket-markdown.test.ts` : nouveaux tests.
3. **Décisions.**
   - `renderTicketMarkdown` reçoit un 7e paramètre optionnel `lookups: {types, statuses}` pour résoudre les colonnes
     `type`/`status` des tickets reliés. Sans lui, les ids bruts sont affichés (les appels existants restent valides).
     `cat` et `export` chargent donc la liste des types et des statuts.
   - Le parseur ne lit que la colonne `id`, repérée par son nom dans l'en-tête ; les autres colonnes sont ignorées.
   - Le `|` d'un titre est échappé (`\|`) dans le tableau des relations, et le parseur coupe sur les `|` non échappés.
   - Section vide ou tableau sans ligne de données : aucune relation, pas d'erreur.
   - `markdown-table.ts` n'est pas modifié.
4. **Écarts avec la fiche.** Aucun. Une ancienne puce `- \`7\` titre` est maintenant refusée (« Invalid relation
   table »), puisque le format a changé.
5. **Tests.** `npm test` → 48 fichiers, 438 tests, tous passants (avant : 434). Nouveaux : rendu en tableau, aller-retour
   avec plusieurs relations nommées et plusieurs tickets, repli sans lookup, tableau vide, rejets de tableaux invalides.
6. **Vérifié.** `npm run build` passe. Manuel sur base temporaire : ticket 1 avec `blocks` (2 tickets) et `relates to`
   (1 ticket) ; `export --md --output` donne deux tableaux ; `apply` du fichier laisse les 3 relations sans doublon.
7. **Limites.** Les tableaux sont lus ligne par ligne : une ligne de données coupée sur plusieurs lignes est refusée.
8. **Risques et découvertes.** Le tableau principal du ticket (`| **Title** | ... |`) n'échappe toujours pas un `|` dans
   le titre ; c'est antérieur à ce ticket et hors périmètre.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
