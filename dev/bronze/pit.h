#pragma once
#include "weapons.h"
// Common locomotion and materials for the temple cast. Angles use the floor
// metric. The two soles travel one half-cycle apart and rest during contact.
struct Enemy{
  float time=params[0],angle=params[1],gait=params[2],run=params[3];
  V f=vec(angle),r=turn(f),move=vec(params[4]);
  int skill=int(params[5]);
  float wind=params[6],end=params[7],dash=params[8],stagger=params[9],phase=params[10],elite=params[11],seed=params[12],jump=params[13];
  // The king and the warden swing heavy steel through an overhead
  // arc. Accelerate into the floor and let the contact absorb the final
  // velocity. The short swipe used by other attacks remains unchanged.
  float descent()const{
    const float span=params[20]==4?.375f:.317f;
    const float u=sat(1.f+(wind-1.f)/span);
    return u*u*(2.16f-1.16f*u);
  }
  float strike=skill==2?descent():ramp(wind,.82f,1.f);
  float settle=1-ramp(end,.12f,.97f);
  float power=ramp(wind,.0f,.52f)*settle;
  float load=power*(1-strike),press=strike*settle;
  float draw=load+press,aim=angle;
  float breathe=sinf(time*3.4f+seed*.71f);
  int species=int(params[20]);
  V world(float x,float y,float z)const{return move*x+turn(move)*y+up*z;}
};
static V runFoot(const Enemy& e,int i,float stride,float y,float step,float heel){
  float t=wrap(e.gait+.5f*i);
  float a=sat((t-.44f)/.56f),v=sinf(pi*a);
  float x=t<.44f?.22f-t:mix(-.22f,.22f,sstep(a))-.05f*sinf(tau*a);
  // The stride can travel sideways, but the soles keep their anatomical
  // left and right when an opponent backs away from a shield.
  return e.move*(stride*x)+e.r*y+up*(heel+step*v*(1+.48f*cosf(pi*a)));
}
static V twoJoint(V root,V end,V hint,float u,float v){
  float d=(end-root).len();
  return d>u+v?mix(root,end,u/(u+v)):chain(root,end,hint,u,v);
}
// A curved horn / tongue of fire / braid. The axis is parallel transported
// to avoid the flip seen on near-vertical sections of a Frenet frame.
static void taper(V root,V center,V tip,float base,float peak,Mat mat,V axis,int n=7,float tone=0){
  V u=axis,prevAxis{},prevNorm{},prevR{};
  for(int j=0;j<=n;j++){
    float t=j/(float)n;
    V a=bez(root,center,tip,t),v=mix(center-root,tip-center,t).unit();
    u=u.plane(v);
    if(u.len2()<.00001f)u=(abs(v.z)<.8f?up:X).plane(v);
    u=u.unit();
    float z=base*(1-t)+peak*sinf(t*pi);
    V r=v.cross(u);
    if(j)for(int i=0;i<6;i++){
      V dir=u*wheel(6)[i].x+r*wheel(6)[i].y;
      V dir2=u*wheel(6)[i+1].x+r*wheel(6)[i+1].y;
      V p=prevAxis+prevNorm*wheel(6)[i].x+prevR*wheel(6)[i].y;
      V q=prevAxis+prevNorm*wheel(6)[i+1].x+prevR*wheel(6)[i+1].y;
      quad(p,q,a+dir2*z,a+dir*z,mat,shade((dir+dir2).unit(),mat)+tone+1.34f*t);
    }
    prevAxis=a;prevNorm=u*z;prevR=r*z;
  }
}
static void clothStrip(V top,V mid,V end,V across,float w0,float w1,Mat m,float hiLight,Mat edge=Void){
  V p=top-across*w0,q=top+across*w0;
  for(int i=1;i<=4;i++){
    float t=i*.25f;
    V k=bez(top,mid,end,t);
    V a=k-across*mix(w0,w1,t),b=k+across*mix(w0,w1,t);
    tri(p,a,q,m,hiLight-.58f-t*.72f);
    tri(q,a,b,m,hiLight-.62f*t);
    if(edge!=Void)stroke(q+eye*.48f,b+eye*.48f,1.46f,edge,5.8f,.48f);
    p=a;q=b;
  }
}
// Light skirts hang from a moving belt. Their cut ends lag the hips.
static void streamers(V hip,V f,const Enemy& e,Mat base,Mat underside,float half,float length){
  V r=turn(f);
  for(int i=0;i<14;i++){
    float rad=tau*i/14.f;
    V d=f*cosf(rad)+r*sinf(rad),u=turn(d);
    float k=.7f+.23f*cosf(i*5.8f)+.13f*sinf(i*3.43f);
    V root=hip+d*half+up*(2.f-sinf(i*4.2f));
    V middle=root+d*(half*.43f)+up*(-length*.42f)-f*(6*e.run);
    float wave=sinf(e.time*4.72f+i*1.8f+e.seed);
    V hem=middle+d*(half*.44f)+up*length*(-k*.52f+.085f*wave+.34f*e.run)-f*(4.f+wave*4+13*e.run)+u*(wave*3.f);
    clothStrip(root,middle,hem,u,.306f*half,.5f,i%3?base:underside,2.2f+1.2f*cosf(i*8.6f),i%5==0?Bronze:Void);
    if(i%2)tri(root+u*half*.215f,middle-u*(half*.16f),hem+f*2,underside,2.f);
  }
}
// Straps, pins and bronze frames read best as a few broad surfaces.
static void plate(V at,V end,V dir,float width,float mass,Mat metal,Mat rim=Bronze,int n=10){
  const Slice cut[]={{-.09f,width*.21f,width*.32f},{.11f,width*.74f,width*.78f},{.43f,width*.91f,width*.97f},{.83f,width,mass},{1.f,width*.92f,mass*.93f}};
  loft(at,end,dir,metal,cut,n);
  V u=(end-at).unit();
  band(end-u*2.75f,end+u*.1f,width+1,width+.34f,rim,dir,mass/width,.5f,n);
  band(end-u*4.44f,end-u*3.f,width,width+.6f,Black,dir,mass/width,0,n);
  band(end-u*7.19f,end-u*5.6f,width-.48f,width,rim,dir,mass/width,.16f,n);
}
static void torch(V start,V wind,V side,float len,float width,float t,Mat outer,Mat inner,float tone=1){
  V axis=side.plane(wind).unit();
  if(axis.len2()<.42f)axis=up.plane(wind).unit();
  V across=axis.cross(wind);
  V prev=start,n=axis*width;
  for(int j=1;j<=9;j++){
    float k=j/9.f;
    float q=sinf(t-k*5.8f),b=sinf(t*.78f-k*7.5f+.8f);
    V point=start+wind*(k*len)+axis*(width*(q*.81f+b*.63f)*k)+across*(k*width*b*.97f)+up*k*k*(len*.19f);
    V wing=axis*(width*(1-k)*(1.06f+.24f*b));
    quad(prev-n,prev+n,point+wing,point-wing,outer,1.6f+tone+1.1f*q);
    V offset=eye*.5f;
    quad(prev-n*.52f+offset,prev+n*.52f+offset,point+wing*.38f+offset,point-wing*.57f+offset,inner,6.f-k*4.1f+tone);
    prev=point;n=wing;
  }
}
