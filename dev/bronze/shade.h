#pragma once
#include "sentinel.h"
// The ferryman wears a layered burial shroud. The negative space between
// ribbons is deliberate. The eye sockets remain the brightest point.
static void silk(V top,V bend,V end,V axis,float half,float phase,Mat base,Mat edging,float key){
  V past{},prevA{},prevB{};
  float last=0;
  for(int j=0;j<=10;j++){
    float f=j*.1f;
    float c=sinf(phase-f*7.71f),wave=cosf(f*11.25f-phase*.81f);
    V v=bez(top,bend,end,f)+up*((6.5f*wave+3.2f*c)*f);
    V twist=(axis+up*(.45f*wave)).unit();
    float w=.18f*half*(1-f)+.87f*half*(1-f*f)*(1+.22f*c);
    V left=v+twist*w,right=v-twist*(w*(.81f+.22f*c));
    V ridge=v+eye*(w*.41f)+twist*(c*w*.27f);
    if(j){
      quad(prevA,left,ridge,past,base,1.45f*c+key);
      quad(past,ridge,right,prevB,base,key-.81f+.91f*wave);
      if(edging!=Void&&j<=8)stroke(prevA+eye*.6f,left+eye*.6f,1.57f,edging,4.61f+wave,.84f);
      if(last>.11f&&j<10)stroke(past+eye*.56f,ridge+eye*.5f,1.53f,base,key+1.61f,.38f);
    }
    prevA=left;prevB=right;past=ridge;last=c;
  }
}
static void shroud(const Enemy& e){
  float t=e.time*3.36f+e.seed*.38f;
  float move=e.run,cast=e.load,throwOut=e.press;
  V f=e.f,r=e.r;
  Mat light=e.elite>.5f?Glow:Aura;
  V dir=(f*(1-.32f*move)+e.move*(.32f*move)).unit();
  V mid=up*(79.f+5.f*sinf(t)+5*cast+move*5)-dir*3;
  V neck=mid+up*26+f*(6+8*move+throwOut*14-e.stagger*16);
  V crown=neck+up*(11.3f+2*cast)+f*6.f;
  anchor(0,crown);
  // Three tapering flames beneath the robe, curling into nothing.
  for(int j=0;j<4;j++){
    V base=mid+r*(6*j-9)-up*8;
    V direction=(-up-dir*(.32f+move*.83f)+r*(j-1.5f)*.12f).unit();
    V edge=(eye.cross(direction)+r*.44f).unit();
    torch(base,direction,edge,77+6*cosf(j*7+t),11.1f-1.27f*(j%3),t*1.14f+j*1.43f,Teal,light);
    V tip=base+direction*55;
    if(j==0||j==3)anchor(j?3:4,tip);
  }
  // Empty robes, a high stole, strips of woven bronze at the hem.
  const Slice torso[]={{0,2,3},{.25f,13,9},{.46f,14,12},{.8f,19,15},{1.f,13,10}};
  loft(mid-up*33,neck,r,Cloth,torso,13,.08f);
  for(int j=0;j<19;j++){
    float a=tau*j/19.f;
    V d=f*cosf(a)+r*sinf(a),across=turn(d);
    float swing=cosf(j*2.2f-t),length=13+5*cosf(j*1.37f)-7*e.run;
    V start=neck+d*(16+1.3f*swing)-up*6;
    V knee=mid+d*(15+2.41f*swing)-up*14+across*4.f*sinf(t*.76f+j*3);
    V tip=knee+d*(6.68f+3.23f*swing)-up*length-dir*(6+23*move-7*swing)+across*9*swing;
    float side=d.dot(f);
    if(side<.1f)tip=tip-dir*13.2f*move+up*(4.6f+8*sinf(t*.92f+j*.81f));
    silk(start,knee,tip,across,7.44f,t+j*1.41f,j%3?Cloth:Moss,j%8==0?Bronze:Void,2.54f+.86f*sinf(a*11));
    if(j%2)clothStrip(knee+up*5,knee+d*6-up*9,tip+up*9-d*5,across,4.5f,.21f,Black,1.1f);
    if(j%5==1)stroke(knee+eye*.56f,tip+eye*.41f,1.4f,Teal,3.9f,.17f);
  }
  for(int i=-1;i<=1;i+=2){
    V side=r*i;
    V start=neck+side*14+up*.37f;
    for(int n=0;n<3;n++){
      V c=start+side*(4*n*.63f)-up*(1+n*6.2f);
      V bend=c-dir*(27+6*move)-up*(5+7*n+7*sinf(n+t));
      V end=bend-dir*(13+16*move+7*sinf(t+n*3.f))+side*(5+4*cosf(t+n*5.21f))+up*(9+8*cosf(t*.72f+n*4.1f)-4.1f*n);
      silk(c,bend,end,up+side*.58f,8.72f,t+i*1.64f+n*2.02f,n%2?Moss:Cloth,n==2?Teal:Void,3.18f+.9f*cosf(n*2.3f));
    }
  }
  // Hood. Two overlapping shells form a cowl and flared peak.
  const Slice hood[]={{0,17.66f,16.51f},{.26f,19.51f,17.3f},{.64f,15.52f,15.52f},{.85f,11.55f,12.81f},{1,5,8}};
  loft(neck-f*3-up*9,crown+up*15-f*9,r,Moss,hood,13,.67f);
  V hat=crown+up*8-f*8;
  V far=hat+up*(16.5f+2.2f*cosf(t*.7f))-dir*(26+8*move)+r*3.22f*cosf(t);
  taper(hat,hat+up*40-dir*9,far,13.24f,1.18f,Moss,r,11,-2.11f);
  stroke(far,far-dir*9-up*(9+3*cosf(t)),3.6f,Shadow,3.08f,.07f);
  V face=crown+f*11-up*4.7f;
  V upFace=incline(f,pi*.5f+.03f),outFace=r.cross(upFace);
  gem(face,13.54f,7.14f,14.15f,r,Black,12);
  for(int i=-1;i<=1;i+=2){
    V side=r*i;
    V prev=face+upFace*15.1f;
    for(int j=1;j<=9;j++){
      float b=pi*.87f*j/9.f;
      V p=face+side*(sinf(b)*14.24f)+upFace*(cosf(b)*15.3f)+f*(4.1f+sinf(b*1.57f)*1.38f);
      V away=side*sinf(b)+upFace*cosf(b);
      quad(prev,p,p-f*11.77f+away*3.f,prev-f*11.32f+away*3.23f,Moss,2.91f+cosf(b*3)*.84f);
      band(prev,p,1.65f,1.72f,Bronze,side,1,0,5);
      if(j%3==0)sphere(p,2.f,Bronze);
      stroke(prev+outFace*1.7f,p+outFace*1.72f,1.53f,Bronze,6.43f,.32f);
      prev=p;
    }
    V eyePos=face+side*4.14f+outFace*7.75f+upFace*.13f;
    V a=eyePos+up*3.6f+side*1.11f,b=eyePos-up*2.56f;
    tri(a,eyePos-side*1.83f,b,light,5.22f);
    tri(a,eyePos+side*2,b,light,4.2f);
    stroke(a,b,1.6f,light,7.4f,.4f);
    V sash=neck+side*15+f*13;
    V clasp=mid+f*17+side*4.26f;
    band(sash,clasp,3.65f,2.7f,Bronze,f,.73f,.43f,6);
    for(int n=1;n<5;n++){
      V c=mix(sash,clasp,n/5.f)+f*1.91f;
      sphere(c,2.72f,Bronze);
    }
  }
  gem(mid+f*18,6,3.6f,7.f,r,Bronze);
  gem(mid+f*21,3.6f,2.3f,4.13f,r,Moss);
  V core=mid+f*(37-1*move)+up*4.5f;
  core=mix(core,crown+f*15+up*32,cast);
  core=mix(core,neck+f*54+up*1.85f,throwOut);
  anchor(5,core);
  float energy=hi(1-ramp(e.wind,.981f,1),ramp(e.end,.43f,.97f));
  if(energy>.02f){
    // The robe and eyes keep their spectral green. Only the projectile
    // changes to the red/ivory hostile palette, even in the palm.
    sphere(core,(8.82f+cast*4.46f)*energy,Fire);
    sphere(core+eye*(6.53f*energy),(5.24f+2.41f*cast)*energy,Eye);
    V iris=core+eye*((11.09f+cast*2.41f)*energy);
    almond(iris-up*3.29f*energy,iris+up*3.29f*energy,1.35f*energy,1.65f*energy,X,Black);
  }
  for(int i=0;i<2;i++){
    float sign=i?-1:1;
    V side=r*sign;
    V root=neck+side*18.4f-up*3.82f;
    V palm=core+side*(11+cast*1.66f)-up*7.47f-f*4;
    V elbow=twoJoint(root,palm,side-f*.64f-up,25.5f,26.1f);
    V d=(palm-elbow).unit();
    almond(root,elbow,9.56f,9.68f,r,Cloth);
    plate(root+side*3,root+side*11-up*11,f,10.37f,11.f,Cloth);
    plate(root+up*6+side*2,root+side*7-up*7,f,10.34f,10.55f,Moss);
    band(elbow,palm,4.36f,3.27f,Ivory,r);
    band(elbow+d*11,palm-d*3,5.78f,4.07f,Bronze,r);
    for(int k=0;k<4;k++){
      V a=elbow+f*(k-2)*4+side*4;
      V b=a-dir*(8+8*move)-up*18;
      V tip=b-dir*(14+11*move)-up*(16+7.33f*sinf(k*3.f+t))+side*6;
      silk(a,b,tip,f,5.7f,k+t,k%2?Cloth:Moss,k==3?Bronze:Void,2.38f+.4f*k);
    }
    anchor(i+1,palm);
    gem(palm,4.8f,3.2f,5.7f,f,Ivory);
    for(int n=-2;n<=2;n++){
      V tip=palm+f*n*2;
      V v=tip+up*(8+2.f*cosf(n*1.74f))+side*1.62f;
      stroke(tip,v,1.88f,Ivory,5.62f,.71f);
      stroke(v,v+up*4.3f-side*4,1.57f,Ivory,6.3f,.26f);
    }
  }
}
