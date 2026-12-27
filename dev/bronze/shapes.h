#pragma once
#include "ink.h"
// Each section is specified relative to the bone, not an axis-aligned sprite.
// t longitudinal, x/y radii, lateral center offsets and shadow bias.
struct Slice{float t,x,y,u=0,v=0,k=0;};
struct Frame{
  V n,u,v;
  Frame(V a,V b,V guide):n((b-a).unit()){
    u=guide.plane(n);
    if(u.len2()<.001f)u=(abs(n.z)<.75f?up:X).plane(n);
    u=u.unit();v=n.cross(u);
  }
};
static V ringTable[25][25];
inline const V* wheel(int n){
  V* out=ringTable[n];
  if(out[0].x==0){
    for(int i=0;i<n;i++){float t=i*tau/n;out[i]={cosf(t),sinf(t),0};}
    out[n]=out[0];
  }
  return out;
}
template<int Count>
void loft(V a,V b,V axis,Mat m,const Slice (&r)[Count],int n=10,float polish=.34f){
  const Frame frame(a,b,axis);
  const V h=b-a,e=frame.u,f=frame.v;
  const float len=hi(h.len(),.01f);
  Point prev[25],here[25];
  const V* circle=wheel(n);
  for(int j=0;j<Count;j++){
    const auto& q=r[j];
    const V c=a+h*q.t+e*q.u+f*q.v;
    const auto& bot=r[hi(0,j-1)];const auto& top=r[lo(j+1,Count-1)];
    const float dv=1.f/(hi(.001f,(top.t-bot.t)*len));
    float tx=(bot.x-top.x)*dv,ty=(bot.y-top.y)*dv;
    for(int i=0;i<n;i++){
      float x=circle[i].x,y=circle[i].y;
      V p=c+e*(x*q.x)+f*(y*q.y);
      V normal=(e*(x*hi(q.y,.32f))+f*(y*hi(q.x,.32f))).unit();
      V t=(normal+frame.n*(tx*x*x+ty*y*y)).unit();
      float k=shade(t,m)+q.k;
      here[i]=project(p,k);
    }
    here[n]=here[0];
    if(j){
      for(int i=0;i<n;i++){
        Point v0=prev[i],v1=prev[i+1],v2=here[i+1],v3=here[i];
        // Chiselled planes with short softer ramps. Cull backs of closed meshes.
        if((v1.x-v0.x)*(v3.y-v0.y)-(v3.x-v0.x)*(v1.y-v0.y)<-.04f)continue;
        float avg=(v0.k+v1.k+v2.k+v3.k)*.25f;
        v0.k=mix(v0.k,avg,polish);v1.k=mix(v1.k,avg,polish);
        v2.k=mix(v2.k,avg,polish);v3.k=mix(v3.k,avg,polish);
        paint(v0,v1,v2,m);paint(v0,v2,v3,m);
      }
    }
    for(int i=0;i<=n;i++)prev[i]=here[i];
  }
}
inline void almond(V a,V b,float w,float d,V axis,Mat m,float shadow=0,int n=8){
  const Slice r[]={{0,0,0,0,0,shadow-1},{.18f,w*.74f,d*.76f,0,0,shadow},{.4f,w,d,0,0,shadow},
    {.67f,w*.95f,d*.88f,0,0,shadow},{.87f,w*.63f,d*.63f,0,0,shadow},{1,0,0,0,0,shadow}};
  loft(a,b,axis,m,r,n,.35f);
}
inline void gem(V c,float w,float d,float ht,V axis,Mat m,int n=9){
  almond(c-up*ht,c+up*ht,w,d,axis,m,0,n);
}
inline void sphere(V p,float r,Mat m){gem(p,r,r,r,X,m,7);}
inline void band(V a,V b,float w0,float w1,Mat m,V axis=up,float aspect=1,float key=0,int n=9){
  const Slice s[]={{0,w0,w0*aspect,0,0,key},{1,w1,w1*aspect,0,0,key}};
  loft(a,b,axis,m,s,n,.54f);
}
inline void stroke(V a,V b,float w,Mat m,float tone=4.f,float end=.14f){
  V n=eye.cross(b-a).unit()*w*.5f;
  quad(a+n,a-n,b-n*end,b+n*end,m,tone);
}
inline V bez(V a,V b,V c,float x){return mix(mix(a,b,x),mix(b,c,x),x);}
inline V chain(V rootPos,V end,V pole,float l1,float l2){
  V d=end-rootPos;
  float r=hi(.001f,d.len());
  d=d*(1.f/r);
  float x=lo(l1-.005f,hi(.01f,(l1*l1+r*r-l2*l2)*.5f/r));
  float y=root(hi(.01f,l1*l1-x*x));
  return rootPos+d*x+pole.plane(d).unit()*y;
}
// Smooth contact and lift: ankle follows a planted horizontal segment then
// sweeps forward along a raised arc. The rear leg cycles half a step later.
inline float wrap(float t){return t-__builtin_floorf(t);}
inline float delta(float a,float b){const float q=(b-a)/tau;return (wrap(q+.5f)-.5f)*tau;}
struct Pose{
  V center,hips,chest,neck,head,right,front,look,across,down,hipAxis;
  V leg[2],foot[2],tip[2],knee[2],arm[2],hand[2],elbow[2],weapon,flat;
  float time,aim,spin,pace,speed,turning,duck,swing,dash,flame,toss,load,air,step,action,heavy;
  int kind=0;
};
static float params[64],outputs[64];
static void anchor(int n,V v){
  V p=projected(v);outputs[n*3]=p.x-ax;outputs[n*3+1]=p.y-ay;outputs[n*3+2]=p.z;
}
