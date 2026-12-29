# Phase 7 — Utilitaire CLI commun : formats de sortie et filtres

**Statut :** à faire
**Lot :** [2](../lots/lot-2-socle-organisationnel.md) · **Type :** feature
**Niveau :** difficile · **Rapport :** `../reports/phase-7.md`

**Objectif :** fournir un utilitaire CLI réutilisable pour afficher des listes/détails en table lisible, JSON ou
Markdown (avec écriture optionnelle dans un fichier), et un parseur de filtres générique, pour éviter de dupliquer
cette logique dans chaque commande `ls`/`cat` (Organization, Project, User, puis TicketType, Status, Ticket).
**Dépend de :** —

## Contexte à lire
- `exemples/README.md` Point 7 (section « Il doit être aussi possible de lister... ») : exemples de `--format`,
  `--output`, `--filter`.
- `src/core/queries/query.type.ts` : type `Query<T>` à étendre pour porter des filtres génériques.
- `src/interfaces/cli/utils/database-aware.ts` : style des utilitaires CLI existants.
- `src/core/data/paginated-response.type.ts` : structure déjà renvoyée par les `find()` de repository.

## Contraintes
- Pas de dépendance au contenu métier d'une entité précise : l'utilitaire prend des lignes déjà aplaties (tableau
  d'objets) et des colonnes à afficher, fournies par l'appelant.
- Formats supportés : table (par défaut, lisible terminal), `json` (alias `--json`), `markdown`/`md` (alias `--md`).
- `--output <file>` écrit le résultat formaté dans un fichier au lieu de la sortie standard.
- Le parseur de filtres doit gérer au minimum les opérateurs `=`, `>=`, `<=` sur des valeurs littérales, et une
  valeur de type expression régulière simple pour les champs texte (cf. exemple `name=.serSto.[a-z]`). Erreurs de
  syntaxe de filtre → message clair, pas de crash.

## Tâches
| # | Tâche | Fichiers | Test attendu |
|---|---|---|---|
| 1 | Écrire les tests du formatteur (table/json/markdown/output fichier) | `src/interfaces/cli/utils/output-formatter.test.ts` | Échec initial |
| 2 | Implémenter `formatRows`/`writeOutput` | `src/interfaces/cli/utils/output-formatter.ts` | Tests verts |
| 3 | Écrire les tests du parseur de filtres (opérateurs, erreurs de syntaxe) | `src/interfaces/cli/utils/filter-parser.test.ts` | Échec initial |
| 4 | Implémenter `parseFilterOption` (chaîne `--filter` → structure générique) | `src/interfaces/cli/utils/filter-parser.ts` | Tests verts |
| 5 | Étendre `Query<T>` pour porter des filtres génériques (`$filters`) | `src/core/queries/query.type.ts` | Compilation |

## Critères d'acceptation
- [ ] `formatRows(rows, columns, {format: "json"})` produit un JSON valide des lignes fournies.
- [ ] `formatRows(rows, columns, {format: "markdown"})` produit un tableau Markdown valide.
- [ ] `parseFilterOption('slug=ticket, date>=2026/10/01, name=.serSto.[a-z]')` retourne une structure exploitable
  sans lever d'exception, et une syntaxe invalide retourne une erreur explicite (pas une exception non gérée).

## Vérification
    npm test
    npm run build

## Hors périmètre
- Le câblage de ces utilitaires dans une commande CLI concrète (fait en Phases 8, 9, 10, 14, 16, 18).
- La traduction des filtres génériques en clauses SQL (chaque repository consommateur fait sa propre traduction
  `$filters` → requête Knex, dans sa propre phase).

## Risques
Le parseur de filtres est la partie la plus délicate : garder une grammaire volontairement simple (liste de
`champ opérateur valeur` séparés par des virgules) plutôt que d'essayer de couvrir tous les cas dès cette phase.

## Questions / blocage
Aucun.
