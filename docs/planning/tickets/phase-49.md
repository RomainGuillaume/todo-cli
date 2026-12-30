# Phase 49 — Relations d'un ticket rendues en Markdown sous forme tabulaire

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-49.md`

**Objectif :** la section d'une relation dans le rendu Markdown d'un ticket (`cat --md`/`export --md`) liste les
tickets reliés sous la même forme tabulaire qu'un `ticket ls` (un tableau Markdown avec colonnes type/id/status/
title/createdAt), au lieu d'une liste à puces ; l'aller-retour `apply` reste préservé (ADR-0006 point 4).
**Dépend de :** Phase 34 (vocabulaire `relation`), Phase 35 (format d'affichage `ls` de référence).

## Contexte à lire
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `renderTicketMarkdown()` — la section de chaque
  relation nommée produit aujourd'hui des puces `` - `id` title `` ; `TICKET_COLUMNS`/`toDisplayRow()` pour les
  colonnes de référence d'un `ticket ls`.
- `src/interfaces/cli/utils/ticket-markdown.ts` : `parseTicketMarkdown()` — `RELATION_BULLET` (regex de puce
  actuelle) à remplacer par une lecture de tableau ; c'est l'inverse exact de `renderTicketMarkdown`.
- `src/interfaces/cli/utils/markdown-table.ts` : `parseMarkdownTable()` n'accepte **qu'une seule ligne de
  données** (contrat adapté à l'export d'une seule entité organisation/projet/statut/type/user) — **pas
  directement réutilisable tel quel** pour une table multi-lignes de tickets reliés ; une analyse de table
  dédiée (header + séparateur + N lignes) est nécessaire dans `ticket-markdown.ts`, sans toucher au contrat
  existant de `markdown-table.ts` (utilisé ailleurs pour l'aller-retour des autres modèles).
- `src/interfaces/cli/utils/output-formatter.ts` : `formatRows(rows, columns, {format: "md"})` déjà capable de
  produire un tableau Markdown à partir de lignes, réutilisable pour construire la table de chaque relation.

## Contraintes
- Chaque section de relation (`##### <relationName>`) contient un tableau Markdown des tickets reliés, mêmes
  colonnes qu'un `ticket ls` **sans** les colonnes `fields`/`relations` (pour éviter toute récursion/surcharge :
  `type`, `id`, `status`, `title`, `createdAt`).
- `parseTicketMarkdown` lit ce tableau (header + séparateur + N lignes de données) et en extrait au minimum la
  colonne `id` par ligne, pour reconstruire `{relationName, childTicketId}` — les autres colonnes
  (type/status/title/createdAt) sont ignorées à la lecture (dérivées, pas des données d'entrée, exactement comme
  aujourd'hui où seul l'id de la puce est exploité).
- Une table vide (relation déclarée sans aucun ticket relié) ne doit pas faire planter le parseur : section
  absente ou tableau à zéro ligne de données doivent être gérés sans erreur.
- Ne pas modifier `markdown-table.ts` (utilisé par les autres modèles pour un contrat différent, à une seule
  ligne) : la lecture multi-lignes est spécifique à `ticket-markdown.ts`.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | `renderTicketMarkdown` : tableau Markdown par relation au lieu de puces | `ticket.command.ts` | Test manuel |
| 2 | `parseTicketMarkdown` : lecture de tableau multi-lignes par section | `ticket-markdown.ts` (+ `.test.ts`) | Tests unitaires |

## Critères d'acceptation
- [ ] `tea cat <id> --md`/`tea export <id> --md` affichent chaque relation sous forme de tableau Markdown
  (mêmes colonnes qu'un `ticket ls`, sans `fields`/`relations`).
- [ ] `tea export <id> --md` suivi de `tea apply <fichier>` sans modification est un no-op (aucune relation
  dupliquée, aller-retour préservé — même garantie qu'avant ce ticket).
- [ ] Une relation sans ticket relié ne fait pas échouer le parsing.
- [ ] Tous les tests existants passent (notamment `ticket-markdown.test.ts`).

## Vérification
    npm test
    npm run build
    node dist/index.js export <id> --md --output /tmp/opencode/ticket.md
    cat /tmp/opencode/ticket.md
    node dist/index.js apply /tmp/opencode/ticket.md

## Hors périmètre
- Affichage différencié par type de champ (Phase 50).
- Toute colonne supplémentaire (fields/relations imbriqués) dans la table des tickets reliés.

## Risques
Le contrat d'aller-retour Markdown (ADR-0006 point 4) est strict : vérifier explicitement le round-trip
`export --md` → `apply` sur un ticket ayant plusieurs relations nommées, pas seulement une.

## Questions / blocage
Aucun.
