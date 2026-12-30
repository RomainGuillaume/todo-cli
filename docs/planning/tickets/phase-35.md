# Phase 35 — `ticket ls`/`cat` et `type ls` : fields toujours affichés, nouveau format sans parenthèses

**Statut :** à faire
**Lot :** [6.1](../lots/lot-6-suite-correction.md) · **Type :** feature
**Niveau :** moyen · **Rapport :** `../reports/phase-35.md`

**Objectif :** `tea ls`/`tea cat` affichent la colonne `fields` d'un ticket pour **tous** les champs déclarés par
son type, y compris ceux sans valeur (aujourd'hui, seules les clés présentes dans `ticket.fields` apparaissent) ;
le format d'affichage des paires nom/valeur (fields) et nom/compte (relations, total de `type ls`) perd ses
parenthèses enveloppantes, au profit d'une liste `nom: valeur;`/`N nom;` à plat.
**Dépend de :** Phase 34 (vocabulaire `relation` déjà en place).

## Contexte à lire
- `src/interfaces/cli/utils/output-formatter.ts` : `formatListTotals` (format `(N label;)` actuel, à passer en `N
  label;` sans parenthèses, utilisée à la fois par `ticket ls` et `type ls`), `formatList` (liste à puces,
  inchangée).
- `src/interfaces/cli/commands/ticket/ticket.command.ts` : `toDisplayRow()` (colonne `relations` de `ls`),
  `showTicketCommand` (ligne `fields`/`relations` de `cat`, aujourd'hui `fields: ticket.fields` brut et
  `relations: formatList(...)`).
- `src/interfaces/cli/commands/ticket-type/ticket-type.command.ts` : `toDisplayRow()` (colonne `fields` de `type
  ls`, aujourd'hui `formatListTotals([{label: "fields", count: ...}])`).
- `src/core/entities/ticket-field/ticket-field.entity.ts`, `ticket-field-content.type.ts` : un champ déclaré a un
  `name`/`label` et une valeur par défaut (`content._value`) ; un ticket ne stocke dans `ticket.fields` que les
  clés qui ont effectivement une valeur.
- `src/infrastructure/databases/sqlite/repositories/ticket-field.repository.ts` : `find()` pour lister les champs
  déclarés d'un type.

## Contraintes
- Nouveau format sans parenthèses (décidé par le lot, Q/R) :
  - **Fields** (`ticket ls`/`cat`) : une paire `label: valeur;` par champ **déclaré** par le type du ticket (pas
    seulement les clés présentes dans `ticket.fields`), dans l'ordre de déclaration ; valeur affichée vide quand
    le champ n'a pas de valeur pour ce ticket. Exemple : `priority: ; points: 5;`.
  - **Relations** (`ticket ls`/`cat`) : une paire `N nom;` par nom de relation réellement présent sur ce ticket
    (pas de nom inventé à 0 pour une relation qui n'existe pas sur ce ticket précis), dans l'ordre de première
    apparition. Exemple : `1 blocks; 2 depends-on;`.
  - `type ls` : la colonne `fields` passe de `(N fields;)` à `N fields;` — un seul total, pas de paires nom/valeur
    (un type ne porte pas de valeur, cf. Analyse du lot).
- `formatListTotals` perd ses parenthèses enveloppantes ; une seule fonction, partagée par `ticket ls` (relations)
  et `type ls` (fields), pas de logique dupliquée.
- Nouvelle fonction dédiée dans `output-formatter.ts` pour le format `label: valeur;` des fields (sémantique
  différente de `formatListTotals` : une valeur, pas un compte).
- `ticket cat` construit sa ligne `fields` à partir des champs déclarés du type (comme `ls`), pas du JSON brut
  `ticket.fields` actuel, pour que les champs sans valeur apparaissent aussi en détail.
- Aucun changement du format `export`/`apply` JSON (`ticket.fields` reste l'objet brut stocké, pour l'aller-retour
  ADR-0006) : seul l'affichage `ls`/`cat` change, pas la persistance ni l'export machine-readable.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Retirer les parenthèses de `formatListTotals` | `output-formatter.ts` (+ `.test.ts`) | Tests unitaires mis à jour |
| 2 | Ajouter une fonction de formatage `label: valeur;` pour les fields | `output-formatter.ts` (+ `.test.ts`) | Tests unitaires |
| 3 | `ticket ls`/`toDisplayRow` : colonne `fields` à partir des champs déclarés du type (valeurs vides incluses) | `ticket.command.ts` | Test manuel |
| 4 | `ticket cat` : ligne `fields` au même format que `ls` | `ticket.command.ts` | Test manuel |
| 5 | `type ls` : colonne `fields` sans parenthèses | `ticket-type.command.ts` | Test manuel |

## Critères d'acceptation
- [ ] `tea ls` affiche une colonne `fields` listant tous les champs déclarés du type de chaque ticket, y compris
  ceux sans valeur (valeur vide), au format `label: valeur;` sans parenthèses.
- [ ] `tea ls` affiche une colonne `relations` au format `N nom;` par relation présente, sans parenthèses.
- [ ] `tea cat <id>` affiche la même chose en détail (même contenu que `ls`, juste en vue complète).
- [ ] `tea type ls` affiche sa colonne `fields` au format `N fields;` sans parenthèses.
- [ ] `tea export`/`tea apply` restent inchangés (format JSON non affecté).
- [ ] Tous les tests existants passent après adaptation du format.

## Vérification
    npm test
    npm run build
    node dist/index.js ls
    node dist/index.js cat <id>
    node dist/index.js type ls

## Hors périmètre
- Rendu Markdown (`export --md`/`cat --md`) des relations façon tableau `ls` : Phase 49.
- Affichage différencié par type de champ (couleurs) : Phase 50.
- Colonne dynamique par field/relation (une colonne par nom) : écarté par le lot.

## Risques
Les tests existants qui dépendent de l'ancien format `(N relations;)`/`(N fields;)` sont à ajuster ; aucun
comportement au-delà du contrat ci-dessus n'a besoin d'être préservé.

## Questions / blocage
Aucun.
