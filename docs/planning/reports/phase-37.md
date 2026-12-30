# Rapport — Phase 37 : CI GitHub Actions (tests unitaires)

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Un workflow GitHub Actions exécute `npm ci` puis `npm test` (vitest) sur chaque `push` et chaque
   `pull_request`, sur toutes les branches. Un seul job, aucune base de données externe.
2. **Fichiers clés.**
   - `.github/workflows/ci.yml` (nouveau) : job `test` sur `ubuntu-latest`, `actions/checkout@v4`,
     `actions/setup-node@v4` (Node `20.x`, aligné sur `engines.node >=20.0.0`, cache npm), `npm ci`, `npm test`.
   - `.gitignore` : voir « Écart » ci-dessous.
3. **Décisions.** Cache npm activé via `setup-node` (le lockfile existe, gain gratuit, aucune configuration en plus).
   Pas de `npm run build`, pas de matrice Node, conformément à la fiche.
4. **Écart avec la fiche — `.gitignore`.** Le fichier ignorait le répertoire `.github` en entier (section « Ai »),
   ce qui empêchait de versionner le workflow. La ligne `.github` a été remplacée par `.github/*` suivi de
   `!.github/workflows/` : seul `workflows/` est désormais suivi, le reste de `.github` reste ignoré. À valider en
   relecture.
5. **Tests.** Aucun nouveau test (fichier de configuration CI). `npm test` → 37 fichiers, 327 tests, 327 passants.
6. **Vérifié.**
   - `npm test` en local → 327/327.
   - `git check-ignore .github/workflows/ci.yml` → non ignoré.
   - Après push (commit `ec84a35`), l'API GitHub montre deux runs du workflow `CI`, tous deux `completed` /
     `success` : événement `push` et événement `pull_request`
     (https://github.com/RomainGuillaume/tool-teapot/actions/runs/52814749153 et
     https://github.com/RomainGuillaume/tool-teapot/actions/runs/52814748950).
   - `better-sqlite3` s'installe sans configuration supplémentaire sur `ubuntu-latest` (le risque de la fiche ne s'est
     pas réalisé).
7. **Limites.** Pas de lint YAML local (aucun outil installé) ; la validité est établie par l'exécution réelle du
   workflow sur GitHub.
8. **Risques et découvertes.** Le `.gitignore` excluait `.github` : tout futur fichier hors `workflows/` (ex.
   `CODEOWNERS`, templates d'issues) restera ignoré tant que la règle ne sera pas ajustée.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
