# Rapport — Phase 23 : Mécanisme générique d'input (interactif / JSON / fichier)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Brique transverse de l'ADR-0006 : un schéma Zod "input" par modèle mutable (`ticket`,
   `ticket-type`, `status`, `organization`, `project`, `user`), un parseur Markdown générique "table à une ligne"
   ↔ objet, et l'utilitaire `resolveInput(arg, schema, mode)` qui détecte le mode voulu (interactif / JSON /
   fichier JSON / fichier Markdown) dans l'ordre fixé par l'ADR, valide contre le schéma, et produit des erreurs
   détaillées. Aucune commande CLI n'est branchée à ce stade (Phases 25 à 30).
2. **Fichiers clés.**
   - `src/core/entities/{organization,project,user,status,ticket-type,ticket}/*.input-schema.ts` (+ `.test.ts`) :
     un schéma `create*InputSchema` (champs obligatoires, sans `id`/`createdAt`/`updatedAt`) et un schéma
     `update*InputSchema` (tous les champs optionnels) par modèle. `project`/`type`/`status` sont résolus par
     slug plutôt que par id dans le schéma `ticket` (ADR-0006 point 4) ; les schémas `update` incluent un champ
     d'identification optionnel (`slug` pour `status`/`ticket-type`, `id` pour `ticket`) utilisé par `apply`
     (Phases 26/28/30), ignoré sans effet par les commandes `update <id>` qui reçoivent déjà leur identifiant en
     argument positionnel. La gestion des champs d'un type (ajout/suppression, Phase 27) est explicitement hors
     du schéma `ticket-type` (une table Markdown à une ligne ne peut pas représenter une liste de champs).
   - `src/interfaces/cli/utils/markdown-table.ts` (+ `.test.ts`) : `parseMarkdownTable` (bas niveau : en-têtes +
     séparateur + **exactement** une ligne de données) et `markdownTableToObject` (vérifie que les colonnes
     correspondent exactement aux clés du schéma, rejette colonnes manquantes/inconnues, cellule vide → valeur
     absente pour les champs optionnels).
   - `src/interfaces/cli/utils/resolve-input.ts` (+ `.test.ts`) : `resolveInput(arg, schema, mode)`, résolution
     dans l'ordre interactif → JSON → fichier (`.json`/`.md`/`.markdown`) → erreur détaillée ; en mode `"update"`,
     exige qu'au moins une clé soit présente après validation. `InputResolutionError` dédiée, message systématique
     citant la source (« JSON argument », « JSON file "<path>" », « Markdown file "<path>" ») et le détail Zod
     (`path: message` par champ en cause).
3. **Décisions.**
   - **Schéma `ticket` par slugs, pas par ids.** Conforme à l'ADR-0006 point 4 (« complétée par type/status
     résolus par slug plutôt que par id ») et à l'UX déjà existante (`--project <slug>`) : `project`/`type`/
     `status` sont des chaînes de slug dans le schéma d'input, la résolution slug → id restera à la charge de la
     commande CLI qui consomme `resolveInput` (Phase 25), pas de ce schéma.
   - **Champ d'identification optionnel dans les schémas `update`.** Plutôt que deux schémas distincts par
     modèle pour `update <id>` et pour `apply <file>`, un seul schéma `update*InputSchema` sert aux deux usages
     (ADR-0006 point 3 : « ce schéma est la seule source de vérité… pas de double logique divergente ») ; le
     champ d'identification est optionnel et simplement ignoré par les commandes qui reçoivent déjà l'identifiant
     en argument positionnel.
   - **`resolveInput` asynchrone.** La lecture de fichier (`.json`/`.md`) est asynchrone (`fsp.readFile`) ; le
     mode JSON inline reste synchrone en interne mais la fonction retourne toujours une `Promise` pour une API
     uniforme, cohérente avec son usage futur dans des actions `commander` déjà asynchrones.
4. **Écart avec la fiche.** Aucun.
5. **Tests.** `npm test` → 31 fichiers, 287 tests, 286 passants ; l'unique échec (`cli.test.ts`, préexistant,
   cf. Phase 21) est sans lien. 46 nouveaux tests : 24 sur les 6 paires de schémas d'input, 8 sur
   `markdown-table.ts` (dont un test d'aller-retour objet → Markdown → objet via `formatRows`), 9 sur
   `resolve-input.ts` (les 4 critères d'acceptation, plus les cas limites JSON structurellement invalide,
   fichier JSON/Markdown valide, extension non supportée).
6. **Vérifié.**
   - `npx tsc --noEmit` → OK, aucune erreur de compilation.
   - `npm test` → 286/287 (échec préexistant confirmé non lié).
   - `npm run build` → OK.
7. **Limites.** Comme prévu par la fiche, aucune commande CLI ne consomme encore `resolveInput` ni les schémas
   d'input (branchement en Phases 25 à 30) ; `export`/`apply` ne sont pas non plus implémentés ici.
8. **Risques et découvertes.** Le risque anticipé par la fiche (alignement strict du parseur Markdown générique
   sur `formatRows`) est couvert par un test d'aller-retour dédié (`markdown-table.test.ts`) ; aucun écart constaté
   entre les deux à ce stade (Phase 24, qui stylise le rendu Markdown affiché, ne change pas sa structure brute
   sous-jacente).

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
