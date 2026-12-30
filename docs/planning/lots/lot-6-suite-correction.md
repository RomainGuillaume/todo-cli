# Lot 6.1 — Suite correction

**Statut :** draft
**Tickets :** phase-34 à phase-53 · **ADR :** ADR-0007 (nouveau), ADR-0008 (nouveau), ADR-0002 (addendum :
préférences CLI), ADR-0003 (confirmé, pas de changement : la terminologie « relation » qu'on aligne en Phase 34
existe déjà au niveau de la table `ticket_relation`/`relation_name`)

## Demande initiale

- Quand on liste les tickets ou autres, les fields n'apparaissent pas. Même si vide, ils doivent apparaitre.
- Revoie la notion de « children ». C'est plutôt le mot « relation » qu'il faut.
- Les fields et les relations doivent être affichés de la sorte : `0 [LE NOM DE LA RELATION]` et pas
  `(0 relation;)`.
- Réaliser des TU efficaces avec une CI pour GitHub Action (pour l'instant uniquement des TU dans la CI).
- Ajoute une notion de préférence utilisateur côté CLI : projet et organisation en cours (mis en cache, vides
  possibles), avec filtrage automatique des commandes ticket par ce contexte, retrait du projet si l'organisation
  choisie ne le contient pas, affichage de l'organisation courante dans les commandes projet, persistance en
  config, une commande pour voir la config active, et un flag `--project` qui ne doit jamais écraser la
  préférence. En autre préférence : le format de retour par défaut des commandes (json/raw shell/md).
- Dans les models, voir en plus de `createdAt`/`updatedAt` le nom du créateur et de celui qui a modifié en dernier.
- `tea type` sans sous-commande doit afficher l'aide (comme toute commande de management).
- Quand on ajoute une relation à un ticket, son affichage en markdown doit lister la relation sous la même forme
  qu'un `ls` de tickets.
- En table/markdown, les types de fields doivent avoir un affichage différent (number en jaune, boolean en
  violet, date au format `📅 YYYY/MM/DD-HH:II:SS`). Le contenu des tickets doit être du markdown.
- À la création d'un ticket, demander dans quel projet le placer, ou prendre la préférence utilisateur et
  l'annoncer.
- Styler les questions/réponses interactives (valeurs par défaut/parenthèses en gris) et enrichir le retour des
  commandes d'ajout/modification (affichage complet façon `cat`, nombre de champs réellement changés, bannière
  « add/update done. »).
- Pouvoir ajouter/modifier/supprimer des fields sur un type déjà créé, avec répercussion sur les tickets déjà
  créés ; si l'automatique est impossible, marquer les tickets impactés « cassés ». Même mécanique pour gérer les
  fields et les relations d'un ticket déjà créé.

## Questions et réponses

| Question | Réponse |
|---|---|
| Le renommage `children` → `relation` doit-il être total (code, CLI, affichage) ou seulement visuel ? | Total : types, noms de méthodes (`addChild`/`listChildren`...), messages CLI, colonnes d'affichage. Cohérent avec la table `ticket_relation`/`relation_name` déjà nommée ainsi (ADR-0003). |
| Quel format exact pour les totaux de fields/relations en `ls` ? | Une paire par nom, sans parenthèses enveloppantes (ex. `1 blocks; 0 depends-on;` pour des relations, `priority: ; points: 5;` pour des fields) — pas un total générique unique. |
| Comment exposer la préférence projet/organisation/format en CLI ? | En étendant la commande `tea config` existante (`tea config use --project/--organization`, format par défaut), plutôt qu'une nouvelle commande dédiée ; `tea config show` (déjà existant) sert de commande de lecture de l'état actif. |
| Que montrer en `ls` quand ni projet ni organisation ne sont sélectionnés ? | Tout, toutes organisations confondues (lecture littérale de la demande : une fois l'organisation et le projet tous deux vides, rien ne filtre plus). |
| Les champs `créé par`/`modifié par` s'appliquent à quelles entités ? | À tous les modèles (ticket, ticket-type, status, organization, project, user), pour l'uniformité. |
| D'où vient l'identité de l'utilisateur agissant, sachant qu'il n'y a qu'un `currentUserId` par configuration CLI ? | On reste sur `currentUserId` pour ce lot, mais le code doit être préparé pour qu'une future API web porte une vraie notion d'utilisateur par requête (cf. ADR-0007) ; en CLI, un seul utilisateur actif à la fois (comme `git`), avec une commande pour en changer si besoin. |
| « Dans les types tu as retiré les fields, je ne peux plus en ajouter » — mais `tea type add` et `tea type field add/rm` existent déjà et répercutent déjà le changement (Phase 27) : quel est le vrai manque ? | `tea type add` et `tea type update` restent tels quels (update ne gère toujours pas les fields). Le manque réel est l'absence d'une commande pour **modifier** un champ déjà déclaré (`tea type field update`), et l'absence d'un mécanisme équivalent pour gérer les fields/relations d'un **ticket** déjà créé (pas seulement à la création/update globale). |
| Faut-il garder le garde-fou qui bloque l'ajout d'un champ obligatoire sans valeur par défaut ? | Non : il doit être possible de faire évoluer un workflow avec des tickets déjà terminés. Le garde-fou est levé, remplacé par un indicateur `broken` calculé sur les tickets impactés (cf. ADR-0008), proposé par le lead faute de solution donnée dans la demande initiale. |
| Que représente le chiffre du message enrichi après add/update (ex. « change=6 ») ? | Le nombre de champs réellement modifiés par rapport à l'existant (pour `add`, le nombre de champs renseignés). |

## Analyse

- **`children` → `relation`** : la base de données utilise déjà `ticket_relation`/`relation_name` (ADR-0003) ; seul
  le code applicatif a divergé (`TicketChild`, `addChild`/`removeChild`/`listChildren`,
  `CreateTicketChild`, le champ `children` sur `Ticket`/`CreateTicket`/`UpdateTicket`, la colonne `children` de
  `ticket.command.ts`). 17 fichiers concernés (confirmé par recherche) : au-delà du repère « ticket petit »
  (`workflow-templates`), mais un renommage pur ne doit **pas** être scindé entre domaine et CLI dans deux
  tickets séparés — cela laisserait le projet dans un état qui ne compile pas entre les deux (le CLI consomme
  `children` du domaine), donc un ticket dont `npm run build` échouerait. La Phase 34 fait le renommage complet
  en une seule fois (zéro changement de comportement, juste des noms) ; la Phase 35, qui dépend d'elle, ajoute le
  nouveau format d'affichage par-dessus un vocabulaire déjà cohérent.
- **Fields absents de `ticket ls`** : confirmé, `TICKET_COLUMNS` (`ticket.command.ts`) ne contient pas `fields`,
  contrairement à `cat` qui les affiche déjà (en JSON brut). `ticket-type ls` affiche déjà un total de fields,
  mais sous la forme `(N fields;)` à parenthèses — à aligner sur le nouveau format sans parenthèses (Phase 35),
  sans pour autant inventer des paires nom/valeur à ce niveau (un type ne porte pas de valeur, juste des
  déclarations).
- **`tea type` sans sous-commande** : seule `ticketTypeCommand` (`ticket-type.command.ts`) a gardé une vieille
  `.arguments("[name:string]")` + `.action()` qui dump `ticketTypeRepository.find()` brut ; `user`/`status`/
  `project`/`org` n'ont pas cette action résiduelle et affichent déjà l'aide Commander par défaut (vérifié en
  exécutant chaque commande). Correction d'une ligne, indépendante du reste (Phase 36).
- **CI** : `.github/` est vide, `npm test` (vitest) existe déjà et passe. Un seul job GitHub Actions suffit pour
  ce lot (Phase 37) ; pas de TI (base de données) dans cette CI, conformément à la demande (« pour l'instant
  uniquement des TU »).
- **Préférences CLI** : aucune couche de ce type n'existe (`resolveCurrentProject` ne fait que « s'il n'y a
  qu'un seul projet, le prendre » — pas de cache). `ConfigService`/`tea config` existent déjà et savent fusionner
  un fichier de config utilisateur ; on y ajoute les nouvelles clés plutôt que de créer un mécanisme parallèle
  (cf. addendum ADR-0002). `tea config show` affiche déjà tout l'état résolu en JSON, donc déjà adapté pour « voir
  quelle config est active » une fois les nouvelles clés ajoutées.
- **Audit créé/modifié par** : `Entity` n'a que `id/createdAt/updatedAt` ; rien n'attribue une action à un
  utilisateur. Un `currentUserId` existe déjà en config (posé par `tea init`, `config.service.ts`), mais le lire
  directement dans chaque repository coupler l'audit à la configuration CLI ; l'ADR-0007 introduit un port dédié
  pour qu'un futur portage « API » n'ait pas à tout réécrire.
- **Champ obligatoire sans défaut / « cassé »** : `AddFieldToTicketTypeUseCase` lève aujourd'hui
  `MissingDefaultValueException` dans ce cas précis (garde-fou volontaire, Phase 27). L'ADR-0008 détaille le
  remplacement par un indicateur `broken` recalculé, indépendant du statut de workflow.
- **Gestion des fields/relations d'un type ou d'un ticket déjà créés** : `tea type field add`/`rm` existent déjà
  (Phase 27) mais pas de `field update` (modifier label/required/type/défaut d'un champ déclaré). Côté ticket, la
  seule voie aujourd'hui est la commande `update` générale (patch global via JSON/interactif/fichier) — pas de
  commande ciblée pour une seule valeur de field ou une seule relation, contrairement à ce qui existe pour les
  types. Les Phases 46 et 48 comblent ces deux manques, en miroir l'une de l'autre.
- **Relation en markdown alignée sur `ls`** : `renderTicketMarkdown` (`ticket.command.ts`) affiche aujourd'hui
  chaque relation comme une puce `` - `id` titre `` ; la demande veut la même forme tabulaire que `ticket ls`. Le
  contrat d'aller-retour Markdown (ADR-0006 point 4, implémenté dans `ticket-markdown.ts`) doit rester respecté :
  `parseTicketMarkdown` devra lire ce nouveau tableau au lieu de puces.
- **Affichage différencié par type de field** : `formatRows`/`formatAsTable` (`output-formatter.ts`) calculent
  des largeurs de colonnes sur `.length`, ce qui casse si on insère des codes couleur ANSI (`chalk`) dans les
  cellules ; il faudra une largeur « visible » (sans séquences ANSI) plutôt que `.length` brut. Concerne
  uniquement `table`/`markdown`, jamais `json` (qui reste des données brutes).
- **Style des prompts / retour enrichi des commandes de mutation** : transverse à `ticket`, `ticket-type`,
  `status`, `organization`, `project`, `user` — gros ticket mais mécanique une fois un helper partagé écrit
  (réutilisation du rendu `cat` déjà existant par modèle).

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 34 | Renommage complet `children` → `relation` (domaine, persistance et CLI, sans changement de comportement) | — | simple |
| 35 | `ticket ls`/`cat` et `type ls` : fields toujours affichés (même vides), nouveau format sans parenthèses pour fields et relations | Phase 34 | moyen |
| 36 | `tea type` sans sous-commande affiche l'aide (suppression de l'action résiduelle) | — | simple |
| 37 | CI GitHub Actions : exécution des tests unitaires (vitest) sur push/PR | — | simple |
| 38 | Préférences CLI : schéma de config (projet/organisation/format par défaut) + `tea config use` + `tea config show` enrichi (ADR-0002 addendum) | — | moyen |
| 39 | Préférence projet/organisation branchée sur les commandes `ticket` (filtrage de `ls`) et `project` (affichage de l'organisation courante) | Phase 38 | difficile |
| 40 | Préférence de format de sortie par défaut branchée sur les commandes de listing (`ls`/`list`/`all`) | Phase 38 | moyen |
| 41 | `tea ticket add` interactif : demande le projet si aucune préférence n'est définie et que plusieurs projets existent (remplace l'erreur sèche actuelle) | Phase 39 | simple |
| 42 | `ActingUserPort` + adaptateur CLI basé sur `currentUserId` (ADR-0007) | — | simple |
| 43 | Audit créé/modifié par : `ticket` et `ticket-type` (migration, repository, affichage `cat`/`ls`) | Phase 42 | difficile |
| 44 | Audit créé/modifié par : `status`, `organization`, `project`, `user` (même mécanique) | Phase 43 | moyen |
| 45 | Commande pour changer l'utilisateur actif sans relancer `tea init` | Phase 42 | simple |
| 46 | `tea type field update <slug> <field> [input]` : modifie un champ déjà déclaré (label, required, type, défaut), avec répercussion sur les tickets existants | — | moyen |
| 47 | Champs obligatoires ajoutés sans valeur par défaut autorisés + indicateur `broken` recalculé (ADR-0008) | — | difficile |
| 48 | Gestion des fields et relations d'un ticket déjà créé via des sous-commandes dédiées (miroir de `type field add/rm`) | Phases 34, 47 | difficile |
| 49 | Relations d'un ticket rendues en markdown (`cat`/`export`) sous la même forme tabulaire qu'un `ticket ls`, aller-retour `apply` préservé | Phases 34, 35 | moyen |
| 50 | Affichage différencié par type de field (number jaune, boolean violet, date `📅 YYYY/MM/DD-HH:II:SS`) en table/markdown, confirmation que le contenu d'un ticket est rendu en markdown | Phase 35 | moyen |
| 51 | Retour enrichi des commandes d'ajout/modification : affichage complet façon `cat`, nombre de champs changés, bannière « add/update done. » — sur toutes les commandes de mutation | Phases 35, 43, 44 | difficile |
| 52 | Style des prompts interactifs (valeurs par défaut/parenthèses en gris) | — | simple |
| 53 | Corrections issues de la relecture du lot 6.1 (annonce du projet, `user rm` de l'utilisateur actif, ordre des fields, `\|` en Markdown, code mort, tests et docs) | Phases 34 à 52 | difficile |

## Hors périmètre

- Colonnes dynamiques par field/relation dans `ls` (une colonne par nom) : écarté au profit de paires nom/valeur
  dans les colonnes `fields`/`relations` existantes (cf. Q/R ci-dessus).
- Fusionner `tea type update` avec la gestion des fields : écarté, `type update` continue de ne gérer que
  nom/couleur ; la gestion des fields passe par les sous-commandes `type field add/rm/update` dédiées.
- Authentification/session CLI multi-utilisateur simultanée, rôles ou permissions : non demandé ; un seul
  utilisateur actif à la fois, changeable par commande (Phase 45), suffit pour ce lot.
- Implémentation d'une API web consommant `ActingUserPort` : l'ADR-0007 prépare le terrain, mais aucune API HTTP
  n'est construite dans ce lot.
- Validation/linting du contenu Markdown d'un ticket au-delà de ce qui existe déjà (rendu via `marked-terminal`) :
  pas de nouvelle règle de validation de syntaxe Markdown.
- Commande dédiée de « réparation » des tickets cassés : réparer consiste simplement à renseigner les champs
  manquants via les commandes existantes/Phase 48 (ADR-0008, pas de nouvelle commande).
- Rétro-attribution d'un auteur aux lignes déjà existantes en base lors de la migration d'audit : elles restent à
  `null` (ADR-0007), pas d'auteur inventé.

## Critères de livraison

- [x] Le code et le CLI parlent de « relation » partout où ils parlaient de « children » (types, méthodes,
  messages, colonnes).
- [x] `tea ticket ls` affiche une colonne `fields` toujours présente (même quand tous les champs sont vides), au
  format `nom: valeur;` par champ, et une colonne `relations` au format `N nom;` par relation, sans parenthèses
  enveloppantes.
- [x] `tea type` sans sous-commande affiche l'aide, comme `tea user`/`tea status`/`tea project`/`tea org`.
- [x] Une CI GitHub Actions exécute `npm test` sur push/PR.
  (CI : `.github/workflows/ci.yml` lance `npm test` sur push/PR ; son exécution sur GitHub n'a pas pu être vérifiée.)
- [x] `tea config use --project <slug>`/`--organization <slug>` persiste la préférence ; `tea ls` filtre par le
  projet courant, ou par l'organisation courante si aucun projet n'est sélectionné, ou ne filtre plus si aucun des
  deux n'est sélectionné ; choisir une organisation qui ne contient pas le projet courant retire ce dernier ;
  `--project` sur une commande ne modifie jamais la préférence persistée ; `tea config show` affiche l'état actif.
- [x] Un format de sortie par défaut est configurable et appliqué par les commandes de listing en l'absence de
  `--format`/`--json`/`--md`.
- [x] `tea ticket add` interactif demande le projet quand aucune préférence n'est définie et que plusieurs projets
  existent.
- [x] `tea cat`/`show`/`export` affichent, pour chaque modèle (ticket, ticket-type, status, organization, project,
  user), le nom du créateur et du dernier modificateur en plus des dates.
  (Précisé par l'addendum ADR-0007, phase 53 : `export --md` ne porte l'audit que pour le ticket ; `export --json` l'exporte pour tous.)
- [x] Une commande permet de changer l'utilisateur CLI actif.
- [x] `tea type field update <slug> <field> [input]` modifie un champ déclaré existant et répercute le changement
  sur les tickets de ce type.
- [x] Ajouter un champ obligatoire sans valeur par défaut à un type existant ne bloque plus l'opération ; les
  tickets dépourvus de valeur pour ce champ sont marqués `broken`, filtrables via `--filter "broken=true"`, et ce
  marquage se lève automatiquement dès que le champ est renseigné.
- [x] Des sous-commandes dédiées permettent d'ajouter/modifier/supprimer un field ou une relation sur un ticket
  déjà créé, sans passer par un patch JSON complet.
- [x] La section d'une relation dans le rendu Markdown d'un ticket (`cat`/`export --md`) utilise le même format
  tabulaire qu'un `ticket ls`, et reste correctement relue par `apply`.
- [ ] En table/markdown (pas en JSON), un champ `number` s'affiche en jaune, un `boolean` en violet, une `date`
  au format `📅 YYYY/MM/DD-HH:II:SS` ; le contenu d'un ticket est rendu comme du Markdown.
  (Phase 53 : la partie « le contenu d'un ticket est rendu comme du Markdown » n'a pas été vérifiée ; couleurs et dates prouvées par `output-formatter.test.ts`.)
- [x] Après un `add`/`update` réussi (tout modèle confondu), le CLI affiche le détail complet de l'élément
  (comme `cat`), le nombre de champs réellement changés, et une bannière « add/update done. ».
- [x] Les prompts interactifs stylent les valeurs par défaut/indications entre parenthèses en gris.
