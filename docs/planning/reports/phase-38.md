# Rapport — Phase 38 : préférences CLI (schéma, `tea config use`, `tea config show`)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** `Config`/`configSchema` portent trois préférences optionnelles (`currentProjectSlug`,
   `currentOrganizationSlug`, `defaultOutputFormat`). La nouvelle commande `tea config use` les persiste dans le
   fichier de config **utilisateur** via `configService.save()`. `tea config show` les affiche. `config` n'est plus
   globalement marqué sans base : seuls `show` et `init` le sont.
2. **Fichiers clés.**
   - `src/infrastructure/adapters/config/type.ts`, `schema.ts` : trois champs optionnels, `defaultOutputFormat` en
     union locale `"table" | "json" | "md"` (aucun import depuis `interfaces/cli`).
   - `src/infrastructure/adapters/config/config.service.ts` : voir « Écart ».
   - `src/interfaces/cli/utils/config-use.ts` (nouveau) : `planConfigUse`, fonction pure qui valide les valeurs et
     applique les règles de cohérence.
   - `src/interfaces/cli/commands/config/config.command.ts` : sous-commande `use`, `withoutDatabase()` posé sur
     `show` et `init`.
   - `src/interfaces/cli/index.ts` : `configCommand` n'est plus enveloppé par `withoutDatabase()`.
3. **Décisions.**
   - `none` pour `--project`/`--organization` efface la préférence (clé retirée du fichier : `JSON.stringify`
     supprime la valeur `undefined`, les autres clés sont conservées).
   - `--project <slug>` aligne `currentOrganizationSlug` sur l'organisation du projet.
   - `--organization <slug>` efface `currentProjectSlug` si le projet courant n'appartient pas à cette organisation
     ou n'existe plus.
   - `--organization none` seul n'efface pas le projet courant, et `--project none` seul garde l'organisation (la
     fiche ne demande de lier les deux qu'à la sélection).
   - Combinaisons dans un même appel : `--project` et `--organization` incompatibles (y compris `--organization
     none` avec un projet) donnent une erreur ; `--project none --organization <slug>` est accepté.
   - Une erreur de validation (slug inconnu, format invalide, aucune option) affiche `Error: …`, met le code de
     sortie à 1 et ne persiste rien.
   - `--format` n'accepte que `table`, `json`, `md` (pas d'alias `markdown`, contrairement aux commandes de listing).
4. **Écart avec la fiche — `ConfigService._mergeFileConfig`.** `load()` ne recopiait qu'une liste fixe de clés du
   fichier. Sans changement, les préférences persistées n'auraient pas été relues, donc absentes de `config show`
   (la fiche supposait qu'étendre le schéma suffisait). Trois blocs `if (… !== undefined)` ont été ajoutés dans
   `config.service.ts`. À valider en relecture.
5. **Tests.**
   - `schema.spec.ts` (nouveau, 4 tests) : champs optionnels, valeurs valides, format et slug vides rejetés.
   - `config-use.spec.ts` (nouveau, 15 tests) : règles de cohérence, `none`, erreurs, absence de persistance.
   - `config.service.spec.ts` (+2) : lecture des préférences depuis le fichier, suppression d'une clé `undefined`.
   - `cli.test.ts` (+2) : parcours complet `config use`/`config show` et refus des slugs inconnus avec fichier
     inchangé.
   - `npm test` → 39 fichiers, 349 tests, 349 passants (avant : 37 / 327).
6. **Vérifié.** `npm run build` passe. Manuellement, avec une base jetable sous `/tmp/opencode` : `config init` et
   `config show` ne créent aucune base (seul `config.json` existe) ; après création de deux organisations et d'un
   projet, `config use --project core` persiste `core`/`acme` et `config show` les affiche ; `--organization globex`
   efface le projet ; `--organization none` efface l'organisation ; `--format xml`, `--project ghost` et l'appel sans
   option sortent avec le code 1.
7. **Limites.** Rien ne consomme encore ces préférences (Phases 39 et 40). `find()` des dépôts est utilisé sans
   pagination explicite, comme `resolveCurrentProject`. Pas de surcharge par variable d'environnement
   (`TEA_*`) pour ces trois clés.
8. **Risques et découvertes.** Le test CLI de bout en bout enchaîne plusieurs processus (~6 s) ; chaque appel a le
   timeout de 5 s déjà appliqué à `run`. Les préférences vivent dans le fichier utilisateur : un fichier projet
   (`teapot.json`) qui les définirait les surchargerait au chargement.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
