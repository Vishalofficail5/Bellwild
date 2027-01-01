// Both samples are embedded in the page. Decode once after the first gesture.
let impactBuffer, musicBuffer, musicSource, musicOffset=0, musicStart=0;
function decodeSample(encoded){
  const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0));
  return audioContext.decodeAudioData(bytes.buffer)
}

function syncMusic(){
  if(!musicBuffer)return;
  const fight=w.boss>0 && w.bhp>0 && w.hp>0 && started;
  const play=fight && !muted && scene==='play';
  const now=audioContext.currentTime;
  if(!fight)musicOffset=0;
  if(!play && musicSource){
    if(fight)musicOffset=(now-musicStart)%musicBuffer.duration;
    const {source,gain}=musicSource;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0,now,.035);
    source.stop(now+.18);
    musicSource=null
  }else if(play && !musicSource){
    const source=audioContext.createBufferSource(),gain=audioContext.createGain();
    source.buffer=musicBuffer;source.loop=true;
    gain.gain.setValueAtTime(0,now);
    gain.gain.setTargetAtTime(.56,now,.09);
    source.connect(gain).connect(master);
    source.start(now,musicOffset);
    musicStart=now-musicOffset;
    musicSource={source,gain}
  }
}

function playImpact(){
  // At -16 dB peak, the original needs a boost against the score.
  const source=audioContext.createBufferSource(),gain=audioContext.createGain();
  source.buffer=impactBuffer;
  gain.gain.value=3.4;
  source.connect(gain).connect(master);
  source.start()
}
let audioContext,master,noiseBuffer,muted=false,wind;
function unlock(){
  if(muted||!window.AudioContext)return;
  if(!audioContext){
    let a=audioContext=new AudioContext();master=a.createGain();master.gain.value=.55;master.connect(a.destination);
    decodeSample(swordImpact).then(buffer=>{impactBuffer=buffer})
      .catch(err=>console.warn('Using fallback sword sound',err));
    decodeSample(bossMusic).then(buffer=>{musicBuffer=buffer;syncMusic()})
      .catch(err=>console.warn('Boss music unavailable',err));
    noiseBuffer=a.createBuffer(1,a.sampleRate*2,a.sampleRate);
    let samples=noiseBuffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    let src=a.createBufferSource(),gain=a.createGain();
    wind=a.createBiquadFilter();wind.type='lowpass';wind.frequency.value=500;
    gain.gain.value=.12;src.buffer=noiseBuffer;src.loop=true;src.connect(wind).connect(gain).connect(master);src.start()
  }
  if(audioContext.state=='suspended')audioContext.resume()
}
function tone(start,end,duration,volume,wave='sine',when=0){
  let a=audioContext;if(!a||muted)return;
  let at=a.currentTime+when,env=a.createGain(),src,param;
  if(wave=='noise'){
    src=a.createBufferSource();src.buffer=noiseBuffer;
    let filter=a.createBiquadFilter();filter.type='bandpass';filter.Q.value=.67;
    src.connect(filter).connect(env);param=filter.frequency
  }else {
    src=a.createOscillator();src.type=wave;src.connect(env);param=src.frequency
  }
  param.setValueAtTime(start,at);param.exponentialRampToValueAtTime(end,at+duration);
  env.gain.setValueAtTime(.0001,at);env.gain.exponentialRampToValueAtTime(volume,at+.011);
  env.gain.exponentialRampToValueAtTime(.0001,at+duration);
  env.connect(master);src.start(at);src.stop(at+duration+.012)
}
function sound(id){
  if(!audioContext||muted)return;
  if(id==='hit' && impactBuffer){playImpact();return}
  let f=.9+Math.random()*.18;
  if(id=='slash'){tone(320,4900,.24,.48,'noise');tone(520*f,135,.15,.1,'triangle')}
  if(id=='hit'){tone(150,42,.26,.47);tone(2500,350,.25,.55,'noise');tone(1390*f,1110,.3,.08,'triangle')}
  if(id=='hurt'){tone(190,35,.38,.4,'triangle');tone(1700,230,.37,.69,'noise')}
  if(id=='dash'){tone(2900,107,.36,.53,'noise');tone(900,246,.22,.094,'triangle')}
  if(id=='multi')for(let i=0;i<3;i++)tone(375*(1+i),640*(1+i),.26,.09,'sine',i*.05);
  if(id=='roll')tone(540,109,.4,.46,'noise');
  if(id=='step')tone(610*f,240,.15,.27,'noise');
  if(id=='slam'){tone(127,28,.64,.82);tone(820,95,.55,.92,'noise')}
  if(id=='ring'||id=='parry'){
    let base=id=='ring'?154:660;
    for(let i of [1,1.5,2.01,2.68,3.97])tone(i*base,i*base*.99,1.8/i,.18/i)
  }
  if(id=='heal'||id=='win')for(let i=0;i<5;i++)tone([440,554,660,880,1109][i],[440,554,660,880,1109][i],1.4,.14,'sine',i*(id=='win'?.19:.071))
  if(id=='bell')tone(432,666,.16,.09);
}
