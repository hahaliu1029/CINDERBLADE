#pragma once
#include "armor.h"
static void cloak(const Pose& s){
  V f=s.front,r=s.right,q=s.neck-s.down*2;
  float pivot=s.aim-params[1];
  float drag=s.spin;
  V wind=vec(params[15]+pivot+drag);
  float pace=s.speed, dash=s.dash,cut=s.swing;
  float stream=sat(.24f+pace*.53f+dash*.69f+cut*.21f);
  V start=q-f*6.4f;
  // The hem lags the shoulders. The fixed seam is pinned to the neck;
  // folds and forked tips have separate wave speeds and amplitudes.
  V prev[21];
  for(int j=0;j<=12;j++){
    float t=j/12.f;
    V line[21];
    for(int i=0;i<=20;i++){
      float v=(i-10)*.1f;
      float phase=2.7f*s.time+v*4.2f-t*6.4f;
      float breeze=(1-s.air*.5f)*sinf(phase)+.45f*sinf(phase*1.3f+.4f);
      float stripe=cosf(i*1.38f-t*.86f);
      float edge=sinf(i*2.17f)+.34f*sinf(i*5.81f);
      float piece=lo(1.f,hi(.49f,.83f+.075f*edge+.106f*cosf(i*.8f)));
      float l=t+t*t*t*(piece-1);
      float w=9.f+l*23.f;
      V center=start+wind*(l*(59+34*stream))+up*(l*l*(-57+52*stream)+l*(7+7*breeze)+l*stripe*4);
      V axis=mix(r,-turn(wind),t);
      V p=center+axis*(v*w+t*t*breeze*7)-f*(stripe*(1.65f+t*3.f))+up*(6.2f*stripe-6.f*v*v-4.4f);
      if(j==0)p=start+r*(v*14.f)+up*(stripe*1.6f-6.f);
      line[i]=p;
      if(i>0&&j>0){
        int n=i-1;
        float hue=3.14f+2.32f*cosf(i*1.38f-t*.86f)+.37f*sinf(phase*1.71f)-1.6f*(1-t);
        tri(prev[n],prev[i],p,Red,hue);
        tri(prev[n],line[n],p,Red,hue-.68f);
        if(i%4==0)stroke(prev[i]+eye*.36f,p+eye*.33f,1.3f,Hair,hue+1.6f,.6f);
        if((i==20||i==1)&&j<7)stroke(prev[n],line[n],2.1f,Hair,5.8f,.63f);
      }
    }
    for(int i=0;i<=20;i++)prev[i]=line[i];
  }
  // Ragged individual streamers behind the broad fold.
  for(int j=0;j<3;j++){
    V a=start+r*(j*11.f-11.f),prevA=a,prevB=a;
    for(int i=1;i<=9;i++){
      float v=i/9.f,w=(1-v)*4.8f;
      V b=a+wind*((57+46*stream-j*7)*v)+up*((-39+34*stream+14-j*6)*v+v*sinf(s.time*3-v*8+j*4)*6)
        +turn(wind)*(v*(17-21*j)+sinf(4*v+s.time+j)*4);
      V l=b+up*w,o=b-up*w+turn(wind)*w;
      quad(prevA,prevB,o,l,j==1?Red:Hair,4.f+sinf(7*v+j));
      prevA=l;prevB=o;
    }
  }
  // Scarf.
  for(int i=0;i<4;i++){
    V top=q+up*(5-i*3.15f),base=q-up*(4.5f+i*4.7f)+f*(1.8f*i);
    const float size=12.46f+1.12f*i;
    Slice m[]={{0,size-3,size-3},{.33f,size+1,size},{.6f,size+1.2f,size},{1,size-4,size-4}};
    loft(base,top,r,i==2?Wine:Red,m,12);
    V v=(base+top)*.5f;
    for(int sign=-1;sign<=1;sign+=2){
      V p=v+r*(sign*(size-.87f))+f*(size*.48f)-up*2;
      V head=v+f*(size+1.84f)-up*(i+.6f);
      V edge=v+f*(size*.8f)+r*(sign*size*.8f)+up*(1.62f*i);
      tri(head,p,edge,i%2==0?Wine:Red, i==3?3.1f:1.9f);
      stroke(head,edge,2.72f,Red,5.34f,.21f);
    }
  }
  for(int sign=-1;sign<=1;sign+=2){
    V pin=q-up*5+f*4+r*(sign*16.f);
    sphere(pin,3.8f,Gold);sphere(pin+f*2.6f,1.8f,DarkGold);
  }
}
static void helm(const Pose& s){
  V h=s.head,f=s.look,r=turn(f);
  V u=incline(f,pi*.5f-.038f-.085f*s.speed-.061f*s.dash);
  f=r.cross(u);
  auto pt=[&](float front,float side,float height){return h+f*front+r*side+u*height;};
  // Helmet dome, under-mask, cheek plates and hooded eye slits.
  const Slice shell[]={{-.1f,9.5f,9.f},{.2f,12.3f,11.9f},{.49f,13,12.75f},{.68f,12.65f,11.6f},
    {.83f,10.2f,9.1f},{.94f,6.9f,6.4f},{1,1,1}};
  loft(h-u*8,h+u*15,f,DarkGold,shell,15,.39f);
  const Slice skull[]={{0,13,12.4f},{.19f,13.29f,12.31f},{.54f,11.83f,10.81f},{.85f,7.8f,7.2f},{1,1.f,1.f}};
  loft(pt(0,0,2),pt(-1,0,15.32f),f,Gold,skull,16);
  gem(pt(4,0,-3.5f),10.5f,9.8f,11.6f,f,Black);
  for(int sign=-1;sign<=1;sign+=2){
    auto p=[&](float x,float y,float z){return pt(x,sign*y,z);};
    V ridge=p(15.5f,1,1.8f), temple=p(8.5f,10.85f,4.f),ear=p(-2.f,12.95f,2.f);
    quad(ridge,temple,p(7.6f,9.7f,8),p(14,0,5),Gold,sign>0?4.9f:3.85f);
    tri(p(14,0,5),p(7.6f,9.7f,8),p(3,0,14),Gold,4.9f);
    quad(temple,ear,p(-2,11.94f,7),p(7.6f,9.7f,8),Gold,4.8f);
    stroke(ridge,temple,1.15f,SoftGold,6,.55f);
    stroke(temple,ear,1.3f,SoftGold,5.86f,.45f);
    stroke(p(14.4f,0,5.3f),p(7.8f,10.5f,7.86f),1.31f,DarkGold,1.3f,.74f);
    for(int i=0;i<4;i++)sphere(mix(temple,ridge,(i+.6f)*.25f)+u*1.9f,.7f,DarkGold);
    V a=p(14.1f,3,-5.65f),b=p(5.8f,11.96f,-1.47f),c=p(-2,12.71f,-6.3f);
    V tip=p(15.f,5.37f,-20.8f),chin=p(15.3f,4.7f,-14.5f);
    V flat=p(6.44f,10.96f,-11.f);
    quad(ridge,temple,b,a,Black,1);
    quad(ear,temple,b,c,DarkGold,3.8f);
    tri(p(15,1.9f,-.18f),p(9.5f,10.46f,2.19f),p(14.31f,5.36f,-3.2f),Sun,7.1f);
    stroke(p(14,3,-1.8f),p(8.5f,11.39f,2.13f),1.86f,Sun,6.8f);
    tri(p(7.99f,11.67f,4.15f),p(1.25f,13.9f,.3f),p(9.61f,10.26f,6.97f),DarkGold,2.4f);
    tri(a,b,chin,Gold,5.35f);
    tri(b,chin,flat,Gold,2.1f);
    tri(b,c,flat,DarkGold,3.39f);
    tri(tip,chin,flat,Gold,4.73f);
    stroke(a,b,1.57f,SoftGold,5,.4f);
    stroke(chin,b,1.7f,SoftGold,5.7f,.3f);
    stroke(a,tip,1.2f,Gold,5.7f,.74f);
    V ridge2=p(12.39f,9.15f,-7);
    tri(b,tip,ridge2,DarkGold,2.4f);
    tri(a,tip,ridge2,Gold,4.86f);
    stroke(b,tip,1.55f,SoftGold,6.f,.31f);
    stroke(ear,b,1.2f,Gold,5.6f,.37f);
    tri(pt(17,0,-11.6f),ridge,a,Gold,sign>0?5.3f:3.7f);
    tri(pt(17,0,-11.6f),pt(16,0,5.3f),ridge,Gold,6.83f);
    tri(pt(16,0,5.3f),pt(13,0,8),temple,SoftGold,5.2f);
    gem(ear,r.len()*2.5f,2.5f,2.8f,f,Gold);
  }
  stroke(pt(16,0,4.3f),pt(17,0,-11.5f),2.46f,SoftGold,6.95f,.39f);
  // Horsehair crest. Ragged, swept ribbons on a curved socket.
  V old1{},old2{},old3{};
  for(int j=0;j<=21;j++){
    float v=j/21.f,noise=sinf(j*14.7f)+cosf(j*1.24f);
    V root=pt(8-v*22,0,12.4f+7*sinf(pi*(.12f+v*.9f))-4*v);
    V tip=pt(6-v*64,0,31+11*sinf(pi*(.11f+v*.9f))-44*v*v+noise*1.28f
          +v*v*(6*s.speed+3.1f*sinf(4*s.time-v*4)));
    tip=tip+r*(v*v*(sinf(4.f*s.time+2*v)*2.f+7*s.turning));
    V crest=mix(root,tip,.61f)+u*(12*v)+f*(3.22f-3*v);
    if(j>0){
      for(int i=-1;i<=1;i+=2){
        V side=r*i;
        float k=hi(1.f,3.76f+1.32f*cosf(v*pi*.92f)+noise*.38f);
        quad(old1+side*1.87f,root+side*1.87f,crest+side*5.47f,old2+side*5.47f,Hair,k-.74f);
        quad(old2+side*5.47f,crest+side*5.47f,tip,old3,Hair,k+.66f);
        quad(old1+side*2.5f,root+side*2.5f,root+side*2.5f-u*5,old1+side*2.5f-u*5,Gold,5.2f-v*2);
        if(j%2==0){
          stroke(crest+side*5.77f,tip+u*(noise*1.7f),1.71f,Hair,k+1.29f);
          stroke(mix(crest,tip,.27f)+side*4.24f,tip-f*1.81f,1.16f,Red,k-.92f);
          stroke(root+side*2.46f,crest+side*5.81f,1.6f,Wine,2.65f);
        }
        if(j<18)stroke(root+side*2.9f,old1+side*2.9f,1.16f,SoftGold,6,.8f);
      }
    }
    old1=root;old2=crest;old3=tip;
  }
}
