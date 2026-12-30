# ADR-0007 — Utilisateur agissant et audit créé/modifié par

- **Statut :** accepté
- **Date :** 2026-12-30
- **Phase :** 42, 43, 44, 45 (Lot 6.1)

## Contexte

Le Lot 6.1 demande d'ajouter, en plus de `createdAt`/`updatedAt` déjà présents sur `Entity`, le nom de
l'utilisateur ayant créé et celui ayant modifié en dernier chaque modèle. Le projet a vocation à être réutilisé un
jour derrière une API web (cf. ADR-0004, scénario `solo-remote`/« entreprise »), où la notion d'« utilisateur
agissant » change de nature : un utilisateur HTTP authentifié par requête, au lieu du `currentUserId` unique posé
en config CLI par `tea init` (à la façon d'un `git config user.*` global, un seul utilisateur actif par poste).

## Décision

1. Introduire un port `ActingUserPort` (`src/core/ports/`) exposant `getCurrentUserId(): Id | null`, seule source
   autorisée pour résoudre « qui agit » au moment d'une mutation. Aucun repository/use-case/commande ne doit lire
   `ConfigService`/`currentUserId` directement pour l'audit — uniquement via ce port, au même titre que `ILoggerPort`
   déjà utilisé dans le projet pour isoler un point de variation technique.
2. Implémentation CLI (seule fournie dans ce lot) : adaptateur backé par `ConfigService.currentUserId`, identique
   pour toute la session CLI. Une future implémentation « API web » (hors périmètre de ce lot) fournira l'utilisateur
   authentifié de la requête, sans toucher au port ni aux use-cases qui le consomment.
3. `Entity` gagne deux champs `createdByUserId: Id | null` et `updatedByUserId: Id | null` — nullables : les lignes
   déjà existantes en base n'ont pas d'auteur connu, pas de rétro-attribution inventée. Chaque création pose
   `createdByUserId` (figé) et `updatedByUserId` (égal au créateur) ; chaque mise à jour ne réécrit que
   `updatedByUserId`.
4. Les commandes `cat`/`show`/`export` affichent le nom de l'utilisateur (résolu via `UserRepository`) à côté de
   `createdAt`/`updatedAt`, sur le même principe que l'affichage déjà existant de ces deux dates ; `null` s'affiche
   comme une valeur vide, pas comme une erreur.
5. Une nouvelle commande CLI (Phase 45) permet de changer l'utilisateur actif sans relancer `tea init`, en
   réécrivant `currentUserId` dans la config.

## Alternatives écartées

- Lire `ConfigService.currentUserId` directement dans chaque repository/use-case : écarté, rendrait un futur
  portage API impossible sans réécrire tous les appelants ; le port isole ce point de variation dès maintenant.
- Rendre `createdByUserId` obligatoire et rétro-attribuer les lignes existantes à un utilisateur « système »
  fictif : écarté, inventerait une attribution fausse ; `null` affiché comme vide est plus honnête.
- Implémenter dès ce lot la résolution « un utilisateur par requête » côté API : hors périmètre, aucune API HTTP
  n'existe encore dans ce projet (CLI uniquement à ce stade).
- Un vrai mécanisme multi-session/authentification CLI (login/logout) : non demandé, hors périmètre ; un seul
  utilisateur actif à la fois par configuration, changeable par commande, suffit (cf. réponse du lead).

## Conséquences

- Phase 42 introduit le port et son adaptateur CLI.
- Phases 43 et 44 ajoutent les colonnes d'audit et leur affichage, modèle par modèle.
- Phase 45 ajoute la commande de changement d'utilisateur actif.
- Un futur lot « API » pourra fournir une autre implémentation d'`ActingUserPort` sans migration supplémentaire
  sur les entités.

## Addendum (phase 53)
Le point 4 est précisé : le nom du créateur et du dernier modificateur est affiché par `cat`/`show` pour les six
modèles, et exporté par `export --json` pour tous. En `export --md`, seul le ticket l'affiche (lignes de métadonnées
ignorées par `apply`) ; pour `type`, `org`, `project`, `status` et `user`, le Markdown reste un tableau mono-ligne
strictement égal au schéma d'entrée relu par `apply` (ADR-0006 point 4) et ne porte donc pas l'audit.
