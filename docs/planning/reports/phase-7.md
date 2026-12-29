# Rapport — Phase 7 : Utilitaire CLI commun : formats de sortie et filtres

**Modèle :** anthropic/claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Deux utilitaires CLI indépendants, sans dépendance au contenu métier d'une entité précise : un
   formatteur de lignes aplaties (table lisible par défaut, `json`, `markdown`/`md`, plus une fonction d'écriture
   fichier séparée) et un parseur de filtres génériques (`champ opérateur valeur` séparés par des virgules,
   opérateurs `=`, `>=`, `<=`, valeur texte acceptée telle quelle y compris sous forme d'expression régulière
   simple). `Query<T>` étendu avec un champ `$filters` optionnel générique.
2. **Fichiers clés.**
   - `src/interfaces/cli/utils/output-formatter.ts` (+ `.test.ts`) : `formatRows(rows, columns, {format})` (table
     par défaut, `json` et `markdown`/`md`, projection des lignes sur les `columns` demandées) et
     `writeOutput(content, filePath)` (écriture fichier async via `node:fs/promises`), fonctions pures exportées,
     pas de classe.
   - `src/interfaces/cli/utils/filter-parser.ts` (+ `.test.ts`) : `parseFilterOption(input)` → `FilterParseResult`
     (`{ok: true, filters: FilterExpression[]}` ou `{ok: false, error: string}`), jamais d'exception non gérée.
   - `src/core/queries/filter-expression.type.ts` (nouveau) : types partagés `FilterOperator`/`FilterExpression`,
     placés dans `core/queries` (et non dans `interfaces/cli/utils`) pour que `Query<T>` puisse les référencer sans
     que le cœur métier dépende de la couche interfaces (architecture hexagonale).
   - `src/core/queries/query.type.ts` : ajout de `$filters?: FilterExpression[]`, champ optionnel ne cassant pas
     `TicketTypeQuery`/`TicketFieldQuery`/`OrganizationQuery` existants.
3. **Décisions.**
   - Le type `FilterExpression` est défini dans `core/queries` plutôt que dans `interfaces/cli/utils/filter-parser.ts`
     comme suggéré en alternative par le ticket, pour respecter l'architecture hexagonale (le cœur ne doit pas
     dépendre de la couche interfaces) ; `filter-parser.ts` l'importe depuis `core/queries`.
   - Pas d'exception dédiée créée pour les erreurs de syntaxe de filtre : aucune exception de catégorie `VALIDATION`
     n'existait déjà dans `src/core/errors/`, et un résultat `{ok: false, error}` suffit pour cet utilitaire pur
     (pas de couche CLI/useCase à ce stade pour décider de l'affichage de l'erreur) — reste simple, conforme au
     risque identifié dans la fiche.
   - `formatRows` en json/markdown/table projette systématiquement les lignes sur les `columns` fournies (même
     logique dans les trois formats), pour rester cohérent avec le principe « l'appelant fournit les colonnes à
     afficher ».
4. **Écart avec la fiche.** Aucun écart de périmètre. Signatures légèrement adaptées par rapport à l'exemple indicatif
   du prompt (pas de clé `output` dans les options de `formatRows` : l'écriture fichier reste entièrement dans
   `writeOutput`, comme demandé par la fiche — « une fonction pour formatter, une pour écrire »).
5. **Tests.** `npm test` → 13 fichiers, 138 tests, tous verts (dont 14 nouveaux : 7 pour `output-formatter`, 7 pour
   `filter-parser`).
6. **Vérifié.** Commandes lancées :
   - `npm test` → OK (138 passed, aucune régression sur les suites existantes, y compris celles du ticket Phase 4 en
     cours en parallèle).
   - `npm run build` → OK (`tsc` puis post-build).
   - Vérification manuelle des critères d'acceptation : `parseFilterOption('slug=ticket, date>=2026/10/01,
     name=.serSto.[a-z]')` retourne bien les trois expressions attendues sans exception ; une syntaxe invalide
     (`"slug"`, `"=ticket"`, `"slug="`) retourne `{ok: false, error: ...}`.
7. **Limites.** Conformément au hors périmètre de la fiche, ces utilitaires ne sont câblés dans aucune commande CLI
   concrète et la traduction `$filters` → SQL n'est pas traitée ici (laissée aux repositories consommateurs dans
   leurs phases respectives).
8. **Risques et découvertes.** Aucun. Le fichier `src/infrastructure/databases/sqlite/db-sqlite-client.ts` et les
   fichiers sous `src/core/entities/organization/**`, `src/core/ports/repositories/organization.repository.port.ts`
   et les répertoires `organization` sous `src/infrastructure/databases/sqlite/{models,adaptators,repositories,migrations}`
   appartiennent au ticket Phase 4 traité en parallèle et n'ont pas été modifiés ici.

## Revue
**Relecteur :** Claude (reviewer) · **Verdict :** validé
| Gravité | Fichier:ligne | Constat | Correction demandée |
|---|---|---|---|
| — | — | Aucune anomalie bloquante. `formatRows` produit du JSON et du Markdown valides, `writeOutput` écrit bien le fichier, `parseFilterOption` gère `=`, `>=`, `<=` et une valeur regex simple, et retourne `{ok: false, error}` sans exception sur syntaxe invalide. `Query<T>` étendu sans casser les types dérivés existants (`OrganizationQuery`, `ProjectQuery`, `UserQuery`, `TicketTypeQuery`, `TicketFieldQuery`). Pas de dépendance métier dans les utilitaires, pas de classe, code en anglais, commentaires limités à la JSDoc. `npm test` (190 passed, build inclus) et `npm run build` passent. | — |
