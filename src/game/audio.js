export class DriveAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.engine = null;
    this.engineSub = null;
    this.engineGain = null;
    this.tireGain = null;
    this.muted = false;
    this.layers=[]
    this.clips=['formula','maranello','diesel','load'].map(name=>
      fetch('./audio/'+name+'.wav').then(r=>r.ok?r.arrayBuffer():null).catch(()=>null))
    this.configure(0,0);
    try { this.muted = localStorage.getItem('yu7-drift-muted') === '1'; } catch { /* optional */ }
  }

  async init(){
    try { await this.open() } catch(error) {
      this.disabled=true
      this.context=null
      console.warn('音频不可用，继续静音驾驶',error)
    }
  }

  async open() {
    if (this.disabled) return;
    if (this.context) {
      if (this.context.state === 'suspended') await this.context.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    this.context = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    const limiter=ctx.createDynamicsCompressor()
    limiter.threshold.value=-10
    limiter.ratio.value=5
    this.master.connect(limiter).connect(ctx.destination)
    this.clips.forEach(async (clip,i)=>{
      try{
        const data=await clip
        if(!data)return
        const buffer=await ctx.decodeAudioData(data)
        const source=ctx.createBufferSource(),volume=ctx.createGain(),filter=ctx.createBiquadFilter()
        source.buffer=buffer;source.loop=true
        volume.gain.value=0
        filter.type='lowpass';filter.Q.value=.45
        source.connect(filter).connect(volume).connect(this.master)
        source.start()
        this.layers[i]={source,volume,filter}
      }catch(e){console.warn('声浪采样加载失败',e)}
    })

    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 780;
    engineFilter.Q.value = 1.6;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine = ctx.createOscillator();
    this.engine.type = 'sawtooth';
    this.engine.frequency.value = 55;
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'triangle';
    this.engineSub.frequency.value = 28;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.45;
    this.engine.connect(engineFilter);
    this.engineSub.connect(subGain).connect(engineFilter);
    engineFilter.connect(this.engineGain).connect(this.master);
    this.engine.start();
    this.engineSub.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      data[i] = (seed / 1073741823.5 - 1) * 0.7;
    }
    // Reuse the noise buffer for a filtered induction rush, plus a tuned harmonic.
    const rush=ctx.createBufferSource()
    rush.buffer=noiseBuffer;rush.loop=true
    this.jet=ctx.createBiquadFilter()
    this.jet.type='bandpass';this.jet.Q.value=.84
    this.rush=ctx.createGain();this.rush.gain.value=0
    rush.connect(this.jet).connect(this.rush).connect(this.master)
    rush.start()
    this.spool=ctx.createOscillator()
    this.turbine=ctx.createGain();this.turbine.gain.value=0
    this.spool.connect(this.turbine).connect(this.master);this.spool.start()
    const tire = ctx.createBufferSource();
    tire.buffer = noiseBuffer;
    tire.loop = true;
    const tireFilter = ctx.createBiquadFilter();
    tireFilter.type = 'bandpass';
    tireFilter.frequency.value = 1350;
    tireFilter.Q.value = 0.65;
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    tire.connect(tireFilter).connect(this.tireGain).connect(this.master);
    tire.start();
    this.filter=engineFilter
    this.sub=subGain
    this.wind=ctx.createBiquadFilter()
    this.wind.type='bandpass'
    this.bed=ctx.createGain();this.bed.gain.value=0
    const air=ctx.createBufferSource()
    air.buffer=noiseBuffer;air.loop=true
    air.connect(this.wind).connect(this.bed).connect(this.master);air.start()
    this.impacts=ctx.createGain();this.impacts.gain.value=0
    this.impacts.connect(this.master)
    const drops=ctx.createBufferSource()
    drops.buffer=ctx.createBuffer(1,ctx.sampleRate*7,ctx.sampleRate)
    const samples=drops.buffer.getChannelData(0)
    // Reuse eight decaying strikes instead of evaluating millions of sinusoids on input.
    const strikes=Array.from({length:8},(_,j)=>{
      const freq=(590+j*280)*2*Math.PI/ctx.sampleRate
      return Float32Array.from({length:2400},(_,k)=>Math.exp(-k/530)*(Math.sin(k*freq)+.54*Math.sin(k*freq*1.47)))
    })
    for(let j=0;j<360;j++){
      const hit=strikes[j%8],offset=Math.floor(Math.random()*(samples.length-hit.length))
      const gain=Math.random()**3
      for(let k=0;k<hit.length;k++)samples[k+offset]+=gain*hit[k]
    }
    drops.loop=true;drops.connect(this.impacts);drops.start()
    this.configure(this.voice,this.weather)
    await ctx.resume();
  }

  configure(voice,weather){
    this.voice=voice;this.weather=weather
    if(!this.filter)return
    const [wave,sub,cutoff,level]=[
      ['sawtooth','triangle',2450,.19],['sawtooth','square',1280,.32],
      ['square','triangle',410,1.2],['sine','sine',3200,.4]
    ][voice]
    this.engine.type=wave;this.engineSub.type=sub
    this.filter.frequency.value=cutoff;this.sub.gain.value=level
    this.wind.frequency.value=[4100,680,1250,380,2350][weather]
    this.wind.Q.value=[.44,2,1.1,1.35,.56][weather]
  }

  async audition(){
    if(this.muted)return
    await this.init()
    if(this.context)this.previewUntil=this.context.currentTime+2.7
  }

  update(rpm, speed, slip, active, throttle=0, inside=false, gear, boosting=false) {
    if (!this.context) return;
    const now = this.context.currentTime;
    boosting=active&&boosting
    if(active)this.previewUntil=0
    if(!active && now<this.previewUntil){
      const f=(this.previewUntil-now)/2.7
      throttle=f>.48?1:0
      rpm=950+Math.sin(f*Math.PI)**2*5250
      active=true
    }
    // The base recording follows crank speed, the second layer responds to engine load.
    const r=Math.min(1,Math.max(0,(rpm-900)/6900))
    const load=throttle>0 ? .68+.32*Math.min(1,speed/30) : .14
    if(boosting!==!!this.boost){
      this.boost=boosting
      this.transition=now
    }
    const age=now-(this.transition??-10)
    const surge=boosting?1+.85*Math.exp(-age*9):Math.exp(-age*7)
    const wind=Math.min(1,speed/65)
    const voice=this.voice
    const recorded=voice<3&&this.layers[voice]
    const gain=active?(inside?.73:1):0
    const tone=[570,330,210,740][voice]
    this.jet.frequency.setTargetAtTime(boosting?1400+2300*r+950*wind:420+wind*1220,now,.065)
    this.rush.gain.setTargetAtTime(gain*(.075*wind**2+surge*.31),now,boosting?.021:.068)
    this.spool.frequency.setTargetAtTime(tone*(.68+.55*r+.42*wind+(boosting?.66:0)),now,.102)
    this.turbine.gain.setTargetAtTime(gain*surge*(voice===3?.046:.024),now,.038)
    if(Number(gear)>Number(this.lastGear)&&throttle>0&&voice!==3)this.shiftUntil=now+.085
    this.lastGear=gear
    const lift=now<this.shiftUntil?.35:1
    this.layers.forEach(({source,volume,filter},i)=>{
      const underLoad=i===3
      const amount=underLoad ? (recorded?[.16,.38,.18][voice]*r*load:0)
        :i===voice?[.49,.57,.5][voice]*(.49+.23*r+.28*load):0
      volume.gain.setTargetAtTime(amount*gain*lift*(boosting?(underLoad?1.55:1.14):1),now,.032)
      if(!amount)return
      const pitch=underLoad ? [.77,.49,.34][voice]*(1+1.04*r)
        :[.88,1,.58][i]+[2.16,1.72,.86][i]*r
      source.playbackRate.setTargetAtTime(pitch*(boosting?1.105:1),now,.048)
      filter.frequency.setTargetAtTime((inside?.65:1)*(950+2800*r+load*2100+(boosting?2600:0)),now,.065)
    })
    const hz=voice===3?78+speed*6+(speed<1?r*175:0):44+rpm/60*2.2
    const drift=.86+.14*Math.sin(now*1.7)
    const level=active?1:.25
    this.bed.gain.setTargetAtTime([.15,.033,.046,.105,.125][this.weather]*drift*level*(1+speed*.012),now,.12)
    this.impacts.gain.setTargetAtTime([.026,0,0,0,.16][this.weather]*level,now,.09)
    this.engine.frequency.setTargetAtTime(hz*(boosting?1.28:1), now, 0.035);
    this.engineSub.frequency.setTargetAtTime(hz * 0.5, now, 0.045);
    this.engineGain.gain.setTargetAtTime(recorded?0:gain*(.024+.028*r+(boosting?.027:0)),now,.045)
    this.tireGain.gain.setTargetAtTime(active ? Math.min(Math.max(slip - 5, 0) / 32, 1) * Math.min(speed / 12, 1) * 0.16 : 0, now, 0.035);
  }

  collision(strength = 1) {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + Math.min(strength, 15) * 5, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain.gain.setValueAtTime(Math.min(0.28, 0.05 + strength * 0.018), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + 0.25);
    osc.onended = () => { osc.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  checkpoint() {
    if (!this.context || this.muted) return;
    const ctx = this.context;
    const now = ctx.currentTime;
    [440, 660].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.07, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.20);
      osc.connect(gain).connect(this.master);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.22);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
    });
  }

  toggle() {
    this.muted = !this.muted;
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.context.currentTime, 0.025);
    try { localStorage.setItem('yu7-drift-muted', this.muted ? '1' : '0'); } catch { /* optional */ }
    return this.muted;
  }
}
