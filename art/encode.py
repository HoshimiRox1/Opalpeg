"""Build stereo ambience with filtered noise and encode the movie."""
import wave, subprocess, tempfile
import numpy as np
from scipy.signal import butter,sosfilt
from pathlib import Path
def movie(frame,name,seconds):
 rate=48000
 fps=24
 n=rate*seconds
 t=np.arange(n)/rate
 rng=np.random.default_rng(334+seconds)
 def band(low,high):
  x=sosfilt(butter(3,[low,high],btype='bandpass',output='sos',fs=rate),rng.standard_normal(n))
  return x/x.std()
 def channel(phase):
  shore=.23+(.5-.5*np.cos(t*1.17+phase+np.sin(t*1.68)*.27))**2
  air=.32+(.5-.5*np.cos(t*1.17+phase-.83+np.sin(t*2.53)*.23))**2
  water=.58*band(65,183)*shore+.42*band(160,540)*air+.28*band(475,1720)*air+.2*band(1600,5200)*air**1.7
  if name=='mountain':water=.55*band(120,340)*shore+.27*band(350,950)*air+.19*band(970,4300)
  return water
 mono=channel(0)
 stereo=np.stack([channel(-.25),channel(.25)],axis=1)
 audio=(stereo+mono[:,None]*.77)*np.minimum(1,np.minimum(t,seconds-t)*3)[:,None]
 with tempfile.TemporaryDirectory() as tmp:
  wav=tmp+'/sound.wav'
  with wave.open(wav,'wb') as out:
   out.setparams((2,2,rate,n,'NONE',''))
   out.writeframes((np.clip(audio*.135,-1,1)*32767).astype('<i2').tobytes())
  out=Path(__file__).resolve().parents[1]/'assets'/(name+'.mp4')
  cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r',str(fps),'-i','-','-i',wav,'-vcodec','libx264','-preset','veryfast','-threads','2','-pix_fmt','yuv420p','-crf','16','-maxrate','2400k','-bufsize','4200k','-g',str(fps*2),'-acodec','aac','-b:a','128k','-movflags','+faststart',str(out)]
  enc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
  for i in range(fps*seconds):
   enc.stdin.write(frame(i/fps).tobytes())
  enc.stdin.close()
  if enc.wait():raise RuntimeError('Film encoding failed')
