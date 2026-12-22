#!/usr/bin/env python3
"""Motor de reconhecimento facial (OpenCV: YuNet detecta, SFace gera o vetor de 128 números).
Uso: engine.py <arquivo-de-imagem> ...   -> imprime JSON [{"ok":true,"emb":[...128],"yaw":-1..1,"box":[x,y,w,h],"score":0.9} | {"ok":false,"error":"..."}]
Modelos em $FACE_MODEL_DIR (padrão: ./models/face): face_detection_yunet_2023mar.onnx e face_recognition_sface_2021dec.onnx"""
import sys, os, json
import numpy as np
import cv2

D = os.environ.get('FACE_MODEL_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'models', 'face')
DET = os.path.join(D, 'face_detection_yunet_2023mar.onnx')
REC = os.path.join(D, 'face_recognition_sface_2021dec.onnx')

def one(path, det, rec):
    img = cv2.imread(path)
    if img is None:
        return {'ok': False, 'error': 'imagem ilegível'}
    h, w = img.shape[:2]
    s = 960.0 / max(h, w)
    if s < 1:
        img = cv2.resize(img, (int(w * s), int(h * s)), interpolation=cv2.INTER_AREA)
        h, w = img.shape[:2]
    det.setInputSize((w, h))
    _, f = det.detect(img)
    if f is None or len(f) == 0:
        return {'ok': False, 'error': 'nenhum rosto encontrado'}
    f = sorted(f, key=lambda r: -(r[2] * r[3]))
    if len(f) > 1 and f[1][2] * f[1][3] > 0.35 * f[0][2] * f[0][3]:
        return {'ok': False, 'error': 'mais de um rosto na imagem'}
    r = f[0]
    if r[14] < 0.8 or r[2] < 80 or r[3] < 80:
        return {'ok': False, 'error': 'rosto pequeno ou pouco nítido, aproxime-se da câmera'}
    emb = rec.feature(rec.alignCrop(img, r)).flatten()
    emb = emb / (np.linalg.norm(emb) or 1.0)
    # marcos: olho direito, olho esquerdo, nariz, boca (x,y) em r[4:14]; guinada ≈ posição do nariz entre os olhos
    ex, nx = (r[4] + r[6]) / 2.0, r[8]
    iod = abs(r[6] - r[4]) or 1.0
    yaw = float(max(-1.0, min(1.0, (nx - ex) / iod * 2.0)))
    return {'ok': True, 'emb': [round(float(x), 6) for x in emb], 'yaw': round(yaw, 3), 'box': [float(r[0]), float(r[1]), float(r[2]), float(r[3])], 'score': round(float(r[14]), 3)}

def main():
    if not (os.path.exists(DET) and os.path.exists(REC)) or os.path.getsize(REC) < 1_000_000:
        print(json.dumps([{'ok': False, 'error': 'modelos de reconhecimento não instalados (rode deploy/vps-face-setup.sh)', 'setup': True}]))
        return 3
    det = cv2.FaceDetectorYN.create(DET, '', (320, 320), 0.8, 0.3, 5000)
    rec = cv2.FaceRecognizerSF.create(REC, '')
    print(json.dumps([one(p, det, rec) for p in sys.argv[1:]]))
    return 0

if __name__ == '__main__':
    sys.exit(main())
