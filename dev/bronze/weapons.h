#pragma once
#include "crown.h"

// The three boons are visible in the silhouette, even between attacks. Keep
// their new edges within the original blade's reach and the atlas gutters.
static void wing(V heel,V joint,V point,V across,V n,float span,Mat metal,Mat edge){
  V out=joint+across*span,in=joint-across*(span*.87f);
  for(int s=-1;s<=1;s+=2){
    V rib=joint+n*s*2.14f;
    tri(heel,out,rib,metal,5.42f);
    tri(heel,rib,in,metal,2.71f);
    tri(out,point,rib,metal,4.21f);
    tri(in,rib,point,metal,1.62f);
    stroke(heel+n*s,rib+n*s*.46f,2.32f,edge,6.3f,.48f);
    stroke(rib+n*s*.46f,point+n*s*.23f,2.39f,edge,6.83f,.21f);
    stroke(out+n*s*.38f,point+n*s*.21f,1.89f,edge,5.73f,.61f);
  }
}
static void blade(const Pose& s){
  V p=s.hand[0],a=s.weapon,b=s.flat,c=a.cross(b);
  const bool forged=params[17]>.5f,charged=params[18]>.5f;
  auto q=[&](float l,float w,float h){return p+a*l+b*(w*(forged?1.52f:1.29f))+c*h;};
  band(q(-11,0,0),q(9,0,0),2.3f,2.2f,Leather,b,1.f,.4f);
  gem(p-a*11,3.8f,3.8f,3.6f,b,Gold);
  almond(q(8,-13,0),q(8,13,0),3.67f,3.5f,a,Gold,.64f,8);
  for(int sign=-1;sign<=1;sign+=2){
    V hook=q(13,13*sign,0);
    tri(q(6,sign*8,0),q(9,sign*5,0),hook,Gold,5.94f);
    stroke(q(6,sign*8,0),hook,1.8f,SoftGold,6.8f,.52f);
    if(forged){
      wing(q(5,sign*4,0),q(15,sign*11,0),q(31,sign*9,0),b*sign,c,4.24f,Bronze,Glow);
      wing(q(7,sign*3,0),q(9,sign*9,0),q(1,sign*14,0),a,c,3.2f,Gold,Edge);
    }
  }
  gem(q(9,0,0),5.5f,5.5f,5.6f,b,DarkGold);
  V tip=q(72,0,0),edge[7]={{}};
  anchor(5,tip);
  for(int i=-1;i<=1;i+=2){
    edge[0]=q(11,5*i,0);edge[1]=q(16,8*i,0);edge[2]=q(19,6.66f*i,0);edge[3]=q(31,6.14f*i,0);
    edge[4]=q(45,7.46f*i,0);edge[5]=q(49,7*i,0);edge[6]=tip;
    for(int sign=-1;sign<=1;sign+=2){
      V ridge=q(12,0,3.1f*sign),flat=q(48,0,2.14f*sign);
      for(int j=0;j<6;j++){
        V v=edge[j],w=edge[j+1];
        V p0=bez(ridge,flat,tip,lo(.93f,(v-p).dot(a)/70.f-.2f)),
          p1=bez(ridge,flat,tip,j==5?1.f:(w-p).dot(a)/70.f-.2f);
        V pos=mix(v,p0,.34f),next=mix(w,p1,.34f);
        float k=sign*i==1?2.3f:5.9f;
        quad(v,w,next,pos,charged?Aura:forged?Ember:Pearl,sign*i==1?(forged?5.3f:6.3f):7.4f);
        quad(pos,next,p1,p0,forged?Basalt:Gold,k+.61f*cosf(j*2.3f));
        stroke(v,w,forged?2.34f:1.25f,charged?EyeSea:Sun,5.2f,.61f);
        if(forged){
          float k0=.31f+.2f*cosf(j*4.71f),k1=.31f+.2f*cosf((j+1)*4.71f);
          V m=mix(p0,pos,k0)+c*sign*.84f,v1=mix(p1,next,k1)+c*sign*.84f;
          stroke(m,v1,3.48f,Fire,3.42f+1.65f*cosf(s.time*7-j),.83f);
          if(j==2||j==4)stroke(m,mix(p1,next,.88f)+c*sign,1.85f,Glow,4.8f,.21f);
        }
      }
      stroke(ridge+c*(.74f*sign),tip,forged?3.42f:1.72f,forged?Glow:SoftGold,6.8f);
      tri(q(14,0,sign*3.7f),q(14,i*4,sign*1.8f),q(33,0,sign*2.85f),forged?Fire:DarkGold,3.2f);
    }
    if(forged)sphere(q(10,0,4.83f*i),3.61f,Glow);
  }
}
static void bow(const Pose& s){
  V grip=s.hand[1],a=s.weapon,b=s.flat,c=a.cross(b);
  const bool forged=params[17]>.5f,charged=params[18]>.5f;
  if(c.dot(eye)<0)c=-c;
  float carry=1-ramp(params[7],.351f,.407f);
  V nock=mix(grip-a*12,s.hand[0],sat(s.load*3.05f)*carry);
  anchor(5,grip);anchor(6,nock);
  for(int sign=-1;sign<=1;sign+=2){
    V center=grip,tip{};
    for(int j=1;j<=21;j++){
      float x=j/21.f;
      float ht=(51-s.load*6.1f)*x;
      float curve=6.5f*sinf(x*6.8f)*x-12.f*powf(x,2.2f)-7*s.load*x*x;
      V p=grip+b*(sign*ht)+a*curve;
      float thick=2.83f-1.47f*x+1.1f*sinf(pi*x)+(forged?.91f:0.f);
      V e=a*thick,r=c*2.1f;
      quad(p+e,center+e,center+r,p+r,SoftGold,6.4f-1.6f*x);
      quad(p-e,center-e,center+r,p+r,Gold,2.7f+1.2f*x);
      stroke(p+e,center+e,1.2f,Pearl,6.9f,.9f);
      stroke(p+r,center+r,forged?2.f:1.3f,charged?EyeSea:Edge,5.7f,1.f);
      if(j==8||j==12||j==14){
        tri(center+e,center+r,p+e*2.6f+b*(sign*6),Gold,5.6f);
        stroke(p+e*2.6f+b*(sign*6),center+r,1.85f,SoftGold,6.1f);
      }
      if(j%6==0)gem(p,2.71f,2.91f,3.1f,b,Gold);
      if(forged&&(j==5||j==8||j==11||j==14)){
        V d=b*sign,g=p+a*1.27f;
        float len=j==5?9.f:j==8?19.f:j==11?12.f:6.f;
        V actual=g+a*(len*.68f)+d*6.24f,far=g+a*len+d*(j==8?22.f:14.f);
        wing(g-d*6.31f,actual,far,a,c,3.64f,j==8?Pearl:Gold,charged?Aura:Edge);
        stroke(actual+c*2.74f,far,2.05f,Sun,7.f,.46f);
      }
      if(j==19)tip=p;
      center=p;
    }
    stroke(tip,nock,forged?1.72f:1.04f,charged?Aura:forged?Sun:Pearl,6.3f,1);
    sphere(center,forged?3.23f:2.36f,forged?Glow:Gold);
    V v=grip+b*(sign*9);
    sphere(v,4.4f,DarkGold);sphere(v+c*2,2.4f,Eye);
  }
  if(s.load>.025f&&params[7]<.36f){
    V tip=nock+a*70;
    stroke(nock,tip,1.6f,Eye,6,.97f);
    tri(tip+a*4,tip-a*8+b*4,tip-a*8-b*4,Sun,6.2f);
    for(int i=-1;i<=1;i+=2)tri(nock,nock-a*6+b*(i*4),nock+a*7,Hair,6.3f);
  }
}
static void labrys(const Pose& s){
  V p=s.hand[0],a=s.weapon,b=s.flat,c=a.cross(b);
  const bool forged=params[17]>.5f,charged=params[18]>.5f;
  if(c.dot(eye)<0)c=-c;
  float scale=1-s.toss;
  V head=p+a*(40*scale);
  anchor(5,head);
  if(scale<.1f)return;
  band(p-a*16,head+a*12,2.4f,2.7f,Leather,b);
  for(int i=0;i<5;i++)band(p+a*(6+6*i),p+a*(7.7f+6*i),2.88f,2.88f,Gold,b);
  sphere(p-a*16,4.f,Gold);
  V o[5]; // contour of one fluke
  for(int sign=-1;sign<=1;sign+=2){
    for(int j=0;j<=14;j++){
      float t=j/14.f;
      V d=b*(sign*scale*(forged?1.16f:1.f));
      V q[]={head+d*1.1f+a*(t*14-6),head+d*(10.8f+2.2f*cosf(tau*t))+a*(t*17-7),head+d*(14.3f+2.5f*sinf(pi*t))+a*(t*24-11),
        head+d*(20.8f+3.6f*sinf(pi*t))+a*(t*31-13),head+d*(17.f+10.f*sinf(pi*t))+a*(t*41-18)};
      if(j){
        quad(o[0],o[1],q[1],q[0],Gold,2.5f+cosf(t*19.f));
        quad(o[1],o[2],q[2],q[1],DarkGold,4.f+1.54f*t);
        quad(o[2],o[3],q[3],q[2],forged?Ocean:Teal,2.8f+sinf(t*17.f));
        quad(o[3],o[4],q[4],q[3],forged||charged?Aura:Ocean,5.f+1.45f*t);
        stroke(o[1]+c*.77f,q[1]+c*.77f,1.96f,Gold,5.78f,.89f);
        stroke(o[4]+c*.77f,q[4]+c*.77f,1.64f,EyeSea,6.78f,.86f);
        if(j%3==2)tri(q[1]+c,q[3]+c,o[2]+c,Gold,6.23f);
      }
      for(int i=0;i<5;i++)o[i]=q[i];
    }
    if(forged){
      V d=b*(sign*scale);
      wing(head+d*6,head+d*15+a*12,head+d*18+a*29,d,c,4.17f,Gold,EyeSea);
      wing(head+d*14-a*4,head+d*26-a*13,head+d*23-a*25,d,c,5.58f,Teal,Aura);
    }
  }
  gem(head,8,7,8,a,Gold);sphere(head+c*5,forged?5.84f:4.12f,forged?Aura:Ocean);
  if(forged){
    sphere(head+c*9.77f,3.11f,Black);
    stroke(head+c*13.1f+b*5,head+c*13.1f-b*5,2.04f,EyeSea,7.f,.55f);
  }
  stroke(head,head+a*17,7.f,SoftGold,6.85f);
}
