#!/usr/bin/env bash
# Instala o motor de reconhecimento facial no VPS (OpenCV + modelos YuNet/SFace do opencv_zoo). Rode como root na pasta do app:
#   cd /var/www/talk && bash deploy/vps-face-setup.sh
set -euo pipefail
APP_DIR="${APP_DIR:-$(pwd)}"; D="$APP_DIR/models/face"; mkdir -p "$D"
B=https://github.com/opencv/opencv_zoo/raw/main/models
export DEBIAN_FRONTEND=noninteractive
PY=python3
ok_cv() { "$1" -c 'import cv2,numpy;v=tuple(int(x) for x in cv2.__version__.split(".")[:2]);assert v>=(4,8) and hasattr(cv2,"FaceRecognizerSF")' 2>/dev/null; }
if ! ok_cv python3; then # OpenCV do sistema ausente ou antigo (o modelo YuNet 2023 pede 4.8+): usa um ambiente virtual próprio
  V=/opt/talk-face-venv; echo "• instalando OpenCV em $V"
  apt-get update -qq && apt-get install -y -qq python3-venv python3-pip >/dev/null
  [ -x "$V/bin/python" ] || python3 -m venv "$V"; "$V/bin/pip" install -q --no-input opencv-python-headless numpy
  ok_cv "$V/bin/python" || { echo "✘ OpenCV não ficou utilizável"; exit 1; }; PY="$V/bin/python"
fi
"$PY" -c 'import cv2;print("✔ OpenCV",cv2.__version__)'
if [ "$PY" != python3 ] && [ -f "$APP_DIR/.env" ] && ! grep -q '^FACE_PYTHON=' "$APP_DIR/.env"; then echo "FACE_PYTHON=$PY" >> "$APP_DIR/.env"; echo "• FACE_PYTHON gravado no .env"; fi
get() { # arquivo url tamanho-mínimo
  if [ -f "$D/$1" ] && [ "$(stat -c %s "$D/$1")" -gt "$3" ]; then echo "✔ $1 já existe"; return; fi
  curl -fL --retry 3 -o "$D/$1.tmp" "$2" && [ "$(stat -c %s "$D/$1.tmp")" -gt "$3" ] && mv "$D/$1.tmp" "$D/$1" && echo "✔ $1" || { rm -f "$D/$1.tmp"; echo "✘ falha ao baixar $1"; exit 1; }
}
get face_detection_yunet_2023mar.onnx "$B/face_detection_yunet/face_detection_yunet_2023mar.onnx" 100000
get face_recognition_sface_2021dec.onnx "$B/face_recognition_sface/face_recognition_sface_2021dec.onnx" 1000000
chmod -R go-w "$D"; echo "Pronto. Reinicie: pm2 restart all   |   Cadastrar o root: node scripts/enroll-face.js root foto1.jpg foto2.jpg"
