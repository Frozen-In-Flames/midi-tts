import subprocess, math, wave, struct
# MIDI notes: C4 E4 G4 C5 melody, each segment of voice take pitch-shifted to note
notes=[60,64,67,72]
src="/home/hatch/workspace/your_files/fif-plugin-demo/voice-frozen-in-flames-1.wav"
# get duration
out=subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",src]).decode().strip()
dur=float(out); seg=dur/len(notes)
parts=[]
for i,n in enumerate(notes):
    semis=n-60  # relative to C4 base assumption
    ratio=2**(semis/12)
    p=f"seg{i}.wav"
    # asetrate shifts pitch+tempo, atempo restores tempo: voice formants shift with pitch (chipmunk guard: limit ratio)
    subprocess.check_call(["ffmpeg","-y","-v","error","-ss",str(i*seg),"-t",str(seg),"-i",src,
      "-af",f"asetrate=22050*{ratio},aresample=22050,atempo={1/ratio}",p])
    parts.append(p)
with open("list.txt","w") as f:
    for p in parts: f.write(f"file '{p}'\n")
subprocess.check_call(["ffmpeg","-y","-v","error","-f","concat","-safe","0","-i","list.txt","midi-tts-demo.wav"])
print("done",dur,seg)
