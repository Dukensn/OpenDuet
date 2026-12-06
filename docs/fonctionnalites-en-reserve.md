# Fonctionnalités en réserve

Amend3 se concentre d'abord sur une seule chose : **aider un créateur de contenu seul, et
automatiser son travail**. Pour garder l'app simple, on **masque** beaucoup de fonctions héritées
d'OpenDuet, mais on ne les supprime pas : le code reste dans le dépôt.

Ce document les garde en mémoire. Pour chacune : ce qu'elle fait, ce qu'elle pourrait devenir pour
un créateur, quand la ressortir, et où se trouve le code.

> Règle : on ressort une fonction quand **des clients la demandent**, pas parce qu'elle existe.

---

## Sorties de la réserve

Ces fonctions font partie du produit. Leur description complète est dans le plan du projet
(`docs/projet.md`).

| Fonction | Version | Code existant à réutiliser |
|---|---|---|
| Internet avec Firecrawl : chercher, lire, trouver des images | V1 | `server/src/computer/` (le navigateur Docker reste en réserve) |
| Plusieurs agents : scénariste, monteur, analyste | V2 | `server/src/agents/` (relais : `handoff-*`) |
| Calendrier éditorial | V2 | `_app/make.tsx`, `_app/pages.*` |
| Apprentissage automatique (refait avec notre mémoire) | V2 | `server/src/learning/` |
| Télécharger photos et vidéos | V2 | nouveau, avec Firecrawl et Google Drive |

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

## 3. Interfaces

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

## Comment ressortir une fonction

1. Vérifier qu'elle marche encore sans CopilotKit Intelligence (voir `docs/carte-intelligence.md`).
2. Réafficher l'écran dans la navigation.
3. Traduire les textes en français et les adapter aux créateurs.
4. Mettre à jour ce document : déplacer la fonction dans `docs/projet.md`.
