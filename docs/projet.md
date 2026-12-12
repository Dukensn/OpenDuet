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
- Le bandeau d'offre CopilotKit. (L'apprentissage automatique de CopilotKit part aussi, mais on le
  reconstruit nous-mêmes en V2.)
- La partie entreprise : fournisseurs d'identité, ordinateurs de bots, frontières, audit d'équipe.
  On la masque d'abord, on la supprimera plus tard.

## Ce qui change sous le capot

| Avant | Après |
|---|---|
| Fils de conversation chez CopilotKit Intelligence | Un « runner » maison qui range tout dans notre Postgres |
| Mémoire envoyée à Intelligence | Mémoire dans notre Postgres (**déjà fait**) |
| Modèle OpenAI par défaut | Gemini (offre gratuite de Google AI Studio au début) |
| Prévisualisation sans serveur (mode démo, Vercel) | Le vrai serveur sur Vercel, la base chez Supabase |
| Le bot n'a pas accès à internet | Il navigue seul grâce à **Firecrawl** |

## Ce qu'on ajoute, en trois versions

### Version 1 : le cœur (presque gratuit)
1. **Indépendance** : remplacer les fils de conversation de CopilotKit Intelligence.
2. **Routine « Veille »** : déclenchée par GitHub Actions à heure fixe. L'agent cherche, puis crée
   une tâche avec un résumé et un script.
3. **Notification** : « Ton sujet du jour est prêt ».
4. **Carnet dans chaque tâche** : un bloc-notes pour réécrire le script à la main.
5. **Interface en français** et parcours d'accueil pour créateurs.
6. **Internet avec Firecrawl** : l'agent cherche sur le web, lit les articles et trouve des images.
   La veille du matin en a besoin.
7. **Mise en ligne** : serveur sur Vercel, base chez Supabase, automatisations et sauvegarde de nuit
   via GitHub Actions.

### Version 2 : l'équipe d'agents
- **Plusieurs agents qui se passent le travail** :
  - le **scénariste** écrit le script à partir de la veille ;
  - le **monteur** prépare la vidéo (plans, images, voix) ;
  - l'**analyste** lit les statistiques et dit ce qui a marché.
- **Calendrier éditorial** : quoi publier, où et quand, avec les rappels.
- **Apprentissage automatique** : Amend3 retient ce qui marche sur la chaîne du créateur et s'améliore
  avec le temps. Construit avec notre propre mémoire dans Postgres.
- **Téléchargement de photos et de vidéos** trouvées sur internet, rangées dans le Drive du créateur.
- Canal Telegram construit par nous : l'agent écrit au créateur sur Telegram.
- Via Composio : Google Drive (stockage), Gmail, Instagram, Facebook, TikTok.
- Enregistrer sa voix et se filmer depuis la tâche.
- Statistiques des publications (« ce qui marche »).

### Version 3 : la production vidéo (la fonction qui fera venir les créateurs)
- Génération de vidéos par IA (modèles Google ou autres, à choisir selon les prix du moment).
- Motion design avec HyperFrames.
- Le monteur de la V2 assemble lui-même la vidéo avec les images et extraits trouvés.
- La voix du créateur, ou ElevenLabs via MCP s'il a déjà un compte.

## Design et expérience utilisateur

L'interface d'OpenDuet est propre, mais elle est pensée pour des employés de bureau, en anglais.
À revoir :

- **Langue** : tout en français (anglais plus tard).
- **Accueil** : on arrive directement dans la discussion ; l'agent pose 3 questions (ta niche, tes
  réseaux, ton ton) et les retient.
- **Navigation** : trois onglets seulement (Discussion, Tâches, Créations), les réglages ailleurs.
- **La tâche devient un « studio »** : sujet, recherche, script dans le carnet, puis plus tard la
  voix, la vidéo et la publication, dans une seule fiche.
- **Identité** : un nom, un logo et des couleurs à toi, à la place d'OpenDuet.

## Où ça tourne

| Rôle | Outil | Coût |
|---|---|---|
| Base Postgres | Supabase, offre gratuite (500 Mo, pause après 1 semaine sans activité) | gratuit |
| App et serveur | Vercel, offre Hobby (passer à Pro, 20 $/mois, dès les premières ventes) | gratuit au départ |
| Internet (recherche, lecture, images) | Firecrawl | offre gratuite au départ |
| Routines à heure fixe, sauvegardes | GitHub Actions | gratuit |
| Connexions aux apps | Composio, offre Hobby | gratuit jusqu'à 100 000 actions/mois |
| Modèle d'IA | Gemini, offre gratuite | gratuit, avec des limites |
| Vidéos (version 3) | À choisir | le poste le plus cher |

Budget de départ : 33 $.

## Décisions prises

- L'agent parle au créateur **dans l'app et par notification**. Telegram viendra en version 2.
- La génération de vidéos arrive en version 3.
- La base de données sera Postgres, chez **Supabase** (offre gratuite au départ).
- Pas de VPS pour l'instant : on y repensera après les premières ventes.
- **Mobile** : on commence par le web installable sur le téléphone (PWA). L'application native
  (`openbot/mobile`, React Native et Expo, en TypeScript) viendra plus tard, quand les ventes
  paieront les comptes Apple et Google.
- L'interface parle français et tutoie le créateur.
- **Design noir et blanc, proche de ChatGPT** : fond blanc (gris très foncé en sombre), réponses de
  l'agent sans bulle, messages du créateur dans une bulle grise.
- **L'utilisateur commence par la discussion** : plus d'assistant d'accueil. L'agent pose lui-même les
  3 questions (niche, réseaux, ton) et les retient dans sa mémoire.
- Le serveur est hébergé sur **Vercel**, et les automatisations à heure fixe passent par
  **GitHub Actions**.
- Les conversations sont rangées dans nos propres tables (`chat_threads`), plus chez CopilotKit.
- Dès la V2 : plusieurs agents, calendrier éditorial et apprentissage automatique.
- Dès la V1 : l'agent navigue sur internet avec Firecrawl.
- **Connexions préconfigurées** : le serveur ajoute lui-même les connecteurs au démarrage ; le créateur
  n'a plus qu'à cliquer sur « Connecter ».
  - Prêts tout de suite, sans compte : Firecrawl, Exa, Parallel, Routines.
  - Un clic avec son compte : Notion, Higgsfield.
  - Après un réglage unique par le propriétaire : Google Drive, Gmail et Agenda (client OAuth Google) ;
    YouTube, Instagram, Facebook, TikTok, LinkedIn et X (clé Composio).
  - Plus tard : ElevenLabs et HyperFrames.
- **Le studio de génération (image, vidéo, remplacement de personnage) se construit dans Amend3**,
  comme moteur de la page « Créations », pas comme une app à part.
- **Remplacement de personnage : Openjutsu** (MiniMax H3 + SAM 3.1, workflow ComfyUI de Comfy-Org),
  hébergé sur RunPod Serverless.
  - La licence MiniMax H3 exclut les États-Unis, l'Union européenne (France et Antilles françaises
    comprises), le Royaume-Uni et la Corée du Sud. **La fonction est masquée pour ces pays**
    (pays du numéro de téléphone et adresse IP) ; tout le reste de l'app y reste disponible.
  - Les serveurs Openjutsu tournent hors de ces pays : en Islande (EUR-IS-1, le seul centre islandais qui accepte les volumes réseau), sur une
    RTX PRO 6000 de 96 Go (format nvfp4, cartes Blackwell uniquement).
  - Modèles : 46,35 Go au total ; prévoir un volume d'environ 60 Go avec ComfyUI.
  - Obligations de la licence : afficher « MiniMax H3 » dans l'interface, joindre les licences
    MiniMax et SAM, conditions d'utilisation reprenant leurs interdictions, garde-fous contre
    l'usurpation d'identité et les mineurs, bouton « Signaler », mention « généré par IA » sur
    toute publication.
  - Alternative libre gardée en réserve : Wan 2.2 Animate (Apache 2.0, ≈ 27 Go, cartes de 48 Go).
- **Vidéo simple et images, au lancement** : modèles payés à l'appel de RunPod (Public Endpoints),
  sans frais fixes ; on hébergera nous-mêmes un modèle quand le volume le justifiera.

## Décisions encore ouvertes

- Les deux premières automatisations à construire.
- Le premier type de créateur visé (YouTube, TikTok, Instagram…).
- Le téléchargement de vidéos : privilégier les banques libres de droits (Pexels, Pixabay),
  car prendre des vidéos sur YouTube ou TikTok enfreint leurs conditions et souvent le droit d'auteur.
