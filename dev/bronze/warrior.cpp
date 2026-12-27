#include "vault.h"
#define API(x) extern "C" __attribute__((export_name(x)))
API("shadow") U* cast(){return footprint;}
API("params") float* controls(){return params;}
API("anchors") float* anchors(){return outputs;}
static void model(){
  // This table is shared by the whole atlas. A one-headed familiar has no
  // entries for the two missing heads. Never inherit the last actor's pose.
  for(int i=0;i<48;i++)outputs[i]=0;
  // Reserve headroom for the king’s raised sword in every orientation.
  localScale=params[20]==4?.912f:1.f;
  if(params[20]==9){altar(Enemy{});return;}
  if(params[20]==7){scarab(Enemy{});return;}
  if(params[20]==6){oracle(Enemy{});return;}
  if(params[20]==4){eclipse(Enemy{});return;}
  if(params[20]==5||params[20]==8){cerberus(Enemy{});return;}
  if(params[20]==3){horned(Enemy{});return;}
  if(params[20]==2){shroud(Enemy{});return;}
  if(params[20]==1){sentinel(Enemy{});return;}
  Pose s=pose();
  cloak(s);
  greaves(s,0);greaves(s,1);body(s);
  gauntlet(s,0);gauntlet(s,1);
  helm(s);
  if(s.kind==0)blade(s);
  else if(s.kind==1)bow(s);
  else labrys(s);
}
static void measurements(){
  outputs[48]=minx;outputs[49]=miny;outputs[50]=maxx;outputs[51]=maxy;
  outputs[52]=triangles;outputs[53]=W;outputs[54]=H;
}
API("render") U* render(float factor){
  emit=false;
  start(hi(1.f,lo(3.f,factor)));
  model();
  measurements();
  return finish();
}

API("ramp") U* paletteBytes(){
  if(!prepared)prepare();
  return (U*)palette;
}
API("metals") int paletteCount(){return (int)Mats;}
API("stream") Vertex* vertices(){return buffer;}
API("begin") void begin(){
  emit=true;
  scale=2.f;W=608;H=564;count=0;
}
API("queue") int submit(int col,int row){
  ox=col*304.f;oy=row*282.f;
  minx=W;maxx=0;miny=H;maxy=0;triangles=0;
  int before=count;
  model();
  measurements();
  if(count-before!=triangles*3){count=before;return -1;}
  return count;
}

// 4 subpixel samples per output pixel. Average only covered samples, so
// coverage at a thin gold rim never bleeds black into the armour.
API("resolve") U* resolve(){
  const int w=W>>1,h=H>>1;
  for(int y=0;y<h;y++){
    U* p=result+y*2*W;
    U* dst=result+y*w;
    for(int x=0;x<w;x++,p+=2){
      U a=p[0],b=p[1],c=p[W],d=p[W+1];
      if(!(a|b|c|d)){dst[x]=0;continue;}
      const U r=(a&255)+(b&255)+(c&255)+(d&255);
      const U g=((a>>8)&255)+((b>>8)&255)+((c>>8)&255)+((d>>8)&255);
      const U blue=((a>>16)&255)+((b>>16)&255)+((c>>16)&255)+((d>>16)&255);
      int n=(a?1:0)+(b?1:0)+(c?1:0)+(d?1:0);
      dst[x]=n==4?pack(r>>2,g>>2,blue>>2)|0xff000000:
        pack(r/n,g/n,blue/n)|(U(n*64)<<24);
    }
  }
  return result;
}
