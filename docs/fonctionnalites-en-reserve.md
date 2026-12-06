# Fonctionnalités en réserve

Amend3 se concentre d'abord sur une seule chose : **aider un créateur de contenu seul, et
automatiser son travail**. Pour garder l'app simple, on **masque** beaucoup de fonctions héritées
d'OpenDuet, mais on ne les supprime pas : le code reste dans le dépôt.

Ce document les garde en mémoire. Pour chacune : ce qu'elle fait, ce qu'elle pourrait devenir pour
un créateur, quand la ressortir, et où se trouve le code.

> Règle : on ressort une fonction quand **des clients la demandent**, pas parce qu'elle existe.

---

## Décidé pour la version 3

Deux fonctions sortent de la réserve : elles serviront à la production vidéo.

### Plusieurs agents qui se passent le travail
- **Ce que le code sait déjà faire** : créer plusieurs bots, brancher un agent qui tourne ailleurs
  (LangGraph, Mastra, CrewAI…), et les faire se passer le relais.
- **Pour Amend3** : une petite équipe d'agents spécialisés.
  - **Le scénariste** écrit le script à partir de la veille.
  - **Le monteur** prépare la vidéo : plans, images, voix, motion design.
  - **L'analyste** lit les statistiques et dit ce qui a marché.
- **Code** : `app/src/routes/_authed/_app/agents/`, `app/src/routes/_authed/_app/bots.*`,
  `server/src/agents/` (le relais entre bots : `handoff-*`).

### Le bot qui navigue sur internet, avec Firecrawl
- **Ce que le code sait déjà faire** : donner au bot un vrai navigateur dans un conteneur Docker.
  Cela demande un serveur dédié, donc pas Vercel.
- **Ce qu'on fera plutôt** : passer par **Firecrawl**, un service en ligne qui cherche sur le web,
  lit les pages et sait cliquer ou remplir un formulaire. Pas de Docker, pas de serveur à gérer :
  ça marche depuis Vercel.
- **Pour Amend3** :
  - la **veille du matin** (chercher l'actualité de la niche et lire les articles) ;
  - trouver des **images et extraits** pour illustrer une vidéo ;
  - **analyser les concurrents** (titres, sujets qui marchent).
- **Coût** : Firecrawl facture au nombre de pages lues ; une offre gratuite existe pour tester.
  Les prix sont à vérifier au moment de s'y mettre.
- **Intérêt** : la veille du matin en a besoin dès la V1. Firecrawl peut donc arriver plus tôt que
  la V3, au moins pour la recherche.
- **Code existant (navigateur Docker, gardé en réserve)** : `server/src/computer/`,
  `app/src/routes/_authed/admin/computers.tsx`, les frontières (`admin/boundaries.tsx`) et les
  mots de passe enregistrés (`settings/passwords.tsx`).

---

## 1. Travailler en équipe

Le jour où un youtubeur a un monteur, un scénariste ou un community manager.

### Bots d'équipe
- **Aujourd'hui** : un bot partagé par plusieurs personnes, avec ses propres réglages.
- **Pour un créateur** : un « Amend3 de la chaîne » que toute l'équipe utilise, avec la même mémoire
  (ton, audience, ce qui a marché).
- **Quand** : premier client avec une équipe.
- **Code** : `app/src/routes/_authed/_app/team-bots.tsx`, `server/src/db/schema/team-bots.ts`.

### Partage d'un bot
- **Aujourd'hui** : choisir qui peut voir et utiliser un bot.
- **Pour un créateur** : inviter son monteur à voir les scripts sans lui donner accès à tout.
- **Code** : `app/src/routes/_authed/_app/bots.$agentId.sharing.tsx`, `server/src/db/schema/shared-use.ts`.

### Conversations de groupe
- **Aujourd'hui** : une discussion avec plusieurs personnes et plusieurs bots.
- **Pour un créateur** : une conférence de rédaction : le créateur, son scénariste et Amend3 qui
  propose des idées dans la même conversation.
- **Code** : `app/src/routes/_authed/_app/group/`, `server/src/db/schema/group.ts`.

### Responsabilités
- **Aujourd'hui** : confier à un bot une mission continue (« surveille X et préviens-moi »), avec
  qui en répond.
- **Pour un créateur** : répartir les missions dans l'équipe (« Amend3 s'occupe de la veille, Marc
  valide les scripts »). En solo, ça fait doublon avec les automatisations.
- **Code** : `app/src/routes/_authed/_app/responsibilities.tsx`, `server/src/responsibilities/`.

### Personnes (administration)
- **Aujourd'hui** : la liste des comptes, leurs rôles, leur dernière visite.
- **Pour un créateur** : gérer les membres de son équipe et leurs droits.
- **Code** : `app/src/routes/_authed/admin/people.tsx`.

### Approbations d'équipe
- **Aujourd'hui** : des règles « qui doit valider quoi » pour toute l'organisation.
- **Pour un créateur** : « un post Instagram doit être validé par le créateur avant publication,
  même si c'est le community manager qui l'a préparé ».
- **Code** : `app/src/routes/_authed/admin/approvals.tsx`, `server/src/approvals/`.
  La validation personnelle (« À valider ») reste visible dès la V1.

---

## 2. Joindre le créateur ailleurs que dans l'app

### Où me joindre (Reach)
- **Aujourd'hui** : choisir par où le bot vous contacte (notification, e-mail, SMS, Slack).
- **Pour un créateur** : recevoir sa veille du matin par SMS ou par e-mail, et bientôt par Telegram
  (prévu en V2).
- **Code** : `app/src/routes/_authed/_app/bots.$agentId.reach.tsx`,
  `app/src/routes/_authed/_app/reachability.tsx`, `server/src/delivery/`.

### Slack et Microsoft Teams
- **Aujourd'hui** : parler au bot depuis Slack ou Teams.
- **État** : **ne marche plus**, car ces canaux exigent CopilotKit Intelligence, qu'on a remplacé.
- **Pour un créateur** : peu utile ; les créateurs vivent plutôt sur Discord, Telegram ou WhatsApp.
  Le canal Telegram de la V2 sera construit par nous, sur le même modèle.
- **Code** : `server/src/channels/`, paquets `@copilotkit/channels-slack` et `channels-teams`.

---

## 3. Créations et interfaces

### Créations (Make) et pages
- **Aujourd'hui** : le bot fabrique des pages (tableaux, documents, mini-applications).
- **Pour un créateur** : un **calendrier éditorial**, un brief de vidéo, un tableau de suivi
  des sponsors. À ressortir vite, sans doute dès la V1 ou la V2.
- **Code** : `app/src/routes/_authed/_app/make.tsx`, `app/src/routes/_authed/_app/pages.*`.

### Galerie de composants et atelier
- **Aujourd'hui** : les éléments d'interface que le bot peut dessiner dans la discussion (cartes,
  graphiques), et l'atelier pour en créer.
- **Pour un créateur** : afficher un script sous forme de carte, ou les statistiques d'une
  vidéo sous forme de graphique.
- **Code** : `app/src/routes/_authed/settings/components-gallery/`,
  `app/src/routes/_authed/admin/playground.tsx`, `admin/components/`.

---

## 4. Entreprise et sécurité

Peu probable pour des créateurs. Utile seulement pour vendre à une agence ou un média.

| Fonction | Ce qu'elle fait | Code |
|---|---|---|
| Journal d'audit | Qui a fait quoi, quand | `admin/audit.tsx` |
| Fournisseurs d'identité (SSO) | Connexion avec le compte de l'entreprise | `admin/identity-providers.tsx` |
| Contrôles entreprise | Règles de connexion et de capacités pour toute l'organisation | `admin/enterprise.tsx` |
| Identifiants | Clés d'API gérées par l'administrateur | `admin/credentials.tsx` |
| SCIM | Création automatique des comptes depuis l'annuaire de l'entreprise | `server/src/db/schema/scim.ts` |
| Plugins Arcade | Une autre plateforme de connexions que Composio | `admin/plugins/arcade.tsx` |

Les chemins sont relatifs à `app/src/routes/_authed/`.

---

## 5. Retiré avec CopilotKit Intelligence

### Apprentissage automatique
- **Aujourd'hui** : le bot apprenait seul des « compétences » à partir des conversations. Cela
  dépendait entièrement de CopilotKit Intelligence.
- **Pour un créateur** : l'idée reste bonne (« Amend3 apprend ce qui marche sur ta chaîne »).
  Si on la refait, ce sera avec notre propre mémoire dans Postgres, pas avec Intelligence.
- **Code** : `server/src/learning/`, `app/src/routes/_authed/admin/learning.tsx`.

---

## Comment ressortir une fonction

1. Vérifier qu'elle marche encore sans CopilotKit Intelligence (voir `docs/carte-intelligence.md`).
2. Réafficher l'écran dans la navigation.
3. Traduire les textes en français et les adapter aux créateurs.
4. Mettre à jour ce document : déplacer la fonction dans `docs/projet.md`.
