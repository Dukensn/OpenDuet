# Le projet : un employé IA pour créateurs de contenu

Une application web simple. Le créateur dit à l'agent ce qu'il fait (« je fais des vidéos sur
l'actualité ») et l'agent travaille pour lui : il fait de la veille, propose des idées, écrit les
scripts, prévient quand c'est l'heure, et finit par produire les vidéos.

Elle est construite sur OpenDuet (licence MIT), simplifiée et rendue indépendante.

## Ce qu'on garde d'OpenDuet

| Élément | Ce qu'il devient pour un créateur |
|---|---|
| Discussion | Parler à l'agent : idées, réécriture, questions |
| Tâches | Un sujet de contenu, de l'idée à la vidéo |
| Routines | « Chaque matin à 7 h : l'actu de ma niche, un résumé et un script » |
| Mémoire | Sa niche, son ton, son audience, ce qui a marché |
| Compétences | `/script-youtube`, `/hook-tiktok`, `/legende-insta`… |
| Créations (Make) | Calendrier éditorial, briefs, tableaux |
| Notifications et voix | Déjà présentes, à adapter |

## Ce qu’on retire

Le détail des fonctions masquées, et quand les ressortir : `docs/fonctionnalites-en-reserve.md`.

- **CopilotKit Intelligence** : remplacé par notre propre code (voir plus bas).
- Slack et Teams : éteints et masqués (ils exigent CopilotKit Intelligence). Le code reste dans le dépôt.
- L'apprentissage automatique et le bandeau d'offre CopilotKit.
- La partie entreprise : fournisseurs d'identité, ordinateurs de bots, frontières, audit d'équipe.
  On la masque d'abord, on la supprimera plus tard.

## Ce qui change sous le capot

| Avant | Après |
|---|---|
| Fils de conversation chez CopilotKit Intelligence | Un « runner » maison qui range tout dans notre Postgres |
| Mémoire envoyée à Intelligence | Mémoire dans notre Postgres (**déjà fait**) |
| Modèle OpenAI par défaut | Gemini (offre gratuite de Google AI Studio au début) |
| Prévisualisation sans serveur (mode démo, Vercel) | Un vrai serveur sur un petit VPS |

## Ce qu'on ajoute, en trois versions

### Version 1 : le cœur (presque gratuit)
1. **Indépendance** : remplacer les fils de conversation de CopilotKit Intelligence.
2. **Routine « Veille »** : déclenchée par GitHub Actions à heure fixe. L'agent cherche, puis crée
   une tâche avec un résumé et un script.
3. **Notification** : « Ton sujet du jour est prêt ».
4. **Carnet dans chaque tâche** : un bloc-notes pour réécrire le script à la main.
5. **Interface en français** et parcours d'accueil pour créateurs.
6. **Mise en ligne** : base chez Supabase, serveur chez un hébergeur à choisir, sauvegarde de nuit via GitHub Actions.

### Version 2 : connecté
- Canal Telegram construit par nous : l'agent écrit au créateur sur Telegram.
- Via Composio : Google Drive (stockage), Gmail, Instagram, Facebook, TikTok.
- Enregistrer sa voix et se filmer depuis la tâche.
- Statistiques des publications (« ce qui marche »).

### Version 3 : la production vidéo (la fonction qui fera venir les créateurs)
- Génération de vidéos par IA (modèles Google ou autres, à choisir selon les prix du moment).
- Motion design avec HyperFrames.
- Recherche d'images et d'extraits sur internet pour illustrer, avec **Firecrawl**.
- Plusieurs agents qui se passent le travail : scénariste, monteur, analyste.
- La voix du créateur, ou ElevenLabs via MCP s'il a déjà un compte.

## Design et expérience utilisateur

L'interface d'OpenDuet est propre, mais elle est pensée pour des employés de bureau, en anglais.
À revoir :

- **Langue** : tout en français (anglais plus tard).
- **Accueil** : 3 questions à l'inscription (ta niche, tes réseaux, ton ton) que l'agent retient.
- **Navigation** : trois onglets seulement (Discussion, Tâches, Créations), les réglages ailleurs.
- **La tâche devient un « studio »** : sujet, recherche, script dans le carnet, puis plus tard la
  voix, la vidéo et la publication, dans une seule fiche.
- **Identité** : un nom, un logo et des couleurs à toi, à la place d'OpenDuet.

## Où ça tourne

| Rôle | Outil | Coût |
|---|---|---|
| Base Postgres | Supabase, offre gratuite (500 Mo, pause après 1 semaine sans activité) | gratuit |
| App et serveur | À choisir : pas de VPS pour l'instant | ? |
| Routines à heure fixe, sauvegardes | GitHub Actions | gratuit |
| Connexions aux apps | Composio, offre Hobby | gratuit jusqu'à 100 000 actions/mois |
| Modèle d'IA | Gemini, offre gratuite | gratuit, avec des limites |
| Vidéos (version 3) | À choisir | le poste le plus cher |

Budget de départ : 33 $.

## Décisions prises

- L'agent parle au créateur **dans l'app et par notification**. Telegram viendra en version 2.
- La génération de vidéos arrive en version 3.
- La base de données sera Postgres, chez **Supabase** (offre gratuite au départ).
- Pas de VPS pour l'instant.
- Les conversations sont rangées dans nos propres tables (`chat_threads`), plus chez CopilotKit.

## Décisions encore ouvertes

- Où faire tourner le serveur (Render, Koyeb, Cloud Run, Oracle…) ?
