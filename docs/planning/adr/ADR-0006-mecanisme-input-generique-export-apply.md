# ADR-0006 — Mécanisme générique d'input (interactif / JSON / fichier) et export/apply

- **Statut :** accepté
- **Date :** 2026-12-30
- **Phase :** 23, 24, 25, 26, 27, 28, 29, 30

## Contexte

Le Lot 6 (Suite) demande un comportement uniforme pour les commandes de création/modification de modèles (ticket,
type de ticket, status, organisation, projet, utilisateur) : un argument optionnel final — interactif par défaut,
acceptant aussi du JSON inline ou un fichier (JSON ou Markdown) — avec un retour d'erreur détaillé en cas de
problème ; ainsi que des commandes symétriques `export`/`apply` basées sur le même contrat de validation, et des
raccourcis `--json`/`--md` partout où `--format` existe déjà. Le besoin touche potentiellement une dizaine de
commandes CLI ; sans décision commune, chaque commande réinventerait sa propre règle de détection de mode.

## Décision

1. **Convention d'argument.** Toute commande de mutation gagne un argument positionnel optionnel final `[input]`,
   après ses arguments obligatoires existants (ex. `tea ticket update <id> [input]`, `tea status add [input]`).

2. **Résolution du mode**, dans cet ordre :
   - Aucun `input` fourni → mode **interactif** (comportement actuel, `@inquirer/prompts`), inchangé.
   - `input` est un JSON valide (le `JSON.parse` réussit) → mode **JSON** : validé contre le schéma d'input Zod du
     modèle (`create` = schéma complet, `update` = schéma partiel, au moins un champ renseigné).
   - Sinon, si `input` désigne un chemin de fichier existant → mode **fichier** : extension `.json` → même
     validation que le mode JSON ; extension `.md`/`.markdown` → parsé selon le contrat Markdown (point 4), puis
     validé contre le même schéma. Toute autre extension est une erreur.
   - Sinon (ni JSON valide, ni fichier trouvé) → erreur détaillée explicitant que l'argument n'est ni un JSON
     valide (avec le message de parsing) ni un fichier existant (avec le chemin résolu essayé).

3. **Schéma d'input par modèle.** Chaque modèle mutable (ticket, ticket-type, status, organization, project, user)
   obtient un schéma Zod "input", distinct de son entité de persistance (pas d'`id`/`createdAt`/`updatedAt` en
   création ; en mise à jour, tous les champs optionnels). Ce schéma est la seule source de vérité pour valider le
   JSON et le Markdown ; le mode interactif doit rester soumis aux mêmes contraintes (pas de double logique
   divergente entre prompts et schéma).

4. **Contrat Markdown (aller-retour).** La forme Markdown acceptée en entrée (`apply`, mode fichier `.md`) est
   exactement celle produite en sortie (`export`, `cat --format md`) :
   - `ticket` : la structure déjà en place (table clé/valeur + section `Content` + une section par relation),
     complétée par `type`/`status` résolus par slug plutôt que par id.
   - `ticket-type`, `status`, `organization`, `project`, `user` : une table Markdown à deux lignes (en-têtes =
     clés du schéma d'input, une ligne de valeurs) — la même forme que `formatRows(..., {format: "md"})` sur une
     seule ligne.
   Un fichier Markdown qui ne respecte pas cette forme (colonnes manquantes/inconnues, plusieurs lignes de valeurs
   pour les modèles à une ligne) est rejeté avec une erreur détaillée.

5. **`export`** : nouvelle sous-commande par modèle (`tea <modèle> export <id|slug> [--json|--md] [--output
   <file>]`), mince, qui réutilise le rendu déjà utilisé par `cat` — pas de nouvelle logique de rendu. `--md` par
   défaut si aucun format n'est précisé.

6. **`apply`** : nouvelle sous-commande par modèle (`tea <modèle> apply <file>`) qui lit le fichier (JSON ou
   Markdown), le valide contre le schéma d'input du modèle, résout l'entité existante visée (par `id`/`slug`
   présent dans le fichier) et effectue une **mise à jour** — jamais une création. Entité introuvable ou
   validation en échec → erreur détaillée.

7. **Raccourcis `--json`/`--md`.** Ajoutés partout où `--format <format>` existe déjà (`ls`/`cat`/`export`),
   équivalents respectivement à `--format json` et `--format md`. Utiliser `--format` et un raccourci en même
   temps est une erreur explicite (pas de priorité silencieuse).

8. **Portée.** Le mécanisme s'applique aux commandes de mutation qui existent déjà. Il ne crée **pas** de nouvelle
   commande `update` pour les modèles qui n'en ont pas aujourd'hui (organization, project, user, status) : pour
   ceux-ci, seule la commande `add` existante gagne les modes JSON/fichier. `ticket` (add + update) et
   `ticket-type` (add + la nouvelle commande `update`, également demandée par le Lot 6 pour la gestion des champs)
   restent les deux seuls modèles avec mutation en création **et** mise à jour dans ce lot.

## Alternatives écartées

- Une option dédiée (ex. `--from-file <path>`) plutôt qu'un argument positionnel implicite : écarté, le besoin
  énonce explicitement « un argument (non obligatoire) ajouté après les autres », on respecte cette forme.
- Un format Markdown libre, reconstruit heuristiquement à l'`apply` : écarté, un contrat strict aligné sur le
  rendu `export`/`cat` existant est plus simple à valider et sans ambiguïté de parsing.
- Permettre à `apply` de créer l'entité si elle n'existe pas : écarté, le besoin dit explicitement « appliquer...
  à un modèle existant si celui-ci existe » — `apply` reste une opération de mise à jour uniquement.
- Ajouter des commandes `update` pour organization/project/user/status à cette occasion : écarté, non demandé
  explicitement et hors périmètre du besoin "format d'input" (qui porte sur la façon de répondre à une commande
  existante, pas sur l'ajout de nouvelles commandes).

## Conséquences

- Phase 23 implémente l'utilitaire générique (détection de mode, erreurs détaillées) et les schémas Zod "input".
- Phase 24 ajoute les raccourcis `--json`/`--md` partout où `--format` existe.
- Phases 25 et 26 branchent le mécanisme, et `export`/`apply`, sur `ticket`.
- Phase 27 branche le mécanisme sur `ticket-type` (incluant la nouvelle commande `update` et la gestion des
  champs).
- Phases 28 et 29 branchent le mécanisme, et `export`/`apply`, sur `status`, puis `organization`/`project`/`user`.
- Phase 30 ajoute `export`/`apply` sur `ticket-type`.
