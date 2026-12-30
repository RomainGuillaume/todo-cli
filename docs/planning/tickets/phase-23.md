# Phase 23 — Mécanisme générique d'input (interactif / JSON / fichier)

**Statut :** à faire
**Lot :** [6](../lots/lot-6-suite.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-23.md`

**Objectif :** fournir l'utilitaire partagé qui détecte, pour un argument optionnel final, le mode voulu
(interactif / JSON / fichier JSON / fichier Markdown), le valide contre un schéma Zod "input", et produit des
erreurs détaillées. Cette phase livre la brique transverse ; elle ne branche encore aucune commande CLI
existante (cf. Phases 25 à 29).
**Dépend de :** ADR-0006.

## Contexte à lire
- `docs/planning/adr/ADR-0006-mecanisme-input-generique-export-apply.md` : contrat complet (ordre de résolution
  des modes, contrat Markdown, portée).
- `src/infrastructure/adapters/config/schema.ts` : exemple existant de schéma Zod avec erreurs détaillées
  (`safeParse`, `ZodIssueCode`) à reprendre comme style.
- `src/interfaces/cli/utils/output-formatter.ts` : forme des lignes affichées en Markdown (`formatAsMarkdown`),
  à réutiliser comme référence pour le parseur Markdown → objet (table à une ligne).
- `src/core/entities/*/create/*.entity.ts`, `update/*.entity.ts` : formes des entités `Create*`/`Update*` dont
  les schémas Zod "input" doivent être le pendant validable (sans dupliquer les types TypeScript existants si un
  schéma Zod peut aussi servir de source de vérité au typage).

## Contraintes
- Résolution du mode dans l'ordre fixé par l'ADR-0006 (aucun argument → interactif ; JSON valide → JSON ; fichier
  existant → JSON ou Markdown selon l'extension ; sinon erreur détaillée).
- Le parseur Markdown générique (table à une ligne, en-têtes = clés du schéma) doit rejeter explicitement une
  table avec des colonnes manquantes/inconnues ou plusieurs lignes de données.
- Les erreurs renvoyées doivent nommer précisément ce qui a été tenté et pourquoi chaque mode a échoué (pas de
  message générique du type "entrée invalide").
- Ne pas modifier les entités `Create*`/`Update*` existantes ni les use cases : cette phase ajoute des schémas et
  un utilitaire, sans toucher aux commandes CLI.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Schémas Zod "input" (create/update) pour `ticket`, `ticket-type`, `status`, `organization`, `project`, `user` | `src/core/entities/*/*.input-schema.ts` (ou équivalent par modèle) | Tests verts |
| 2 | Parseur Markdown générique "table à une ligne" ↔ objet | `src/interfaces/cli/utils/markdown-table.ts` (+ `.test.ts`) | Tests verts |
| 3 | Utilitaire `resolveInput(arg, schema, { mode: "create" \| "update" })` implémentant la résolution des 3 modes + erreurs détaillées | `src/interfaces/cli/utils/resolve-input.ts` (+ `.test.ts`) | Tests verts |

## Critères d'acceptation
- [ ] Sans argument, `resolveInput` signale le mode interactif (aucune validation, laisse l'appelant faire ses
  prompts).
- [ ] Avec un JSON valide mais ne correspondant pas au schéma, l'erreur détaillée liste les champs en cause.
- [ ] Avec un chemin de fichier `.json` ou `.md` existant, le contenu est lu, parsé selon l'extension, et validé.
- [ ] Avec un argument qui n'est ni un JSON valide ni un fichier existant, l'erreur mentionne les deux tentatives
  et pourquoi elles ont échoué.

## Vérification
    npm test
    npm run build

## Hors périmètre
- Branchement sur une commande CLI réelle (Phases 25 à 29).
- Commandes `export`/`apply` (Phases 26, 28, 29).

## Risques
Le parseur Markdown générique doit rester strictement aligné sur ce que produit déjà `formatRows` (Phase 24 le
fait évoluer visuellement mais pas structurellement) : à vérifier par un test d'aller-retour (objet → markdown →
objet).

## Questions / blocage
Aucun.
