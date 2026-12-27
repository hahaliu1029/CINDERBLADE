/* Draw the cast in one depth-tested pass. The same rig, lighting ramps and
   triangle stream drive the compact software renderer on non-WebGL systems. */
;(function(scope){
  'use strict'
  const plane=String.raw`#version 300 es
  precision highp float;
  layout(location=0) in vec4 joint;
  uniform vec2 grid;
  out float metal;
  void main(){
    metal=joint.w;
    vec2 p=joint.xy/(grid*vec2(304.,282.));
    gl_Position=vec4(p*2.-1.,-joint.z/384.,1.);
  }
`
  const material=`#version 300 es
  precision highp float;
  uniform highp sampler2D colors;
  in float metal;
  out vec4 ink;
  void main(){
    int m=int(metal/512.);
    int k=clamp(int(metal)-512*m-128,0,255);
    ink=texelFetch(colors,ivec2(k,m),0);
  }
`
  const light=`#version 300 es
  precision highp float;
  layout(location=0) in vec4 joint;
  uniform vec2 grid;
  void main(){
    vec2 tile=floor(joint.xy/vec2(304.,282.));
    vec2 p=joint.xy-tile*vec2(304.,282.)-vec2(152.,211.);
    float y=.548*p.y+.83647*joint.z,h=.548*joint.z-.83647*p.y;
    vec2 q=vec2(p.x+.40*h,.55*y-.17*h)*.5;
    // Keep even an extended sword's projected shadow away from the
    // neighbouring slot. Two transparent texels prevent bilinear bleeding.
    q=(tile+clamp(q+vec2(76.,59.),vec2(2.),vec2(150.,104.))/vec2(152.,106.))/grid;
    gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0.,1.);
  }
`
  const shadow=`#version 300 es
  precision highp float;
  out vec4 dark;
  void main(){dark=vec4(.049,.024,.045,1.);}
`
  const sheet=`#version 300 es
  void main(){
    float x=gl_VertexID==1?3.:-1.;
    float y=gl_VertexID==2?3.:-1.;
    gl_Position=vec4(x,y,0.,1.);
  }
`
  const ink=`#version 300 es
  precision highp float;
  precision highp int;
  uniform highp sampler2D zTex;
  uniform highp sampler2D pigment;
  uniform int upper;
  uniform int d;
  out vec4 painted;
  float heightAt(ivec2 p){return (0.5-texelFetch(zTex,clamp(p,ivec2(0),textureSize(zTex,0)-1),0).r)*768.;}
  float layer(float x){return clamp(x,0.,1.);}
  vec4 sampleInk(ivec2 p){
    ivec2 side=ivec2(d,0),up=ivec2(0,d);
    float z=heightAt(p);
    float rear=max(max(heightAt(p-side),heightAt(p+side)),max(heightAt(p-up),heightAt(p+up)));
    if(z< -380.)return rear< -380.?vec4(0):vec4(.035,.0196,.039,1.);
    vec4 raw=texelFetch(pigment,p,0);
    vec3 col=raw.rgb;
    int m=int(raw.a*255.+.5);
    if(m==8||m==9||m==22||m==25||m==28||m==35||m==37)return vec4(col,1.);
    float stepZ=rear-z;
    if(stepZ>3.8)col*=m==1||m==12?.328125:.172;
    else if(stepZ>1.8)col*=.57;
    else if((m==1||m==2||m==5)&&heightAt(p-ivec2(0,1))>z-1.1
        &&texelFetch(pigment,p-ivec2(0,1),0).a!=raw.a)col*=.65;
    if(m!=3&&m!=7){
      float occ=layer((heightAt(p-ivec2(d,d*2))-z-2.2)*.29)
        +layer((heightAt(p-ivec2(d*3,d*4))-z-4.2)*.22)
        +layer((heightAt(p-ivec2(d*5,d*7))-z-7.6)*.17);
      col*=1.-occ*.202;
    }
    return vec4(col,1.);
  }
  void main(){
    ivec2 p=ivec2(int(gl_FragCoord.x),upper-1-int(gl_FragCoord.y))*2;
    painted=.25*(sampleInk(p)+sampleInk(p+ivec2(1,0))+sampleInk(p+ivec2(0,1))+sampleInk(p+ivec2(1,1)));
  }
`
  function compile(g,vs,fs){
    const program=g.createProgram()
    for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
      const shader=g.createShader(type)
      g.shaderSource(shader,src)
      g.compileShader(shader)
      if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error('Bronze shader: '+g.getShaderInfoLog(shader))
      g.attachShader(program,shader)
      g.deleteShader(shader)
    }
    g.linkProgram(program)
    if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
    const loc=id=>g.getUniformLocation(program,id)
    g.useProgram(program)
    return {program,loc,grid:loc('grid')}
  }
  function texture(g,unit,format,w,h,kind,type,data=null){
    const t=g.createTexture()
    g.activeTexture(g.TEXTURE0+unit)
    g.bindTexture(g.TEXTURE_2D,t)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    g.texImage2D(g.TEXTURE_2D,0,format,w,h,0,kind,type,data)
    return t
  }
  scope.BronzeAtlas=class BronzeAtlas{
    constructor(core){
      this.core=core
      const board=this.board=document.createElement('canvas')
      const gl=board.getContext('webgl2',{alpha:true,premultipliedAlpha:true,stencil:false,
        antialias:false,depth:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:true})
      if(!gl)throw Error('No accelerated WebGL 2 context')
      this.gl=gl
      this.lost=false
      board.addEventListener('webglcontextlost',()=>{this.lost=true})
      const g=gl
      this.body=compile(g,plane,material)
      g.uniform1i(this.body.loc('colors'),0)
      this.cast=compile(g,light,shadow)
      this.ink=compile(g,sheet,ink)
      g.uniform1i(this.ink.loc('zTex'),2)
      g.uniform1i(this.ink.loc('pigment'),1)
      this.frames=new Map()
      this.vertices=new Float32Array(core.memory.buffer,core.stream(),490000*4)
      const n=core.metals(),bytes=new Uint8Array(core.memory.buffer,core.ramp(),256*4*n)
      this.colors=texture(g,0,g.RGBA8,256,n,g.RGBA,g.UNSIGNED_BYTE,bytes)
      this.fbo=g.createFramebuffer()
      this.geometry=g.createVertexArray()
      this.stream=g.createBuffer()
      g.bindVertexArray(this.geometry)
      g.bindBuffer(g.ARRAY_BUFFER,this.stream)
      this.limit=0
      g.vertexAttribPointer(0,4,g.FLOAT,false,16,0)
      g.enableVertexAttribArray(0)
      g.bindVertexArray(null)
      g.disable(g.BLEND)
      g.disable(g.DITHER)
      g.clearColor(0,0,0,0)
      this.max=g.getParameter(g.MAX_TEXTURE_SIZE)
    }
    layout(n,ss){
      const g=this.gl
      const cols=n<4?n:n<7?3:n<=16?4:5
      const rows=Math.ceil(n/cols)
      // Pixel parity is important when resolving four subsamples.
      const w=Math.round(152*ss),h=Math.round(141*ss)
      if(2*w*cols>this.max||2*h*rows>this.max)throw Error('Atlas capacity exceeded')
      this.w=w;this.h=h;this.cols=cols;this.rows=rows;this.q=ss
      this.board.width=w*cols
      this.board.height=(h+106)*rows
      const width=2*w*cols,height=2*h*rows
      if(this.paint)g.deleteTexture(this.paint)
      if(this.zmap)g.deleteTexture(this.zmap)
      this.paint=texture(g,1,g.RGBA8,width,height,g.RGBA,g.UNSIGNED_BYTE)
      this.zmap=texture(g,2,g.DEPTH_COMPONENT24,width,height,g.DEPTH_COMPONENT,g.UNSIGNED_INT)
      g.bindFramebuffer(g.FRAMEBUFFER,this.fbo)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,this.paint,0)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,this.zmap,0)
      if(g.checkFramebufferStatus(g.FRAMEBUFFER)!==g.FRAMEBUFFER_COMPLETE)throw Error('Depth target incomplete')
      g.useProgram(this.ink.program)
      g.uniform1i(this.ink.loc('upper'),this.board.height)
      g.uniform1i(this.ink.loc('d'),Math.round(ss*1.2))
    }
    begin(n,q){
      if(!this.cols||n>this.cols*this.rows||this.q!==q||n*2+4<this.cols*this.rows)this.layout(n,q)
      this.core.begin()
      this.cursor=this.count=0
      this.frames.clear()
    }
    submit(key){
      const col=this.cursor%this.cols,row=Math.floor(this.cursor/this.cols)
      const vertices=this.core.queue(col,row)
      if(vertices===-1||!vertices)return false
      this.frames.set(key,{x:col*this.w,y:row*this.h,col,row})
      this.cursor++
      this.count=vertices
      return true
    }
    finish(){
      const g=this.gl,cols=this.cols,rows=this.rows
      const w=this.w*cols,h=this.h*rows
      g.bindVertexArray(this.geometry)
      g.bindBuffer(g.ARRAY_BUFFER,this.stream)
      const count=this.count
      if(this.limit<count){
        this.limit=Math.ceil(count/65536)*65536
        g.bufferData(g.ARRAY_BUFFER,this.limit*16,g.STREAM_DRAW)
      }
      g.bufferSubData(g.ARRAY_BUFFER,0,this.vertices,0,count*4)
      g.bindFramebuffer(g.FRAMEBUFFER,this.fbo)
      g.viewport(0,0,2*w,2*h)
      g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
      g.enable(g.DEPTH_TEST)
      g.useProgram(this.body.program)
      g.uniform2f(this.body.grid,cols,rows)
      g.drawArrays(g.TRIANGLES,0,count)
      g.disable(g.DEPTH_TEST)
      g.bindFramebuffer(g.FRAMEBUFFER,null)
      g.clear(g.COLOR_BUFFER_BIT)
      g.viewport(0,0,152*cols,106*rows)
      g.useProgram(this.cast.program)
      g.uniform2f(this.cast.grid,cols,rows)
      g.drawArrays(g.TRIANGLES,0,count)
      g.bindVertexArray(null)
      g.useProgram(this.ink.program)
      g.viewport(0,106*rows,w,h)
      g.drawArrays(g.TRIANGLES,0,3)
    }
    draw(c,key,x=-152,y=-211,w=304,h=282){
      const s=this.frames.get(key)
      if(s)c.drawImage(this.board,s.x,s.y,this.w,this.h,x,y,w,h)
    }
    shadow(c,key){
      const s=this.frames.get(key)
      if(s)c.drawImage(this.board,s.col*152,this.h*this.rows+s.row*106,152,106,-152,-118,304,212)
    }
  }
})(window)
