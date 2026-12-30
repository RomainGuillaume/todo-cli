# Lot 6 — Suite

**Statut :** draft
**Tickets :** phase-21 à phase-33 · **ADR :** ADR-0006 (nouveau), ADR-0004 (complété : templates de statuts),
ADR-0001 (addendum : renommage du fichier de config projet)

## Demande initiale

- Quand j'initialise un repo et que je choisi un archétype de type de ticket par défaut, ajoute des status aussi
  (backlog, wip, done, cancel) et autre.
- Le fichier de config devra passer de `.tea.json` à `teapot.json`.
- La commande pour gérer les types de tickets n'est pas terminée. Je dois pouvoir les modifier, en ajouter, les
  lister, les filtrer, avec un format de restitution. Il doit être possible d'ajouter ou supprimer des champs
  existants.
- Quand j'ajoute un field, je dois choisir : son name, is required, son type, et sa valeur par défaut. Pour une
  date, on peut choisir la date du jour. Quand un champ est ajouté, cela doit mettre à jour tous les tickets qui
  sont de ce type.
- Quand je print au format markdown, utilise une librairie qui stylise le markdown pour le shell, pour que ce soit
  plus joli et lisible.
- Quand je modifie ou ajoute un modèle (ticket, type, status, org, projet... etc), ajoute une notion de "format
  d'input". Si un argument (non obligatoire) est ajouté après les autres obligatoires (si il y en a, comme pour
  les update par exemple avec l'id), cet argument sera lu et pris comme réponse. Il y aura les modes suivants :
    - interactif (valeur par défaut) : le CLI pose des questions à l'utilisateur pour construire la réponse, si
      aucun argument n'est passé en paramètre.
    - json : si du JSON est passé en argument, qu'il est valide et qu'il correspond au modèle.
    - un nom de fichier : si un nom de fichier est passé, les types de fichiers autorisés sont markdown et JSON ;
      il faut bien sûr que les fichiers correspondent au format demandé (si JSON, il doit être valide ; si
      markdown, il doit posséder les éléments et l'architecture nécessaire).
    - si des problèmes ou erreurs surviennent, il faut un retour d'erreur détaillé expliquant pourquoi.
- Une méthode dite "export" doit permettre de sortir au format markdown ou JSON (dans le shell ou dans un fichier)
  un modèle demandé.
- Une méthode dite "apply" doit permettre de lire un fichier markdown ou JSON et d'appliquer son contenu à un
  modèle existant, si celui-ci existe et si le fichier est bien validé.
- Partout où le paramètre "format" existe, je dois aussi pouvoir utiliser les paramètres raccourcis `--json` et
  `--md`.
- Tous les tickets, qu'importe leur type, peuvent avoir des children. À la création d'un ticket on doit pouvoir lui
  attribuer des children, pareil lors d'un update.
- Quand des childrens ou fields (ou tout autre champs sous la forme de liste) sont à afficher avec des commandes
  de listing comme ls/list/all, affiche le totals de ces éléments : exemple (5 children; 15 fields;) au format
  shell.
- Par contre, dés qu'on affiche le contenu d'un model avec cat/show/ qu'importe, les champs de type liste
  doivent être montré au format liste avec leurs détails
- Les helpers des commandes ne sont pas assez jolies et pas uniforme. (tea user --help ou tea --help). Mets un
  peu de couleur, d'espace et uniforme le tout. On ne voit pas non plus les params pour chaques

## Questions et réponses

| Question | Réponse |
|---|---|
| Les statuts par défaut à l'init sont-ils liés au choix d'archétype de types de ticket, ou un choix séparé ? | Un choix séparé : un template de statuts indépendant du template de types de ticket (cf. ADR-0004 complété). |
| Quelle liste exacte de statuts pour le template "simple" et le template "complet" ? | "Simple" (`light`) : les 4 cités (`backlog`, `wip`, `done`, `cancel`). "Complet" (`jira`) : calque du workflow logiciel Jira par défaut, 6 statuts (`backlog`, `todo`, `in-progress`, `in-review`, `done`, `cancelled`). |
| Le renommage `.tea.json` → `teapot.json` touche-t-il autre chose (commande `tea`, préfixe `TEA_*`, dossiers de config) ? | Non, uniquement ce fichier, sans le point (`teapot.json`, plus un dotfile). Tout le reste (ADR-0001) reste inchangé. |
| Ajout d'une dépendance npm pour le rendu markdown stylisé dans le shell ? | Oui, autorisé (ex. `marked` + `marked-terminal`, déjà cohérent avec `chalk` utilisé dans le projet). |
| Le mécanisme "format d'input" + export/apply touche une dizaine de commandes : faut-il un ADR dédié avant de découper les tickets ? | Oui : ADR-0006, qui fixe la convention d'argument, la résolution des 3 modes, le contrat Markdown aller-retour, et le périmètre d'`export`/`apply`. |
| Les children d'un ticket peuvent-ils être de n'importe quel type (pas de contrainte Epic → US → Ticket) ? | Oui, explicitement : un ticket peut avoir des children de n'importe quel type, aucune protection n'est ajoutée ; c'est aux équipes de faire attention. |
| Le mécanisme "format d'input" ajoute-t-il de nouvelles commandes `update` pour organization/project/user/status, qui n'en ont pas aujourd'hui ? | Non (décision du lead, cf. ADR-0006 point 8) : le mécanisme s'applique aux commandes de mutation déjà existantes. Pour ces 4 modèles, seule `add` gagne les modes JSON/fichier ; aucune commande `update` n'est inventée à cette occasion, ce n'est pas demandé explicitement et ce serait un élargissement de périmètre. |
| Les descriptions de commandes sont aujourd'hui en français pour certaines (`ticket`, `ticket-type`, `status`, `version`) et en anglais pour d'autres (`organization`, `project`, `user`, `config`, `init`) : dans quelle langue uniformiser pour la Phase 33 ? | Anglais (décision du lead, documentée ici plutôt que bloquante) : c'est déjà la langue majoritaire du code et de tous les messages d'erreur affichés par le CLI ; seules 4 commandes sur 9 sont à traduire, plutôt que l'inverse. |

## Analyse

- **Statuts à l'init** : la mécanique de templates existe déjà pour les types de ticket
  (`src/application/use-cases/init/ticket-type-templates.ts`, branchée dans `init.command.ts`) ; `status` a déjà
  son repository et son `CreateStatusUseCase`. Il manque seulement le catalogue de templates et l'étape
  d'assistant équivalente — pas de nouvelle brique de persistance.
- **Renommage de config** : seul `ConfigService.getProjectConfigPath()`
  (`src/infrastructure/adapters/config/config.service.ts`) construit `.tea.json` ; c'est un changement localisé.
- **Commande `ticket-type`** : `add`/`ls`/`cat`/`rm` existent déjà
  (`src/interfaces/cli/commands/ticket-type/ticket-type.command.ts`), avec filtre et formats. Ce qui manque
  réellement : une commande `update` (le repository `TicketTypeRepository.update` existe déjà, non exposée en
  CLI), et la gestion des champs d'un type déjà créé (le repository `TicketFieldRepository` a déjà `create`,
  `update`, `delete` ; il manque la commande CLI et surtout la **rétro-application** aux tickets existants, qui
  n'existe nulle part).
- **"Format d'input" + export/apply** : aucune brique de ce type n'existe aujourd'hui ; toutes les commandes de
  mutation ne connaissent que le mode interactif (`@inquirer/prompts`). C'est la plus grosse pièce du lot,
  cadrée par l'ADR-0006.
- **Rendu markdown stylisé** : `formatRows(..., {format: "markdown"|"md"})`
  (`src/interfaces/cli/utils/output-formatter.ts`) ne produit aujourd'hui que du texte Markdown brut, affiché tel
  quel avec `console.log`. Une lib de rendu terminal (ex. `marked-terminal`) s'y branche sans changer le contrat
  de `formatRows`.
- **Raccourcis `--json`/`--md`** : le flag `--format <format>` est déjà répété à l'identique sur `ls`/`cat` de
  `ticket`, `ticket-type`, `status`, `organization`, `project`, `user` — changement mécanique mais qui touche
  beaucoup de fichiers, d'où un ticket dédié.
- **Children de ticket** : la persistance existe déjà entièrement (`TicketRepository.addChild/removeChild/
  listChildren`, table `ticket_relation`, ADR-0003) et `ticket cat` les affiche déjà. Ce qui manque : les
  proposer à la création et à la mise à jour d'un ticket (`ticket add`/`ticket update`).
- **Totaux en listing / détail en liste** : `tea ticket ls` n'affiche aujourd'hui ni children ni total ; `tea
  type ls` affiche déjà un total de fields mais sous une forme ad hoc (`"15 fields"`). `tea ticket cat` affiche
  ses children sous forme de chaîne jointe par virgules (table/json) ou déjà en liste à puces par relation en
  Markdown (`renderTicketMarkdown`) ; `tea type cat` n'affiche nulle part le détail des fields déclarés. Les
  deux formats (total condensé en listing, liste détaillée en détail) n'existent donc qu'à moitié et de façon
  non uniforme — d'où deux tickets séparés (31, 32) avec un utilitaire partagé chacun dans
  `output-formatter.ts`.
- **Aide (`--help`)** : aucune commande du projet n'utilise `configureHelp` ; chaque fichier instancie
  `new Command()` sans configuration partagée. Les descriptions sont en français pour `ticket`/`ticket-type`/
  `status`/`version` et en anglais pour le reste — incohérence réelle, constatée en exécutant `tea --help` et
  `tea user --help`. `commander` (v12.1.0 installé) n'a pas de thème de couleurs intégré (ajouté en v13) : la
  personnalisation passe par un `formatHelp` écrit à la main avec `chalk`, déjà une dépendance du projet.

## Découpage

| Phase | Titre | Dépend de | Niveau (simple / difficile) |
|---|---|---|---|
| 21 | Renommage du fichier de config projet `.tea.json` → `teapot.json` | — | simple |
| 22 | Templates de statuts à l'initialisation (`default`/`light`/`jira`) | — | simple |
| 23 | Mécanisme générique d'input (interactif / JSON / fichier) — utilitaire + schémas Zod | ADR-0006 | difficile |
| 24 | Rendu markdown stylisé dans le shell + raccourcis `--json`/`--md` partout où `--format` existe | — | moyen |
| 25 | `ticket add`/`update` : branchement du mécanisme d'input + children assignables à la création/mise à jour | Phase 23 | difficile |
| 26 | `ticket export`/`apply` | Phases 23, 24, 25 | difficile |
| 27 | `ticket-type update` + gestion des champs (ajout/suppression) avec rétro-application aux tickets existants | Phase 23 | difficile |
| 28 | `status` : branchement du mécanisme d'input sur `add` + `export`/`apply` | Phases 23, 24 | moyen |
| 29 | `organization`/`project`/`user` : branchement du mécanisme d'input sur `add` + `export`/`apply` | Phases 23, 24 | moyen |
| 30 | `ticket-type export`/`apply` | Phases 23, 24, 27 | moyen |
| 31 | Totaux des champs de type liste (children, fields) dans les commandes `ls`/`list`/`all` | — | simple |
| 32 | Détail complet des champs de type liste dans `cat`/`show`/`detail` | — | moyen |
| 33 | Aide (`--help`) homogène et stylée pour toutes les commandes | — (à faire idéalement après 25-30) | moyen |

## Hors périmètre

- Nouvelles commandes `update` pour `organization`, `project`, `user`, `status` (cf. ADR-0006 point 8 et tableau
  Q/R ci-dessus) : non demandées, non ajoutées.
- Protection sur le type des children d'un ticket (ex. interdire un Epic enfant d'un Bug) : décision explicite de
  l'utilisateur de ne rien protéger.
- Système de plugins (ADR-0005, déjà hors périmètre du projet).
- Migration/rétrocompatibilité automatique de `.tea.json` vers `teapot.json` : remplacement net (cf. addendum
  ADR-0001), pas d'utilisateurs en production.
- Téléchargement/édition en ligne des templates de statuts ou de types de ticket : catalogue figé dans le code,
  comme pour les types (ADR-0004).

## Critères de livraison

- [ ] `tea init` propose un choix de template de statuts, indépendant du template de types de ticket, et crée les
  statuts correspondants (`default` : aucun, `light` : 4, `jira` : 6).
- [ ] Le fichier de config projet s'appelle `teapot.json` (plus de lecture/écriture de `.tea.json`).
- [ ] `tea type update` existe et permet de modifier un type ; `tea type field add`/`tea type field rm` (ou
  commandes équivalentes) permettent d'ajouter/supprimer un champ d'un type existant, en répercutant le
  changement sur tous les tickets de ce type.
- [ ] L'ajout d'un champ demande son nom, son caractère obligatoire, son type, et sa valeur par défaut (avec un
  raccourci "date du jour" pour les champs de type date).
- [ ] L'affichage `--format md`/`--md` est stylisé dans le terminal (plus qu'un tableau Markdown brut).
- [ ] `--json` et `--md` fonctionnent partout où `--format` existe déjà.
- [ ] Les commandes de mutation existantes (`ticket add/update`, `type add` + `update`, `status add`, `org add`,
  `project add`, `user add`) acceptent un argument final interactif (défaut), JSON, ou fichier JSON/Markdown, avec
  une erreur détaillée en cas de problème.
- [ ] `export` et `apply` existent pour les six modèles (`ticket`, `ticket-type`, `status`, `organization`,
  `project`, `user`).
- [ ] `tea ticket add` et `tea ticket update` permettent d'attribuer des children (de n'importe quel type de
  ticket), en plus de la lecture déjà existante via `tea ticket cat`.
- [ ] Les commandes `ls`/`list`/`all` affichent un total pour chaque champ de type liste (ex. `tea ticket ls`
  montre `(3 children;)`, `tea type ls` montre `(15 fields;)`), au format `(N label; N label;)`.
- [ ] Les commandes `cat`/`show`/`detail` affichent le détail complet des champs de type liste (ex. `tea ticket
  cat` liste chaque child, `tea type cat` liste chaque field déclaré), pas un total.
- [ ] `tea --help` et l'aide de chaque commande/sous-commande sont colorées, aérées et uniformes (même style,
  descriptions en anglais), et montrent toujours les arguments/options de la commande concernée.
