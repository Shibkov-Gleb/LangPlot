"""Offline spot-check of available English speech. Never uploads recordings."""
import json,re,sys,wave,subprocess
from pathlib import Path
root=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(root/'.local/asr/site'))
from faster_whisper import WhisperModel
import numpy as np
sys.stdout.reconfigure(encoding='utf-8')
folder=root/'.local/asr/models/models--Systran--faster-whisper-small/snapshots'
model=WhisperModel(str(next(folder.iterdir())),device='cpu',compute_type='int8',cpu_threads=4,local_files_only=True)
norm=lambda s:re.sub(r'[^a-z0-9]','',s.lower())
out=[]
for level in ['a1','a2','b1']:
    manifest=json.loads((root/f'apps/web/public/assets/voices/en-{level}-gemini/manifest.json').read_text('utf-8'))
    bindings=json.loads((root/f'content/editorial/en-{level}-v3/speech-bindings.json').read_text('utf-8'))
    seen=set();samples=[]
    for b in bindings:
        clip=manifest['clips'].get(b['key'])
        if clip and b['speaker'] not in seen and len(b['text'].split())>=5:
            seen.add(b['speaker']);samples.append((b,clip))
        if len(samples)>=4:break
    for b,c in samples:
        pcm=subprocess.run([str(root/'.local/audio-tools/node_modules/ffmpeg-static/ffmpeg.exe'),'-v','error','-i',str(root/'apps/web/public'/c['path']),'-f','f32le','-ar','16000','-ac','1','pipe:1'],capture_output=True,check=True).stdout
        segments,_=model.transcribe(np.frombuffer(pcm,dtype=np.float32),language='en',beam_size=5,condition_on_previous_text=False,vad_filter=False)
        transcript=' '.join(s.text.strip() for s in segments)
        row={'level':level,'key':b['key'],'speaker':b['speaker'],'source':b['text'],'transcript':transcript,'exact':norm(b['text'])==norm(transcript),'path':c['path']}
        out.append(row);print(json.dumps(row,ensure_ascii=False),flush=True)
        (root/'.local/english-intensive-2026/audio-local-check.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n','utf-8')
