# Todo CLI

> Il doit s'agit d'un moteur de ticketing avec un cli et un api embarqué permettant de gérer des tickets efficacement
> directement
> en local, ou via une base de donnée distante.

## Bon à savoir

- Les exemples ne sont pas à prendre au pied de la lettre, mais doivent permettre d'inspirer
- Il faut toujours coder en suivant l'architecture DDD et Hexagonal
    - Les useCases contiennent le métier, les commandes du cli n'en ont pas... etc
- Tout doit être en anglais
- Pas de commentaire dans le code, uniquement la JSDoc
- le mot public doit être obligatoire dans les class

## Besoins

### Point 0 : Nom du projet

Trouver un nom plus commercial que **todo-cli**. Sachant que le moteur n'est pas qu'un CLI, il est aussi une API.

### Point 1 : Configuration

Les configurations du moteur sont toutes modifiable via un fichier de config (au format que le cli impose) ou via des
variables d'env.

Le fichier de config se trouve :

- à la racine de là où le cli est utilisé
- là où la variable d'env TODO_FILE spécifie le fichier

Ce fichier de config permet de modifier tous les comportements du moteur. Ces comportements sont aussi modifiable via
des var d'env

### Point 2 : Base de donnée

**En config importante**, il a besoin de savoir où stocker sa base de donnée. Le moteur accepte deux types de BDD :

- SQLite
- PostgreSQL

Via une variable d'env ou le fichier de config, ce point doit être spécifié pour que le moteur et le cli fonctionne.

#### Exemple

Si on souhaite initier un projet

```shell
$ todo init

Welcome from Todo CLI !

Wich BDD would you want to use ?
[] SQLite
[] PostgreSQL 
```

Ou dans un dossier qui ne contient pas de fichier de config ou pas de var d'env :

```shell
$ todo ma-comande

WARNING : there is no configuration founded here !

Would do want to initialize a new projet ? [Y/n] Y

Wich BDD would you want to use ?
[x] SQLite
[ ] PostgreSQL

Where do i put the database file ? .todo-cli/datas.db

Okay, thats works for me. Good coding !
```

### Point 3 : UseCase d'utilisation

Le moteur doit permettre plusieurs modes d'utilisation :

- En local, via le cli, pour des repos git unique avec un seul dev dessus avec BDD SQLite, où le fichier se trouve
  directement dans le repo
- En local, via le cli, sur une BDD global en local (SQLite ou PostgreSQL qu'importe) avec un seul dev dessus, mais
  plusieurs repos/projets dans la BDD.
- A distance, le CLI se connecte à une instance API du moteur. Toujours un seul dev, mais plusieurs projets et la BDD
  est une PostgreSQL sur serveur avec le moteur.
- A distance, dans une entreprise, avec plusieurs dev, plusieurs organization et plusieurs projets. Avec l'API du moteur
  répliqué et plusieurs BDD PostgreSQL, où le cli est désactivé dans les pods/contaienrs du moteur.

Donc quand le CLI est utilisé à blanc (donc sans config), il doit demander à l'utilisateur comment fonctionner et si
besoin d'initialiser une organisation ?

Il faut aussi prévoir des templates d'organisation pour éviter de tout configurer dés qu'on utilise le CLI comme :

- mode standalone : une seule orga dite "standalone", un seul user "you", un seul projet qui correspond au repo local où
  le cli est utilisé)
- mode standalone-multi : une seule orga, un seul user "you" mais plusieurs projets, qui correspondent à plusieurs repo
  spécifié par le client)
- mode standalone-server : une seule orga remplir le nom, un seul user remplir le nom, mais plusieurs projets

Tu pourras renommer les termes, ils sont pas beaux

Prévois aussi des templates de tickets :

- default: vide
- light: epic, us, ticket, bug simplet et efficace
- jira: les mêmes types que jira

### Point 4 : Config générale

Si besoin de stocker des configs générales qu'importe les projets, le cli doit avoir une config générale pour
l'utilisateur stocké là où il faut sur la machine de l'utilisateur :

- Pour Linux, surement dans ~/.config/todo-cli ou dans ~/.todo-cli directement ?

### Point 5 : Arborescence des objets métiers

Une BDD ``todo-cli`` doit toujours être découpée de cette manière :

- organizations : un ensemble de projets avec des users et config
- projects : un ensemble de ticket et config
- users : un utilisateur avec infos très sommaire

Il manque surement d'autres objets métiers qu'il faudra ajouter

### Point 6 : Identité

Le moteur doit gérer les identités et les habilitations sur les projets et organization pour chaque user. Il doit donc
contenir un système d'authentification et d'habilitation.

Il doit pouvoir déléguer ces systèmes-là à d'autres services externes ou microservices ou provider pour déléguer les
responsabilités.

En CLI en mode local avec un seul dev, ce système-là doit pouvoir être simplifié à :

```shell
$ todo init

...

Who are you ? Maxwell

Greetings Maxwell !

...

$ todo ma-commande
 
... do something
```

Ce genre d'éléments ne doit pas être demandé à chaque fois.

### Point 7 : Type de ticket

Un type de ticket doit pouvoir être lié :

- à une organisation : dans ce cas, tous les projets peuvent l'utiliser
- à un projet : dans ce cas, seul le projet y a accès

Par projet, il doit être possible de créer des types de ticket :

````shell
$ todo type add/create [name]

What's the type name?

$ Epic

Select the type's color :
⦿ ⬛
◯ ⬜
◯ 🟥
◯ 🟦
◯ 🟧
◯ 🟨
◯ 🟩
◯ 🟪
◯ 🟫

Add fields to your new type

What's the field name? (Return empty to stop here)

$ Exemple 

Is it required? [y/N]

$ Y

Select the field type:
⦿ Text
◯ Date
◯ Boolean
◯ Number
◯ Code
````

Il doit être aussi possible de lister les type de ticket par projet :

````shell
$ todo type ls/all/list

color slug    name        date            fields

🟪  epic      Epic        📆 2026/12/29   3 fields
🟩  us        UserStory   📆 2026/12/29   4 fields
🟦  ticket    Ticket      📆 2026/12/29   3 fields
🟥  bug       Bug         📆 2026/12/29   3 fields

$ todo type ls/all/list --format="json" (ou -f json ou --json)

[{"slug": "epic", "name": "Epic", "date": "...", ...}, ... etc]

$ todo type ls/all/list --format="[markdown/md]" (ou -f [markdown/md], ou --md)

| color | slug | name | date          | fields    |
| ----- | ---- | ---- | ------------- | --------- |
| 🟪    | epic | Epic | 📆 2026/12/29 | 3 fields |
| ...                                             |

$ todo type ls/all/list --format="markdown" --output="./file.md"

Done!

````

Aussi des filtres de recherche permettront de mieux affiner le résultat. (pour la syntaxe, je te laisse trouver un
format pratique à écrire, ne pas prendre au pied de la lettre l'exemple) :

````shell
$ todo type ls/all/list --filter="slug=ticket, date>=2026/10/01, name=.serSto.[a-z]"
````

Il doit être aussi possible de voir plus de détails sur un ticket :

````shell
$ todo type cat/show/detail epic

$ todo type cat/show/detail epic --format="json" (ou -f json ou --json)

$ todo type cat/show/detail epic --format="[markdown/md]" (ou -f [markdown/md], ou --md)

... etc
````

````shell
$ todo type rm/delete/erase (--force -f) [name]

Are your sure to remove the "epic" type ?

Y

Error: Your project has linked tickets using the "Epic" issue type.
````

### Point 8 : Ticket

Par projet, il doit être possible de créer des tickets, de les mettre à jour, de les lister et de voir les détails à
l'image de ce qui se fait
pour les types de ticket.

Un ticket est forcément relié à un projet.

Un ticket a forcément plusieurs fields, des fields demandés par son type, comme des fields customs ajoutés à la volée.

### Point 9 : Projects

Par organisation, il doit être possible de créer des projects, de les mettre à jour, de les lister et de voir les
détails à l'image de ce qui
se fait pour les types de ticket.

Un projet est forcément relié à une organisation.

Il doit avoir une liste d'utilisateurs autorisés à travailler dessus

### Point 10 : Organisation

Il doit être possible de créer des organisations, de les mettre à jour, de les lister et de voir les détails à l'image
de ce qui
se fait pour les types de ticket.

Il doit avoir une liste d'utilisateurs autorisés à être ajouté aux projets

### Point 10 : Users

Par organisation, il doit être possible de créer des users, de les mettre à jour, de les lister et de voir les détails à
l'image de ce qui
se fait pour les types de ticket.

### Point 11 : Prévoir l'implémentation de plugin pour faire participer la communauté si besoin

Des plugins peuvent venir altérer le code sur les features du CLI, le moteur ou l'API.

### Point 12 : Status

Prévoir de quoi créer/lister/supprimer/mettre à jour des status pour les tickets.

Un ticket doit forcément avoir un status, un status doit avoir une icone, un slug et un name.
Pour le moment, un ticket peut changer de status n'importe comment

Un status de ticket doit pouvoir être lié :

- à une organisation : dans ce cas, tous les projets peuvent l'utiliser
- à un projet : dans ce cas, seul le projet y a accès
