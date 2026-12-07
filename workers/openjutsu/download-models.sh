#!/usr/bin/env bash
# Télécharge les 7 modèles d'Openjutsu (46,35 Go) sur le volume réseau, aux révisions figées par
# Comfy-Org, puis vérifie chaque fichier par son empreinte SHA-256.
#
# À lancer une seule fois, depuis un pod temporaire bon marché qui a le volume monté :
#   bash download-models.sh /workspace
# (un pod voit le volume sur /workspace ; les serveurs serverless le voient sur /runpod-volume).
# Aucun de ces modèles n'est restreint sur Hugging Face : pas besoin de jeton.
set -euo pipefail

ROOT="${1:-/workspace}"
MODELS="$ROOT/models"
mkdir -p "$MODELS"/{diffusion_models,text_encoders,vae,checkpoints,loras}

if ! command -v hf >/dev/null; then
  pip install -q "huggingface_hub>=0.34"
fi
# Plain HTTP streaming. Xet buffers large chunks in memory and got the download killed on an 8 GB
# pod; over HTTP it still ran at about 200 MB/s on the volume.
export HF_HUB_DISABLE_XET=1
export HF_HUB_ENABLE_HF_TRANSFER=0

# dépôt | fichier dans le dépôt | révision | dossier sous models/ | sha256 (lu sur Hugging Face)
MANIFEST=$(cat <<'EOF'
Comfy-Org/MiniMax-H3|diffusion_models/minimax_h3_ref2va_pruned_int8_convrot.safetensors|1c41cfca8ebba91d0af792a05c5761fb2c3a7975|.|9255f52b6677845ad238f20dfaafa94727053694127ab7f255c048f0f9365779
Comfy-Org/MiniMax-H3|text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors|1c41cfca8ebba91d0af792a05c5761fb2c3a7975|.|35a88d51044231fe332301d7a62aa81e3f2cba62febeb446e2c1e3e0ef76f2c6
Comfy-Org/MiniMax-H3|vae/minimax_h3_video_vae_fp16.safetensors|1c41cfca8ebba91d0af792a05c5761fb2c3a7975|.|7c1f131492e7eddacaac9069a61b81bdd39de5cc96561e677c5eab1cdce5e522
Comfy-Org/MiniMax-H3|vae/minimax_h3_audio_vae_fp32.safetensors|1c41cfca8ebba91d0af792a05c5761fb2c3a7975|.|8e505d95dd1561d47abd43d4238fd40d9bb1ae9e147ed0a4cba778d76ae4db48
Comfy-Org/sam3.1|checkpoints/sam3.1_multiplex_fp16.safetensors|7bb8374780a725b4353ed31f3a9395c9742b5621|.|9ba99c92703c2e8b4f47de2d34a539bb8e18923049e238b780d70dbe6368eb03
akatz-ai/MiniMax-H3-Character-Swap-LoRA|h3_character_swap_v1.5.safetensors|d06323b7c8e70e97cdab48b78a1e05f786c8cba9|loras|8f2c3c3eba161df8d0c6099598b4730f641f5ce01e04cd16d2427cff8a35218f
lightx2v/Minimax-h3-Turbo|minimax_h3_fl2v_turbo_8step_v1.0_768p_comfyui_bf16.safetensors|3ec17a324ced54151364f24f8b5fb6bf7e26414f|loras|08cfe946033af7d27719b964b6e0a0e50c32138daabbd6ce4137e23df6bf9980
EOF
)

while IFS='|' read -r repo file rev dir sum; do
  dest="$MODELS/$dir"
  target="$dest/$file"
  if [ -s "$target" ]; then
    echo "déjà là : $file"
  else
    echo "téléchargement : $repo/$file"
    hf download "$repo" "$file" --revision "$rev" --local-dir "$dest"
  fi
  echo "$sum  $target" | sha256sum -c -
done <<< "$MANIFEST"

# Le cache de téléchargement n'a rien à faire sur un volume payé au Go.
rm -rf "$MODELS"/*/.cache "$MODELS"/.cache

du -sh "$MODELS"/*
df -h "$ROOT" | tail -1
