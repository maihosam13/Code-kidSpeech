import sys
import pathlib
import sounddevice as sd
import soundfile as sf

SR = 16000
SECONDS = 2

folder = sys.argv[1]                                
label = sys.argv[2]                               
count = int(sys.argv[3]) if len(sys.argv) > 3 else 10

out = pathlib.Path("recordings") / folder
start = len(list(out.glob("*.wav"))) + 1

for i in range(start, start + count):
    input(f"[{i}] دوسي Enter وبعدها قولي الكلمة... ")
    audio = sd.rec(int(SECONDS * SR), samplerate=SR, channels=1, dtype="float32")
    sd.wait()
    sf.write(out / f"{label}_{i:02d}.wav", audio, SR)
    print("اتحفظ")