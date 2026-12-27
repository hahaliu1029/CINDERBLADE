// The local bank is a classic script so a double-clicked file:// build needs no fetch.
(function (win) {
  'use strict';
  const bank = win.TartarusSound;
  delete win.TartarusSound;
  const Live = win.AudioContext || win.webkitAudioContext;
  const Offline = win.OfflineAudioContext || win.webkitOfflineAudioContext;
  const rate = 48000;
  const level = .84;
  const clips = Object.create(null);
  const voices = new Map();
  const last = new Map();
  const pending = new Map();
  // Per cue: minimum spacing (seconds), gain, pitch range, optional base rate.
  const mix = {
    slash1: [.07, .88, .04], slash2: [.07, .9, .04], slash3: [.09, .92, .03],
    hit: [.055, .67, .123], crit: [.075, .86, .075], kill: [.085, .60, .09],
    hurt: [.15, 1.04, .04], dash: [.08, .92, .065], nova: [.19, .96, .04],
    cast: [.1, .69, .055], pickup: [.055, .81, .075], warn: [.23, .76, .015],
    select: [.07, .77, .03], boon: [.21, .95, 0], enter: [.32, .88, 0],
    boss: [1, 1, 0], death: [1, .97, 0], victory: [1, 1, 0],
    bow: [.06, .87, .045], axe: [.095, .74, .073], ultimate: [.38, 1, .02],
    howl: [.54, .88, .04], pot: [.065, .71, .095], pact: [.38, .94, .015],
    evade: [.15, 1.42, .025, 1.12], counter: [.14, .85, .025, .93],
    block: [.24, .89, .035, .77], guard: [.25, .94, .015, 1.03],
    haul: [.32,.76,.014,1.28], slam: [.29,.95,.033,.94], rend: [.19,.84,.037,1.06],
    deflect: [.105, .94, .055, 1.18], knell: [1, .89, 0, .78], oath: [1, .94, 0, 1],
  };
  const scoreLevel={forge:.55,gaoler:.49};
  let ctx, master, music, limiter;
  let muted = false, paused = false, boss = false, loading = false;

  // Cut pairs of short, non-musical textures from the effects atlas once.
  // One buffer per response keeps a whole volley to one voice and one pan.
  function makeFeedback(decoder, sampleRate) {
    const frames = ms => Math.round(ms * sampleRate / 1000);
    function join(id, layers) {
      const end = Math.max(...layers.map(([, , length, , delay = 0]) => frames(delay + length)));
      const clip = decoder.createBuffer(1, end, sampleRate);
      const out = clip.getChannelData(0);
      // Input, offset (ms), length (ms), gain, delay (ms), reverse.
      for (const [name, offset, length, gain, delay = 0, reverse = false] of layers) {
        const input = clips[name].getChannelData(0);
        const start = frames(offset), at = frames(delay);
        const count = frames(delay + length) - at;
        const attack = frames(2), release = Math.min(frames(40), count / 3);
        for (let i = 0; i < count; i++) {
          const tail = count - 1 - i;
          const edge = i < attack ? i / attack : tail < release ? tail / release : 1;
          const fade = edge * edge * (3 - 2 * edge);
          out[at + i] += input[start + (reverse ? count - 1 - i : i)] * gain * fade;
        }
      }
      clips[id] = clip;
    }
    // Rising air, a tight double impact, a dead stop, a ringing ward and a glint.
    join('evade',   [['cast', 385, 255, .98, 0, true], ['slash2', 238, 131, 1.15, 15]]);
    join('counter', [['crit', 44, 95, .55], ['slash3', 111, 158, .67, 52]]);
    join('block',   [['hit', 7, 96, .69], ['slash2', 124, 94, .62, 8]]);
    join('guard',   [['kill', 5, 77, .63], ['cast', 378, 314, 1.05, 12]]);
    join('deflect', [['crit', 47, 50, .37], ['slash3', 303, 88, 1.12, 5]]);
    // The steel point meets the stone just after impact hold + 0.56s.
    join('knell',   [['nova', 25, 970, .48], ['cast', 118, 432, .44, 76, true],
      ['crit', 42, 331, .72, 519], ['hit', 3, 209, .52, 537], ['enter', 179, 912, .43, 628]]);
    // A chain hauled taut, snapping on the third clink. The soft high
    // answering chime belongs to the first contact with the little hound.
    join('oath', [['cast', 90, 579, .67, 32, true], ['hit', 15, 103, .36, 292],
      ['crit', 49, 143, .49, 454], ['slash3', 42, 362, .78, 587],
      ['crit', 7, 352, .29, 657], ['enter', 312, 1070, .39, 697],
      ['boon', 127, 957, .57, 937], ['pickup', 28, 242, .49, 1453]]);
  }

  // Warm up buffers without opening an audio output or requesting autoplay.
  function prepare(decoder) {
    if (!bank || loading) return;
    loading = true;
    for (const name of Object.keys(bank.lengths)) {
      const data = Uint8Array.fromBase64 ? Uint8Array.fromBase64(bank[name])
        : Uint8Array.from(atob(bank[name]), c => c.charCodeAt(0));
      delete bank[name];
      decoder.decodeAudioData(data.buffer).then(buffer => {
        if (name === 'forge' || name === 'gaoler') {
          clips[name] = buffer;
          updateScore();
          return;
        }
        const samples = buffer.getChannelData(0);
        const ratio = buffer.sampleRate / rate;
        // Isolate each cue, so pitch variation cannot reach the next sound.
        for (const [id, [start, length, atlas = 'effects']] of Object.entries(bank.clips)) {
          if (atlas !== name) continue;
          const count = Math.round(length * ratio);
          const offset = Math.round(start * ratio);
          const clip = decoder.createBuffer(1, count, buffer.sampleRate);
          clip.copyToChannel(samples.subarray(offset, offset + count), 0);
          clips[id] = clip;
        }
        if (name === 'effects') makeFeedback(decoder, buffer.sampleRate);
        // The effect banks may finish in any order on the first input.
        for (const [key, cue] of pending) {
          if (!clips[cue.id]) continue;
          pending.delete(key);
          if (ctx.currentTime - cue.time < .18) play(cue.id, cue.pan, cue.source);
        }
      }).catch(() => {
        // Audio is optional. A malformed clip must not interrupt a run.
      });
    }
  }

  function glide(node, value, time) {
    node.gain.setTargetAtTime(value, ctx.currentTime, time);
  }
  function updateScore() {
    if (!ctx) return;
    const id = boss ? 'gaoler' : 'forge';
    if (!clips[id]) return;
    if (!voices.has(id)) {
      const source = ctx.createBufferSource();
      const volume = ctx.createGain();
      volume.gain.value = 0;
      source.buffer = clips[id];
      source.loop = true;
      source.loopEnd = bank.lengths[id] / rate;
      source.connect(volume).connect(music);
      voices.set(id, {source, volume});
      source.start();
    }
    // Keep at most one source per score. Reversing a fade reuses the same voice.
    for (const [key, voice] of voices) {
      clearTimeout(voice.stop);
      if (key === id) {
        glide(voice.volume, scoreLevel[key], .09);
      } else {
        glide(voice.volume, 0, .10);
        voice.stop = setTimeout(() => {
          voice.source.stop();
          voice.volume.disconnect();
          voices.delete(key);
        }, 750);
      }
    }
  }
  function dynamics(context, output) {
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -7;
    compressor.knee.value = 6;
    compressor.ratio.value = 10;
    compressor.attack.value = .002;
    compressor.release.value = .13;
    // Catch coincident transients that beat the compressor's 2 ms attack.
    const ceiling = context.createWaveShaper();
    ceiling.curve = Float32Array.from({length: 2049}, (_, i) => {
      const x = i / 1024 - 1;
      if (Math.abs(x) <= .72) return x;
      return Math.sign(x) * (.72 + .27 * Math.tanh((Math.abs(x) - .72) / .27));
    });
    compressor.connect(ceiling).connect(output);
    return compressor;
  }
  function unlock() {
    if (!Live || !bank) return;
    if (!ctx) {
      try {
        ctx = new Live({latencyHint: 'interactive'});
      } catch { return; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : level;
      music = ctx.createGain();
      music.gain.value = paused ? .25 : 1;
      limiter = dynamics(ctx,master);
      music.connect(limiter);
      master.connect(ctx.destination);
      prepare(ctx);
      updateScore();
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }
  // A whole volley can reach the target in a tenth of a second.
  // Preserve the first crack and let the following contacts sit behind
  // it. A critical hit may still punch through. Warnings use no such duck.
  function strength(id,source,now,history) {
    const key=source+'/'+id;
    const previous=history.get(key)??-Infinity;
    if(now-previous<mix[id][0])return 0;
    history.set(key,now);
    if(id!=='hit'&&id!=='crit')return 1;
    const other=history.get(source+(id==='hit'?'/crit':'/hit'))??-Infinity;
    const t=Math.min(1,(now-Math.max(previous,other))/.32);
    const floor=id==='crit'?.60:.24;
    return floor+(1-floor)*t*t*(3-2*t);
  }
  function play(id, pan = 0, source = 'scene') {
    if (!ctx || muted || !Object.hasOwn(mix, id)) return;
    if (source !== 'player' && source !== 'foe') source = 'scene';
    // A distant arrow rain or enemy rush must not silence the player's action.
    const key = source + '/' + id;
    const now = ctx.currentTime;
    if (!clips[id]) {
      pending.set(key, {id, pan, source, time: now});
      return;
    }
    const gain=strength(id,source,now,last);
    if(gain)voice(ctx,limiter,id,pan,source,gain,Math.random);
  }
  function voice(context,output,id,pan,source,gain,random,at) {
    const [, amplitude, detune, pitch = 1] = mix[id];
    const rain = source === 'scene' && id === 'bow';
    const foe = source === 'foe' && id !== 'boss' && id !== 'howl';
    const distant = foe && id !== 'warn' && id !== 'block';
    const src = context.createBufferSource();
    const volume = context.createGain();
    const stereo = context.createStereoPanner();
    src.buffer = clips[id];
    src.playbackRate.value = pitch * (rain ? .86 : foe ? .92 : 1) * (1 + (random() * 2 - 1) * detune);
    volume.gain.value = amplitude * gain * (rain ? .68 : distant ? .82 : 1);
    stereo.pan.value = Math.max(-.85, Math.min(.85, (Number(pan) || 0) * (source === 'player' ? .65 : 1)));
    src.connect(volume).connect(stereo).connect(output);
    if (at === undefined) {
      src.onended = () => stereo.disconnect();
      src.start();
    } else src.start(at);
  }
  // Render hit sounds at their simulation timestamps. Live audio is never
  // sampled from the machine and encoder stalls cannot delay a strike.
  async function bounce(samples,cues,hard,seed) {
    const context=new Offline(2,samples,rate), duration=samples/rate;
    const gain=context.createGain();
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0,0);
    gain.gain.linearRampToValueAtTime(level,.035);
    gain.gain.setValueAtTime(level,duration-.49);
    gain.gain.linearRampToValueAtTime(0,duration-.015);
    const bus=dynamics(context,gain);
    const recent=new Map(), random=win.Tartarus.makeRandom(seed);
    const name=hard?'gaoler':'forge';
    if (clips[name]) {
      const source=context.createBufferSource(), volume=context.createGain();
      source.buffer=clips[name];
      volume.gain.value=scoreLevel[name];
      source.connect(volume).connect(bus);
      source.start(0,(hard?32:48)-duration);
    }
    for(const {sound:id,pan,source='scene',time} of cues) {
      if(!clips[id]||!mix[id])continue;
      const gain=strength(id,source,time,recent);
      if(gain)voice(context,bus,id,pan,source,gain,random,time);
    }
    return context.startRendering();
  }
  function setMuted(value) {
    if (muted === !!value) return;
    muted = !!value;
    if (muted) pending.clear();
    if (ctx) glide(master, muted ? 0 : level, .012);
  }
  function setPaused(value) {
    if (paused === !!value) return;
    paused = !!value;
    if (ctx) glide(music, paused ? .25 : 1, .08);
  }
  function setBoss(value) {
    if (boss === !!value) return;
    boss = !!value;
    updateScore();
  }
  // A temporary branch of this document's mix. No microphone, desktop or
  // tab capture. Disconnect the branch, not the player's loudspeakers.
  // Preserve intact stems after an individual decoder failure. The export
  // dialog can distinguish a partial soundtrack from an intentional mute.
  function mixState(hard=boss) {
    if(muted)return 'muted';
    const music=!!clips[hard?'gaoler':'forge'];
    const ids=Object.keys(mix),n=ids.filter(id=>clips[id]).length;
    if(!music&&!n)return 'empty';
    return music&&n===ids.length?'ready':'partial';
  }
  function tap() {
    if (!ctx || muted || mixState()==='empty' || !ctx.createMediaStreamDestination) return null;
    const node = ctx.createMediaStreamDestination();
    master.connect(node);
    return {
      track: node.stream.getAudioTracks()[0],
      detach() {
        master.disconnect(node);
        for (const track of node.stream.getTracks()) track.stop();
      }
    };
  }
  win.AudioBus = {unlock, setMuted, setPaused, setBoss, play, tap, bounce, mixState,
    canMix:(hard=boss)=>!!(Offline&&['ready','partial'].includes(mixState(hard)))};
  if (Offline && bank) {
    try { prepare(new Offline(2, 1, rate)); } catch { /* Decode on unlock instead. */ }
  }
})(window);
