"""Makes the ready-made voices: one small mp3 per sentence and language, from src/text/spoken.json.

python -I scripts/make-voices.py <folder with the voice models> <language> [word that a key must hold]
Models: indic-tiny-tts (CC BY 4.0) for en, hi, as and bn; Piper's ne_NP-chitwan-medium (CC0) for ne.
"""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

models, lang = Path(sys.argv[1]), sys.argv[2]
only = sys.argv[3] if len(sys.argv) > 3 else ''
root = Path(__file__).resolve().parent.parent
order = ['en', 'hi', 'as', 'bn', 'ne']
texts = json.loads((root / 'src/text/spoken.json').read_text(encoding='utf-8'))
MEN = {'rohan', 'biren', 'kamal', 'message1'}

if lang == 'ne':
    from piper_tts import PiperVoice, SynthesisConfig
    voice = PiperVoice.load(str(models / 'nepali/ne_NP-chitwan-medium.onnx'))
    rate = voice.config.sample_rate
    speakers = max(1, voice.config.num_speakers)
    def say(text, man):
        who = (1 if man else 0) % speakers
        return np.concatenate([c.audio_float_array for c in voice.synthesize(text, SynthesisConfig(speaker_id=who, length_scale=1.15))])
else:
    folder = models / {'en': 'english', 'hi': 'hindi', 'as': 'assamese', 'bn': 'bengali'}[lang]
    sys.path.insert(0, str(folder))
    from indic_tiny_tts.export.onnx_infer import TinyTTSOnnx
    tts = TinyTTSOnnx(folder, threads=2)
    rate = tts.sample_rate
    def say(text, man):
        return tts.synthesize(text, voice='male' if man else 'female', speed=0.9)

def save(job):
    key, wav = job
    level = np.abs(wav).max() or 1
    loud = np.flatnonzero(np.abs(wav) > level * 0.015)
    wav = wav[max(0, loud[0] - rate // 25): loud[-1] + rate // 8]
    rms = np.sqrt(np.mean(wav ** 2))
    wav = np.clip(wav * min(0.095 / rms, 0.95 / level), -1, 1)
    out = root / 'public/voice' / lang / f'{key}.mp3'
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', '-map_metadata', '-1', str(out)],
                   input=wav.astype('<f4').tobytes(), check=True)
    return len(wav) / rate

with ThreadPoolExecutor(3) as pool:
    jobs = []
    for group, lines in texts.items():
        for key, words in lines.items():
            name = key if group == 'phrases' else f'{group}.{key}'
            if only and only not in name:
                continue
            text = words[order.index(lang)]
            if not text.endswith(('.', '?', '।')):
                text += '.' if lang == 'en' else '।'
            jobs.append(pool.submit(save, (name, say(text, key.split('.')[0] in MEN))))
    print(lang, len(jobs), 'recordings', round(sum(j.result() for j in jobs)), 'seconds')
