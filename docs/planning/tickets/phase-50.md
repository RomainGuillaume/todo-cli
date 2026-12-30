# Phase 50 — Affichage différencié par type de field, contenu en Markdown

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-50.md`

**Objectif :** en table/markdown (jamais en JSON), un champ `number` s'affiche en jaune, un `boolean` en violet,
une `date` au format `📅 YYYY/MM/DD-HH:II:SS` ; confirmer (et documenter, sans redévelopper) que le contenu d'un
ticket est déjà rendu en Markdown.
**Dépend de :** Phase 35 (format `label: valeur;` des fields, point d'insertion de la couleur).

## Contexte à lire
- `src/interfaces/cli/utils/output-formatter.ts` : `formatAsTable()` calcule les largeurs de colonnes avec
  `.length` — **casse** si des séquences ANSI (`chalk`) sont insérées dans une cellule (leur longueur réelle en
  caractères n'est pas leur largeur visible à l'écran). Concerne uniquement `table`/`markdown` (alignement de
  colonnes) ; `json` reste des données brutes, jamais coloré.
- La fonction de formatage des fields introduite en Phase 35 (`label: valeur;`) : point d'insertion de la couleur
  par type de champ.
- `src/core/entities/ticket-field/ticket-field-type.enum.ts` : `TicketFieldTypeEnum` (TEXT, NUMBER, BOOLEAN,
  DATE, ...).
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `renderTicketMarkdown()` (section « Content »,
  `ticket.content` déjà inséré tel quel dans le document Markdown, puis rendu par `marked`/`marked-terminal` à
  l'affichage terminal via `renderForDisplay()`) — à vérifier plutôt qu'à modifier.
- `package.json` : `chalk` déjà présent ; pas de dépendance `string-width`/`strip-ansi` existante.

## Contraintes
- Largeur visible : ajouter un petit utilitaire local (regex de retrait des séquences ANSI, ex.
  `/\u001b\[[0-9;]*m/g`) dans `output-formatter.ts`, utilisé par `formatAsTable()` pour calculer les largeurs de
  colonnes et le padding — **pas de nouvelle dépendance** (`string-width` ou équivalent) pour un besoin aussi
  limité.
- Couleurs (table/markdown uniquement, jamais JSON) :
  - `TicketFieldTypeEnum.NUMBER` → `chalk.yellow`
  - `TicketFieldTypeEnum.BOOLEAN` → `chalk.magenta` (« violet »)
  - `TicketFieldTypeEnum.DATE` → valeur reformatée `📅 YYYY/MM/DD-HH:II:SS` (à partir de la valeur stockée,
    généralement une chaîne ISO), sans couleur additionnelle imposée par la demande (uniquement le format
    `📅 ...`).
  - Champs `TEXT` : inchangés, aucune couleur.
- La coloration s'applique au point où les paires `label: valeur;` des fields sont construites (Phase 35), pas en
  aval dans un formateur générique qui ne connaît plus le type déclaré du champ.
- Markdown (`--md`) : les codes couleur ANSI n'ont pas de sens dans un fichier Markdown écrit sur disque
  (`--output`) — la coloration ne s'applique qu'à l'affichage terminal (`renderForDisplay`), jamais au contenu
  écrit par `--output`, cohérent avec la distinction déjà documentée dans `output-formatter.ts`
  (`renderForDisplay` vs contenu « brut » destiné à un fichier/`apply`).
- Contenu de ticket en Markdown : **tâche de vérification, pas de développement** — confirmer que
  `ticket.content` est bien traité comme du Markdown (déjà le cas via `renderTicketMarkdown` + `marked-terminal`
  à l'affichage terminal), documenter ce constat dans le rapport sans modifier le code si rien ne manque.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Largeur de colonne « visible » (sans ANSI) dans `formatAsTable` | `output-formatter.ts` (+ `.test.ts`) | Tests unitaires |
| 2 | Coloration number/boolean, format `📅` pour date, dans le formatage des fields | `output-formatter.ts`/`ticket.command.ts` (selon où vit la fonction de Phase 35) | Test manuel |
| 3 | Vérifier (sans développer) que le contenu d'un ticket est rendu en Markdown | — | Constat documenté dans le rapport |

## Critères d'acceptation
- [ ] `tea ls`/`tea cat` (format table) affichent un champ `number` en jaune, `boolean` en violet, `date` au
  format `📅 YYYY/MM/DD-HH:II:SS`, sans casser l'alignement des colonnes.
- [ ] Le format JSON (`--json`) n'est jamais coloré/reformaté (valeurs brutes).
- [ ] Un fichier écrit via `--output` (table ou markdown) ne contient aucune séquence ANSI.
- [ ] Le rapport documente la vérification du rendu Markdown du contenu d'un ticket.
- [ ] Tous les tests existants passent.

## Vérification
    npm test
    npm run build
    node dist/index.js ls
    node dist/index.js ls --output /tmp/opencode/ls.txt && cat /tmp/opencode/ls.txt

## Hors périmètre
- Toute nouvelle dépendance de mesure de largeur de texte (`string-width`, etc.).
- Couleur additionnelle sur les champs `TEXT`.

## Risques
Vérifier explicitement, avec un test manuel, qu'un tableau contenant des cellules colorées reste correctement
aligné (c'est le point de régression le plus probable si la largeur visible n'est pas calculée partout où
`.length` est utilisé aujourd'hui).

## Questions / blocage
Aucun.
