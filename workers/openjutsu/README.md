# Serveur Openjutsu (remplacement de personnage)

Le moteur du remplacement de personnage d'Amend3 : le workflow
[Openjutsu](https://github.com/Comfy-Org/comfy-openjutsu) de Comfy-Org (MiniMax H3 + SAM 3.1),
servi par RunPod Serverless.

## Ce que contient ce dossier

| Fichier | Rôle |
|---|---|
| `Dockerfile` | L'image du serveur : ComfyUI v0.41.0 (commit `98cc0bf`), le paquet `h3_character_swap` corrigé, le gestionnaire RunPod |
| `h3.patch` | Le correctif de Comfy-Org pour le paquet de nœuds (GPL-3.0, comme le paquet) |
| `extra_model_paths.yaml` | Où ComfyUI trouve les modèles sur le volume réseau |
| `download-models.sh` | Télécharge et vérifie les 7 modèles (46,35 Go) sur le volume |
| `workflow/swap.api.json` | Le workflow envoyé au serveur (32 nœuds) |
| `workflow/swap.ts` | Remplit le workflow : vidéo, personnage, découpe, qualité, consigne, graine |

L'image est construite par `.github/workflows/openjutsu-image.yml` et publiée sur
`ghcr.io/dukensn/amend3-openjutsu`.

## Où ça tourne

- **Centre de données : EUR-IS-1 (Islande).** Hors des pays exclus par la licence MiniMax H3, et le
  seul centre islandais qui accepte les volumes réseau.
- **Carte : RTX PRO 6000, 96 Go (Blackwell).** L'encodeur de texte au format nvfp4 en a besoin.
- **Volume réseau de 60 Go** dans EUR-IS-1, avec les modèles sous `models/`.
- Point d'accès serverless : 0 serveur au repos, pas de frais quand personne ne génère.

## Mise en route

1. Construire l'image : lancer le workflow « openjutsu image » sur GitHub (onglet Actions).
   Si le paquet GHCR est privé, le rendre public dans ses réglages, ou donner à RunPod un accès au
   registre (dans la console RunPod, jamais dans une discussion).
2. Créer le volume de 60 Go dans EUR-IS-1.
3. Lancer un petit pod temporaire avec ce volume, y exécuter `download-models.sh /workspace`,
   puis supprimer le pod.
4. Créer le point d'accès serverless avec l'image, le volume, la RTX PRO 6000, 0 serveur minimum.
5. Test : une vidéo de 5 s en 480p avec `workflow/swap.api.json`.

## Licences

- MiniMax H3 : licence communautaire MiniMax. Exclut les États-Unis, l'Union européenne, le
  Royaume-Uni et la Corée du Sud : la fonction est masquée pour ces pays dans Amend3.
- SAM 3.1 : licence SAM de Meta.
- `h3_character_swap` et `h3.patch` : GPL-3.0.
- ComfyUI : GPL-3.0.
