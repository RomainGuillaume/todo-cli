# Rapport — Phase 45 : commande pour changer l'utilisateur actif

**Modèle :** claude-sonnet-5-5 · **Résultat :** terminé

1. **Réalisé.** Nouvelle sous-commande `tea user use <idOrName>` : résout l'utilisateur avec `resolveSingleUser`
   (id ou nom), persiste `currentUserId` dans la config et confirme par `✔ - Active user set to "<nom>" (id <id>)`.
2. **Fichiers clés.** `src/interfaces/cli/commands/user/user.command.ts` (commande `useUserCommand`, helper
   `projectConfigDefinesCurrentUser`, enregistrement dans le groupe `user`).
3. **Décisions.** Le fichier projet (`TEA_FILE`/`teapot.json`) l'emporte sur le fichier utilisateur au chargement de
   la config. La commande écrit donc dans le fichier projet si celui-ci définit déjà `currentUserId` (cas d'un
   `tea init` solo), sinon dans le fichier utilisateur (`ConfigService.save()`).
4. **Écarts avec la fiche (à valider en relecture).** La fiche mentionne uniquement `ConfigService.save()`. Avec ce
   seul appel, un `currentUserId` déjà présent dans le fichier projet aurait masqué le changement ; d'où le choix
   de `saveProject()` dans ce cas.
5. **Tests.** `npm test` → 42 fichiers, 400 tests, tous passants. Pas de test automatisé ajouté (la fiche prévoit
   un test manuel).
6. **Vérifié.** `npm run build` passe. Manuel sur configuration temporaire : `user use Alice` puis `user use 2`
   mettent à jour `currentUserId` (fichier utilisateur) ; avec un `teapot.json` définissant `currentUserId`, c'est ce
   fichier qui est mis à jour ; un nom inconnu ou ambigu affiche une erreur claire, code de sortie 1, config inchangée.
7. **Limites.** Aucune validation de l'appartenance de l'utilisateur à une organisation donnée.
8. **Risques et découvertes.** `config use` écrit dans le fichier utilisateur seulement : mêmes risques de masquage par
   le fichier projet pour ses préférences, hors périmètre ici.

## Revue
**Relecteur :** — · **Verdict :** en attente de relecture.
