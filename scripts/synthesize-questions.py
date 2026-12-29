"""표준 입력으로 받은 문장들을 Supertonic 3(기기 내 TTS)로 읽어 MP3로 저장한다.

generate-question-audio.mjs가 실행한다. 끝낸 id를 한 줄씩 표준 출력에 적는다.
"""
import json
import os
import sys

import soundfile
from supertonic import TTS

jobs = json.load(sys.stdin)
tts = TTS(auto_download=True)  # 처음 한 번 모델(약 400MB)을 내려받는다
for job in jobs:
    voice = tts.get_voice_style(voice_name=job["voice"])
    wav, _ = tts.synthesize(
        text=job["text"], voice_style=voice, total_steps=12, speed=job["speed"], lang="ko"
    )
    # 도중에 꺼져도 깨진 파일이 남지 않도록 임시 이름으로 쓴 뒤 바꾼다
    temporary = job["out"] + ".tmp"
    soundfile.write(temporary, wav.squeeze(), tts.sample_rate, format="MP3", subtype="MPEG_LAYER_III")
    os.replace(temporary, job["out"])
    print(job["id"], flush=True)
