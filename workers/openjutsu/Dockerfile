# Amend3 : le serveur Openjutsu (remplacement de personnage) pour RunPod Serverless.
#
# L'image ne contient que le code : ComfyUI figé sur le commit testé par Comfy-Org, le paquet de
# nœuds `h3_character_swap` (GPL-3.0) avec le correctif de Comfy-Org, et le gestionnaire RunPod
# fourni par l'image de base. Les 46 Go de modèles restent sur le volume réseau, monté sur
# /runpod-volume : voir download-models.sh.

FROM runpod/worker-comfyui:5.10.0-base

# ComfyUI démarre avec le Python de /opt/venv : tout s'installe là, jamais dans /comfyui/.venv.
ENV VIRTUAL_ENV=/opt/venv

# ComfyUI v0.41.0, le commit sur lequel le workflow Openjutsu a été testé.
ARG COMFYUI_COMMIT=98cc0bf84b7cb1383654c5b402e7612d875d6d22
# akatz-labs/h3-character-swap-tool, le commit que corrige h3.patch.
ARG H3_COMMIT=0670e4fdf95adf2262caa4b81afed2a9c4ae4b7b

# ComfyUI au commit exact. Les fichiers non suivis (extra_model_paths.yaml) restent en place.
RUN git -C /comfyui init -q \
    && git -C /comfyui fetch -q --depth 1 https://github.com/comfyanonymous/ComfyUI "${COMFYUI_COMMIT}" \
    && git -C /comfyui checkout -q -f FETCH_HEAD \
    && uv pip install -r /comfyui/requirements.txt \
    && uv pip install "transformers>=4.50.3,<5" "huggingface-hub<1.0"

# Le paquet de nœuds, corrigé comme dans Openjutsu. Le correctif s'applique dans le clone : dans
# /comfyui, qui est un dépôt git, `git apply` le sauterait sans rien dire. Le grep le vérifie.
COPY h3.patch /tmp/h3.patch
RUN git clone -q https://github.com/akatz-labs/h3-character-swap-tool /tmp/h3 \
    && git -C /tmp/h3 checkout -q "${H3_COMMIT}" \
    && git -C /tmp/h3 apply --directory=worker_nodes/h3_character_swap /tmp/h3.patch \
    && cp -r /tmp/h3/worker_nodes/h3_character_swap /comfyui/custom_nodes/h3_character_swap \
    && grep -q imageio-ffmpeg /comfyui/custom_nodes/h3_character_swap/requirements.txt \
    && uv pip install -r /comfyui/custom_nodes/h3_character_swap/requirements.txt \
    && rm -rf /tmp/h3 /tmp/h3.patch

# Où ComfyUI cherche les modèles sur le volume (celui de l'image de base oublie
# diffusion_models et text_encoders).
COPY extra_model_paths.yaml /comfyui/extra_model_paths.yaml

# Démarre ComfyUI une fois, sans carte graphique, pour qu'un nœud cassé fasse échouer la
# construction ici plutôt que sur un serveur payé à la seconde.
RUN cd /comfyui && timeout 300 python main.py --quick-test-for-ci --cpu
