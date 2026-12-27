/* A small in-memory MP4 writer for one fixed-step H.264 track and, when
   enabled, a stereo AAC-LC track. Export only. No codecs run while playing.
   AVC and AAC descriptions and access units are supplied by WebCodecs. */
;(function(scope){
  'use strict'
  const rate=48000,bitrate=192000
  const b=(...xs)=>Uint8Array.from(xs),zero=n=>new Uint8Array(n)
  const u16=n=>b(n>>>8,n),u32=n=>b(n>>>24,n>>>16,n>>>8,n)
  const chars=s=>Uint8Array.from(s,c=>c.charCodeAt(0))
  const size=xs=>xs.reduce((n,x)=>n+x.byteLength,0)
  function join(...xs){
    const out=zero(size(xs))
    let at=0
    for(const x of xs){out.set(x,at);at+=x.length}
    return out
  }
  const box=(tag,...data)=>join(u32(8+size(data)),chars(tag),...data)
  const full=(tag,flags,...data)=>box(tag,u32(flags),...data)
  const unity=join(u32(65536),zero(12),u32(65536),zero(12),u32(0x40000000))
  const ftyp=box('ftyp',chars('isom'),u32(512),chars('isomiso2avc1mp41'))
  const dataInfo=box('dinf',full('dref',0,u32(1),full('url ',1)))
  const reference=join(zero(6),u16(1))
  const descriptor=(type,...data)=>{
    if(size(data)>127)throw Error('AAC configuration too large')
    return join(b(type,size(data)),...data)
  }
  function sampleEntry(track){
    if(track.audio){
      const cfg=descriptor(5,track.config)
      const decoder=descriptor(4,b(0x40,0x15,0,0,0),u32(bitrate*2),u32(bitrate),cfg)
      const esds=full('esds',0,descriptor(3,b(0,2,0),decoder,descriptor(6,b(2))))
      return box('mp4a',reference,zero(8),u16(2),u16(16),zero(4),u16(rate),u16(0),esds)
    }
    const color=track.color||{}
    const matrix=color.matrix==='smpte170m'||color.matrix==='bt470bg'?6:1
    const transfer=color.transfer==='iec61966-2-1'?13:1
    const colr=box('colr',chars('nclx'),u16(1),u16(transfer),u16(matrix),b(color.fullRange?128:0))
    return box('avc1',reference,zero(16),u16(track.w),u16(track.h),
      u32(0x00480000),u32(0x00480000),zero(4),u16(1),zero(32),
      u16(24),u16(65535),box('avcC',track.config),colr)
  }
  function trackBox(track,duration,offset){
    const {w,h,audio,list,keys,period}=track
    const count=list.length
    const tkhd=full('tkhd',7,zero(8),u32(audio?2:1),zero(4),u32(duration),
      zero(12),u16(audio?256:0),zero(2),unity,u32(w<<16),u32(h<<16))
    const mdhd=full('mdhd',0,zero(8),u32(rate),u32(count*period),u16(0x55c4),zero(2))
    const hdlr=full('hdlr',0,zero(4),chars(audio?'soun':'vide'),zero(12),chars(audio?'Audio\0':'Video\0'))
    const mediaHeader=audio?full('smhd',0,zero(4)):full('vmhd',1,zero(8))
    // All samples of a track form one chunk. Real-time (no B frames) AVC
    // keeps presentation order equal to decode order, so no ctts is needed.
    const stbl=box('stbl',full('stsd',0,u32(1),sampleEntry(track)),
      full('stts',0,u32(1),u32(count),u32(period)),
      audio?zero(0):full('stss',0,u32(keys.length),...keys.map(u32)),
      full('stsc',0,u32(1),u32(1),u32(count),u32(1)),
      full('stsz',0,u32(0),u32(count),...list.map(x=>u32(x.length))),
      full('stco',0,u32(1),u32(offset)))
    const mdia=box('mdia',mdhd,hdlr,box('minf',mediaHeader,dataInfo,stbl))
    const skip=audio?Math.min(Math.max(0,count*period-duration),track.priming):0
    const edit=audio?box('edts',full('elst',0,u32(1),u32(duration),u32(skip),u32(65536))):zero(0)
    return box('trak',tkhd,edit,mdia)
  }
  function mux(video,audio){
    if(!video.config?.length||video.keys[0]!==1)throw Error('Missing IDR or AVC configuration')
    if(audio&&!audio.config?.length)throw Error('Missing AudioSpecificConfig')
    const duration=video.list.length*video.period
    const header=full('mvhd',0,zero(8),u32(rate),u32(duration),u32(65536),u16(256),zero(10),
      unity,zero(24),u32(audio?3:2))
    const vSize=size(video.list)
    const movie=start=>box('moov',header,trackBox(video,duration,start),
      audio?trackBox(audio,duration,start+vSize):zero(0))
    const moov=movie(ftyp.length+movie(0).length+8)
    const sound=audio?.list||[]
    const data=join(u32(8+vSize+size(sound)),chars('mdat'))
    return new Blob([ftyp,moov,data,...video.list,...sound],{type:'video/mp4'})
  }
  class Track{
    constructor(w=0,h=0,fps=0){
      this.audio=!w
      this.w=w;this.h=h
      this.period=fps?rate/fps:1024
      this.keys=[]
      this.list=[]
      this.priming=0
    }
    append(chunk,meta){
      const cfg=meta?.decoderConfig
      if(cfg?.description){
        const desc=new Uint8Array(cfg.description)
        if(this.config&&(this.config.length!==desc.length||this.config.some((x,i)=>x!==desc[i])))throw Error('Mid-stream format change')
        this.config=desc
        this.color=cfg.colorSpace
      }
      if(!this.audio){
        const timestamp=Math.round(this.list.length*this.period*1e6/rate)
        if(Math.abs(chunk.timestamp-timestamp)>3)throw Error('Encoder reordered or dropped a frame')
        if(chunk.type==='key')this.keys.push(this.list.length+1)
      }else if(!this.list.length)this.priming=Math.max(0,Math.round(-chunk.timestamp*rate/1e6))
      const buf=zero(chunk.byteLength)
      chunk.copyTo(buf)
      this.list.push(buf)
    }
  }
  // AAC encoders can prepend priming samples without reporting a negative
  // first timestamp. Measure the offset against this clip's own PCM. The
  // edit list removes only a confident match within the actual padding.
  function matchDelay(ref,decoded,limit){
    const length=Math.min(5320,ref.length-1100,decoded.length-1100-limit)
    if(length<800)return 0
    let best=0,lag=0
    for(let d=0;d<=limit;d++){
      let xx=0,yy=0,xy=0
      for(let j=1100;j<1100+length;j+=7){
        const x=ref[j],y=decoded[j+d]
        xx+=x*x;yy+=y*y;xy+=x*y
      }
      const score=xy/Math.sqrt(xx*yy)
      if(score>best){best=score;lag=d}
    }
    return best>.82?lag:0
  }
  async function measurePriming(track,pcm){
    const limit=Math.min(4096,track.list.length*1024-pcm.length)
    if(limit<=0||!scope.AudioDecoder||!scope.EncodedAudioChunk)return
    const decoded=new Float32Array(13*1024)
    let offset=0,decoder,failed=false
    try{
      decoder=new AudioDecoder({
        output(frame){
          try{
            const n=frame.numberOfFrames
            if(n+offset>decoded.length)return
            frame.copyTo(decoded.subarray(offset,offset+n),{planeIndex:0,format:'f32-planar'})
            offset+=n
          }catch{failed=true}finally{frame.close()}
        },
        error(){failed=true}
      })
      decoder.configure({codec:'mp4a.40.2',description:track.config,sampleRate:rate,numberOfChannels:2})
      for(const [i,data] of track.list.slice(0,13).entries()){
        decoder.decode(new EncodedAudioChunk({data,timestamp:Math.round(i*1024e6/rate),type:'key'}))
      }
      await decoder.flush()
      if(!failed)track.priming=matchDelay(pcm,decoded.subarray(0,offset),limit)||track.priming
    }catch{}finally{
      if(decoder&&decoder.state!=='closed')decoder.close()
    }
  }
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  // Drive the renderer at fixed sample times, even if the machine stalls.
  // Back pressure bounds the number of GPU-backed frames in flight.
  class Film{
    static available(sound){
      return !!(scope.VideoEncoder&&scope.VideoFrame&&(!sound||scope.AudioEncoder&&scope.AudioData))
    }
    check(){
      if(this.aborted)throw Error('Canceled')
      if(this.error)throw this.error
    }
    encoder(Type,track,config){
      const enc=new Type({
        output:(chunk,meta)=>{try{track.append(chunk,meta)}catch(e){this.error=e}},
        error:e=>{this.error=e}
      })
      this.active=enc
      enc.configure(config)
      return enc
    }
    release(){
      if(this.active&&this.active.state!=='closed')this.active.close()
      this.active=null
    }
    abort(){this.aborted=true;this.release()}
    async make(canvas,fps,count,render,mix){
      const {width,height}=canvas
      const video=new Track(width,height,fps),audio=mix?new Track():null
      const ac={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate,aac:{format:'aac'}}
      if(mix&&!(await AudioEncoder.isConfigSupported(ac)).supported)throw Error('No AAC')
      let config
      for(const s of ['6400','4D00','4200']){
        const codec='avc1.'+s+(fps>30?'2A':'28')
        const vc={codec,width,height,framerate:fps,bitrate:fps>30?14300000:11100000,
          latencyMode:'realtime',avc:{format:'avc'}}
        if((await VideoEncoder.isConfigSupported(vc)).supported){config=vc;break}
      }
      if(!config)throw Error('No AVC')
      this.check()
      try{
        const enc=this.encoder(VideoEncoder,video,config)
        const timestamp=index=>Math.round(index*1e6/fps)
        let last=performance.now()
        for(let i=0;i<count;i++){
          while(enc.encodeQueueSize>2){this.check();await delay(3)}
          this.check()
          render(i/fps,i,count)
          const frame=new VideoFrame(canvas,{timestamp:timestamp(i),duration:timestamp(i+1)-timestamp(i)})
          try{enc.encode(frame,{keyFrame:i%(fps*2)===0})}finally{frame.close()}
          if(i%6===5||performance.now()-last>19){
            await delay(0)
            last=performance.now()
          }
        }
        await enc.flush()
        this.check()
        this.release()
        if(video.list.length!==count)throw Error('Incomplete video')
        if(mix){
          const samples=count*video.period
          const buffer=await mix(samples)
          this.check()
          const stereo=[buffer.getChannelData(0),buffer.getChannelData(1)]
          const sound=this.encoder(AudioEncoder,audio,ac)
          for(let i=0;i<samples;i+=8192){
            while(sound.encodeQueueSize>6){this.check();await delay(1)}
            this.check()
            const n=Math.min(8192,samples-i)
            const data=new Float32Array(n*2)
            for(let ch=0;ch<2;ch++)data.set(stereo[ch].subarray(i,i+n),ch*n)
            const slice=new AudioData({format:'f32-planar',data,numberOfFrames:n,
              numberOfChannels:2,sampleRate:rate,timestamp:Math.round(i*1e6/rate)})
            try{sound.encode(slice)}finally{slice.close()}
          }
          await sound.flush()
          this.check()
          if(audio.list.length*1024<samples)throw Error('Incomplete soundtrack')
          this.release()
          await measurePriming(audio,stereo[0])
          this.check()
        }
        return mux(video,audio)
      }finally{this.release()}
    }
  }
  if(typeof module==='object'&&module.exports)module.exports={Track,mux,matchDelay}
  else scope.AshFilm=Film
})(globalThis)
