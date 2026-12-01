"""Offline recognition spot-check; no recordings or source text leave this computer."""
import json, re, sys, subprocess
from pathlib import Path
root=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(root/'.local/asr/site'))
from faster_whisper import WhisperModel
import numpy as np
sys.stdout.reconfigure(encoding='utf-8')
folder=root/'.local/asr/models/models--Systran--faster-whisper-small/snapshots'
model=WhisperModel(str(next(folder.iterdir())),device='cpu',compute_type='int8',cpu_threads=4,local_files_only=True)
out=[]
for level in ['a1','a2','b1']:
    manifest=json.loads((root/f'apps/web/public/assets/voices/es-{level}-gemini/manifest.json').read_text('utf-8'))
    bindings=json.loads((root/f'content/editorial/es-{level}-v2/speech-bindings.json').read_text('utf-8'))
    seen=set(); samples=[]
    for b in bindings:
        if b['key'] in manifest['clips'] and b['speaker'] not in seen and len(b['text'].split())>=6:
            seen.add(b['speaker']); samples.append(b)
        if len(samples)>=5: break
    if level=='b1':
        extra=next((b for b in bindings if b['speaker']=='person-d1931b38f' and len(b['text'].split())>=8),None)
        if extra: samples.append(extra)
    for b in samples:
        c=manifest['clips'][b['key']]
        pcm=subprocess.run([str(root/'.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe'),'-v','error','-i',str(root/'apps/web/public'/c['path']),'-f','f32le','-ar','16000','-ac','1','pipe:1'],capture_output=True,check=True).stdout
        segments,_=model.transcribe(np.frombuffer(pcm,dtype=np.float32),language='es',beam_size=5,condition_on_previous_text=False,vad_filter=False)
        transcript=' '.join(s.text.strip() for s in segments)
        row={'level':level,'speaker':b['speaker'],'source':b['text'],'transcript':transcript,'path':c['path']}
        out.append(row); print(json.dumps(row,ensure_ascii=False),flush=True)
        (root/'.local/spanish-learning-2026/audio-local-check.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n','utf-8')
