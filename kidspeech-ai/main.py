import hashlib
import io
import os

import librosa
import numpy as np
import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2Model


# MODEL_NAME = "facebook"
MODEL_NAME = "facebook/mms-300m"
LAYER = 8
SR = 16000

GOOD_DIST = float(os.getenv("GOOD_DIST", "0.275"))
BAD_DIST = float(os.getenv("BAD_DIST", "0.32"))

app = FastAPI(title="KidSpeech AI")

extractor = Wav2Vec2FeatureExtractor.from_pretrained(MODEL_NAME)
model = Wav2Vec2Model.from_pretrained(MODEL_NAME).eval()
ref_cache: dict[str, np.ndarray] = {}


def load_audio(data: bytes, what: str) -> np.ndarray:
    try:
        y, _ = librosa.load(io.BytesIO(data), sr=SR, mono=True)
    except Exception:
        raise HTTPException(400, f"The {what} could not be read as audio")
    y, _ = librosa.effects.trim(y, top_db=25)
    if len(y) < SR * 0.2:
        raise HTTPException(400, f"The {what} is too short or silent")
    return y


@torch.no_grad()
def embed(y: np.ndarray) -> np.ndarray:
    inputs = extractor(y, sampling_rate=SR, return_tensors="pt")
    out = model(**inputs, output_hidden_states=True)
    h = out.hidden_states[LAYER][0]                      # (frames, 768)
    h = torch.nn.functional.normalize(h, dim=1)
    return h.numpy()


def dtw_distance(a: np.ndarray, b: np.ndarray) -> float:
    D, wp = librosa.sequence.dtw(X=a.T, Y=b.T, metric="cosine")
    return float(D[-1, -1] / len(wp))


def ref_embedding(data: bytes) -> np.ndarray:
    key = hashlib.sha1(data).hexdigest()
    if key not in ref_cache:
        ref_cache[key] = embed(load_audio(data, "reference recording"))
    return ref_cache[key]


def to_score(dist: float) -> int:
    s = (BAD_DIST - dist) / (BAD_DIST - GOOD_DIST)
    return int(round(max(0.0, min(1.0, s)) * 100))


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/evaluate")
async def evaluate(audio: UploadFile = File(...), references: list[UploadFile] = File(...)):
    child = embed(load_audio(await audio.read(), "recording"))

    distances = []
    for ref in references:
        distances.append(dtw_distance(child, ref_embedding(await ref.read())))

    best = min(distances)  # the closest reference decides
    print(f">>> DIST={best:.4f}  all={[round(d, 4) for d in distances]}  "
          f"GOOD={GOOD_DIST} BAD={BAD_DIST}  score={to_score(best)}", flush=True)
    return {
        "score": to_score(best),
        "distance": round(best, 4),
        "references_used": len(references),
        "model": MODEL_NAME,
    }