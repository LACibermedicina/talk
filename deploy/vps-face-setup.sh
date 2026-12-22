#!/usr/bin/env bash
# Instala o motor de reconhecimento facial no VPS (OpenCV + modelos YuNet/SFace do opencv_zoo). Rode como root na pasta do app:
#   cd /var/www/talk && bash deploy/vps-face-setup.sh
set -euo pipefail
APP_DIR="${APP_DIR:-$(pwd)}"; D="$APP_DIR/models/face"; mkdir -p "$D"
B=https://github.com/opencv/opencv_zoo/raw/main/models
if ! python3 -c 'import cv2,numpy' 2>/dev/null; then
  echo "• instalando OpenCV (python3-opencv)"; apt-get update -qq && apt-get install -y -qq python3-opencv python3-numpy
fi
python3 -c 'import cv2;print("✔ OpenCV",cv2.__version__); assert hasattr(cv2,"FaceRecognizerSF")'
get() { # arquivo url tamanho-mínimo
  if [ -f "$D/$1" ] && [ "$(stat -c %s "$D/$1")" -gt "$3" ]; then echo "✔ $1 já existe"; return; fi
  curl -fL --retry 3 -o "$D/$1.tmp" "$2" && [ "$(stat -c %s "$D/$1.tmp")" -gt "$3" ] && mv "$D/$1.tmp" "$D/$1" && echo "✔ $1" || { rm -f "$D/$1.tmp"; echo "✘ falha ao baixar $1"; exit 1; }
}
get face_detection_yunet_2023mar.onnx "$B/face_detection_yunet/face_detection_yunet_2023mar.onnx" 100000
get face_recognition_sface_2021dec.onnx "$B/face_recognition_sface/face_recognition_sface_2021dec.onnx" 1000000
chmod -R go-w "$D"; echo "Pronto. Reinicie: pm2 restart all   |   Cadastrar o root: node scripts/enroll-face.js root foto1.jpg foto2.jpg"
