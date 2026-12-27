#pragma once
#include "shade.h"
// Double-headed labrys. A dark central web, chisel-cut bevels and contrasting
// gold edges remain identifiable even when it is tilted against the camera.
static void headsman(V p,V axis,V across,bool hot){
  V t=across.plane(axis).unit(),n=axis.cross(t);
  auto q=[&](float u,float v=0,float w=0){return p+axis*u+t*v+n*w;};
  band(q(-38),q(67),3.52f,3.91f,Wood,t,1,.15f,9);
  band(q(-7),q(8),4.2f,4.32f,Leather,t);
  band(q(27),q(43),4.55f,4.11f,Hoof,t);
  for(int j=0;j<11;j++){
    float a=j<3?-38+j*4.37f:j<8?-12.61f+(j-3)*5.25f:29+(j-8)*6.77f;
    band(q(a),q(a+2.18f),4.14f,4.67f,j==4?Tallow:Bronze,t);
  }
  band(q(-42),q(-39),2.17f,5.1f,Bronze,t);
  const float half=29;
  for(int i=-1;i<=1;i+=2){
    V prev[5];
    for(int j=0;j<=14;j++){
      float k=j/14.f,d=sinf(k*pi);
      V v[]={q(42+17*k,0),q(40+21*k,i*(10-4.8f*d)),q(30+40*k,i*(15+3.1f*d)),q(27+48*k,i*(18+7.78f*d)),q(24+54*k,i*(half-11.f+11.36f*d))};
      if(j)for(int a=0;a<4;a++)for(int side=-1;side<=1;side+=2){
        V lip=n*float(side);
        V cut=lip*(4.28f-a),rim=lip*(3.28f-a);
        Mat m=a==0?Bronze:a==1?Moss:a==2?Bronze:hot?Glow:Ivory;
        quad(prev[a]+cut,prev[a+1]+rim,v[a+1]+rim,v[a]+cut,m,2.68f+(a==3?3.27f:a==2?1.9f:0)+1.3f*cosf(k*6.18f+.15f*a+i));
        if(a==1&&j%3==2)tri(v[1]+lip*3.5f,prev[1]+lip*3.5f,v[2]+lip*2.6f,Bronze,5.72f);
        if(a==2&&j==11)tri(prev[3]+lip*2.5f,v[3]+lip*2.5f,prev[1]+lip*3.9f,Black);
        if(a==3)stroke(prev[4]+lip*.74f,v[4]+lip*.74f,1.96f,hot?Sun:Pearl,6.89f,.74f);
      }
      for(int a=0;a<5;a++)prev[a]=v[a];
    }
  }
  gem(q(51),8.21f,8.86f,8.66f,axis,Bronze,10);
  band(q(58),q(62),4.1f,5.64f,DarkGold,t);
  taper(q(64),q(70),q(80),4.25f,0,Bronze,t,4);
  for(int i=-1;i<=1;i+=2){
    sphere(q(51,0,i*6.82f),4.27f,Shadow);
    sphere(q(51,0,i*8.91f),2.59f,hot?Glow:Ember);
  }
  anchor(5,q(71));
}
// A bull mask with an angular forehead, paired curved horns, inset eyes,
// articulated jaw, electrum nose ring and a dark mane between the blades.
static void bullHead(V origin,V f,float jaw,float t,bool hot){
  V r=turn(f);
  V forward=incline(f,.19f-.19f*jaw),roof=forward.cross(r);
  auto point=[&](float x,float y,float z){return origin+forward*x+r*y+roof*z;};
  const Slice brow[]={{-.24f,7.74f,7.83f},{0,14.63f,15.1f},{.37f,14.62f,15.84f},{.69f,11.47f,11.47f},{1.f,8.4f,7.42f},{1.17f,3.7f,4.1f}};
  loft(point(-7,0,0),point(16,0,-4),r,Fur,brow,14,.66f);
  almond(point(7,0,9),point(20,0,-4),6.83f,5.f,r,Ox,-1.18f,9);
  V jawLine=point(13.78f,0,-10.f-jaw*4.f);
  almond(jawLine-r*9,jawLine+r*9,7.43f,4.f,f,Ox,.1f,9);
  V mouth=point(17.57f,0,-10-jaw*2);
  almond(mouth-r*8,mouth+r*8,6.13f,1.98f+3.08f*jaw,forward,Black);
  V muzzle=point(19.72f,0,-4.5f);
  gem(muzzle,10.43f,7.72f,6.36f,r,Ox,11);
  for(int sign=-1;sign<=1;sign+=2){
    const float i=sign;
    // Cheeks and the long swept-back ears.
    V base=point(2,i*12,1);
    V outer=point(-9,i*24,3),lower=point(-1,i*16,-6);
    tri(base,outer,lower,Fur,3.01f);
    tri(base+roof*4,outer,base,Fur,4.26f);
    stroke(outer,base+roof*4,2.15f,Ox,6.63f,.77f);
    almond(point(9,i*12,-2),point(4,i*9,-11),5.13f,4.61f,r,Fur,.44f);
    V eyePos=point(12.12f,i*9.83f,1.47f);
    gem(eyePos,4.1f,3.14f,3.14f,r,Black,7);
    V pupil=point(14.64f,i*10.9f,1.02f);
    V inner=pupil-r*i*3.63f-roof,tip=pupil+r*i*4.69f+roof*2.37f;
    tri(inner,tip,pupil-roof*2.52f,Fire,hot?6.4f:3.55f);
    stroke(inner+forward*1.8f,tip+forward*1.8f,2.92f,Fire,5.14f);
    V ridge=point(14.74f,i*4.63f,3.44f),far=point(7.1f,i*15.17f,6.91f);
    almond(ridge,far,3.15f,3.93f,roof,Fur,.63f);
    stroke(ridge+roof*2.67f,far+roof*2.15f,1.64f,Ox,5.35f,.16f);
    V nostril=point(25.4f,i*4.47f,-3.77f);
    gem(nostril,2.27f,2.34f,2.66f,r,Black,7);
    stroke(nostril+roof*2.4f-r*i*1.76f,nostril+roof*2.88f+r*i*2.21f,1.18f,Tallow,4.53f,.34f);
    taper(point(21.14f,i*6.21f,-12.41f-jaw*4),point(24.1f,i*5.9f,-10.81f-jaw*2),point(23.66f,i*5.2f,-7.64f),1.53f,0,Ivory,r,3);
    // Horns arc laterally, then turn back in, tapering to hard hot tips.
    V h=point(.5f,i*10.f,8.78f),mid=point(2.14f,i*41.14f,8.52f),end=point(6.2f,i*23.71f,35.24f);
    taper(h,mid,end,6.91f,.41f,Ivory,f,12,1.12f);
    for(int j=0;j<3;j++){
      float k=.042f+j*.074f;
      V a=bez(h,mid,end,k),b=bez(h,mid,end,k+.038f);
      band(a,b,7.67f-j*.64f,7.41f-j*.68f,j==1?DarkGold:Bronze,f,1,.55f,9);
    }
    stroke(bez(h,mid,end,.51f)+f*3.82f,end,1.86f,Pearl,6.96f,.09f);
    V last=point(25.82f,i*3.71f,-7.1f);
    for(int j=1;j<=7;j++){
      float a=pi*j/12.f;
      V p=point(26.17f,cosf(a)*i*4.22f,-6.51f-5.91f*sinf(a));
      band(last,p,1.19f,1.17f,Gold,forward,1,.77f,5);
      last=p;
    }
  }
  for(int n=-2;n<=2;n++){
    V c=point(1,3.21f*n,12.21f);
    V tip=point(-8-n*n*1.2f,6.f*n,13+4.1f*cosf(n*1.28f)+2.07f*sinf(t*3+n));
    taper(c,c+roof*9.f-f*4.25f,tip,4.46f,.74f,Fur,r,5,-.71f);
  }
  anchor(0,origin);
}

static void horned(const Enemy& e){
  V f=e.f,r=e.r;
  float rush=e.skill==3?e.draw:0,smash=e.skill==2?1.f:0.f;
  float lift=smash*e.load,land=smash*e.press,run=e.run,ram=e.dash;
  float cycle=e.gait*tau,t=e.time;
  float wobble=sinf(cycle)*run;
  float bend=rush*8+land*6+4*e.stagger;
  float bob=(cosf(cycle*2-.72f)*2.3f+3.22f)*run;
  V hip=f*(-6.f+land*2-rush*6-ram*5)+up*(50.5f-bend*.71f+bob);
  V front=vec(e.angle+.14f+.11f*wobble+.54f*lift-.26f*land-.23f*rush);
  V arm=turn(front);
  V posture=(up+f*(.48f+.24f*run-.37f*lift+.64f*land+.53f*rush+.51f*ram-e.stagger*.63f)+r*wobble*.14f).unit();
  V chest=hip+posture*41.2f+up*e.breathe*1.07f;
  V spine=chest+posture*16.f;
  V skullCenter=spine+f*(20+7*ram)+up*(1+3*lift-12*rush-4.5f*ram+e.breathe*.86f);
  bool heat=e.elite>.5f;
  for(int i=0;i<2;i++){
    float sign=i?1.f:-1.f;
    V outer=r*sign;
    V leg=hip+arm*(sign*12.93f);
    V rest=outer*(26+sq(f.y)*6)+f*(sign*(31.f+6*land)*(1.f-.42f*sq(f.y)))+up*5.2f;
    V paw=mix(rest,runFoot(e,i,116.f+ram*36,sign*16.f,17,5.2f),run);
    V foot=limitTo(leg,paw,62.8f);
    V shinEnd=foot+up*9-f*3.61f;
    V knee=twoJoint(leg,shinEnd,f+outer*(1.16f-run*.84f),28,25);
    V toe=(f+outer*.42f+e.move*.37f*run).unit();
    // Split hooves and the elevated hock.
    for(int j=-1;j<=1;j+=2){
      V at=foot+turn(toe)*(j*4.62f)+toe*2.2f;
      const Slice hoof[]={{0,4.44f,12.41f},{.26f,4.92f,12.45f},{.8f,3.67f,9.66f},{1,2.85f,8.61f}};
      loft(at-up*5.13f,at+up*4.61f-toe*1.77f,turn(toe),Hoof,hoof,9);
      stroke(at+toe*11.84f-up*3,at+toe*9.66f+up*1.85f,2.1f,Tallow,3.98f,.34f);
    }
    band(foot,shinEnd,8.1f,8.9f,Ox,r);
    almond(shinEnd-up*2.45f,knee+up*3.05f,10.14f,10.26f,outer,Ox,.32f,9);
    band(foot+up*1.53f,shinEnd+up*3,9.29f,9.f,Bronze,r,1,.25f);
    band(foot+up*5,shinEnd,9.77f,9.63f,Leather,r);
    gem(knee,10.8f,10.31f,9.43f,f,Ox,9);
    V kneeGuard=knee+toe*6;
    gem(kneeGuard,8.16f,3.81f,7.62f,r,Bronze,9);
    almond(leg+up*9,knee-f*3,14.64f,16.3f,outer,Ox,.33f,10);
    almond(leg+outer*5,knee+outer*6,10.4f,11.f,f,Fur,.17f,9);
    band(mix(leg,knee,.45f),mix(leg,knee,.65f),14.84f,13.66f,Leather,outer);
    band(mix(leg,knee,.62f),mix(leg,knee,.71f),14.22f,13.38f,Bronze,outer);
    anchor(i+3,foot);
  }
  streamers(hip,front,e,Ash,Wine,20.2f,32.f);
  const Slice bull[]={{-.3f,8,11},{-.07f,19,15},{.24f,17,15.43f},{.65f,23.27f,17.28f},
    {.86f,26.6f,21.8f},{1.21f,29.f,22.2f},{1.5f,18.f,15.4f},{1.67f,10,8}};
  loft(hip,chest,arm,Ox,bull,14,.47f);
  for(int i=-1;i<=1;i+=2){
    V d=arm*i;
    V pec=chest+front*16;
    almond(pec-d*.81f,pec+d*23+up*3.4f,12.1f,9.f,up,Ox,.69f,9);
    stroke(pec+front*6-up*7.22f,pec+d*18+front*5-up*6.23f,3.48f,Black,1,.28f);
    for(int j=0;j<3;j++){
      V c=pec-up*(11.52f+6*j)-f*(1.27f*j+2);
      almond(c,c+d*(12-j*.81f)-up*2.35f,4.74f,5.2f,up,Ox,-.1f,7);
    }
  }
  V buckle=hip+front*17.4f+up*2;
  band(hip-up*2,hip+posture*8,20.11f,19.85f,Leather,arm,.84f);
  for(int j=0;j<2;j++){
    V v=hip+posture*(j?7:-1);
    band(v,v+posture*2,20.11f,20.56f,Bronze,arm,.86f,.36f);
  }
  gem(buckle,9.61f,4.31f,8.61f,arm,Bronze);
  gem(buckle+front*4,5.33f,3.74f,5.57f,arm,Shadow);
  sphere(buckle+front*7.f,2.2f,Ember);
  // Long black mane, only the upper rims catch the lava light.
  almond(chest,skullCenter,21.f,19.f,arm,Fur,-.32f,12);
  for(int j=0;j<38;j++){
    float a=j*2.741f;
    V side=arm*sinf(a)-f*cosf(a);
    V base=spine+side*14.1f+up*(cosf(j*3.1f)*7.63f)-f*5;
    V tip=base+side*(10+3*sinf(j*1.7f))-f*(21+run*10+cosf(j*5.47f)*6)+up*(12*cosf(j*2.53f)+7.41f+sinf(t*4+j*1.38f)*1.56f);
    V end=tip-up*float(3+j%4*4);
    taper(base,base+side*5.63f+up*(10+5*cosf(j*4.f))-f*12,end,5.08f+j%4,.6f,Fur,arm,4,-2.88f+.36f*(j%4));
    stroke(base+up*8-f*3,end,2.05f,j%3?Fur:Black,2.31f,.11f);
  }
  // Both hands share a single shaft; the rear palm never leaves the handle.
  V grip=hip+f*(34+3*run)+up*(6-1*rush+3*wobble)+r*4;
  grip=mix(grip,spine-f*6+up*31+r*3,lift);
  V strikePoint=chest+f*24;
  // The lower bevel, not the center of the double axe, meets the floor.
  // Its edge is broadest three quarters down the cutting arc.
  strikePoint.z=52.1f;
  grip=mix(grip,strikePoint,land);
  grip=mix(grip,hip+f*25+up*13-r*4,rush);
  float yaw=e.angle+mix(1.27f-.97f*abs(f.x),.43f,e.draw*smash)+.24f*rush+.07f*wobble;
  float rest=.19f*sinf(yaw)-.126f+.08f*wobble;
  float pitch=rest*(1-e.draw*smash)+2.84f*lift-.46f*land+.14f*rush;
  V shaft=incline(vec(yaw),pitch);
  V broad=incline(vec(yaw),pitch+pi*.5f);
  // Roll the haft in both palms as it drops, presenting the cutting edge.
  float roll=sinf(yaw)*1.15f-.38f*cosf(yaw);
  broad=rot(broad,shaft,-roll*(1-.71f*smash*e.draw));
  for(int i=0;i<2;i++){
    float sign=i?1.f:-1.f;
    V side=arm*sign;
    V base=chest+side*24.f+up*6;
    V palm=grip+shaft*(sign*18.7f);
    V elbow=twoJoint(base,palm,side*1.3f-f*.61f-up*.46f,26.63f,25.07f);
    V v=(palm-elbow).unit();
    almond(base+up*8,elbow-v*3,12.13f,14.23f,f,Ox,.27f,10);
    almond(base+f*3,elbow+f*7,9.5f,9.46f,side,Ox,.52f,10);
    gem(elbow,9.43f,9.7f,9.23f,r,Ox);
    almond(elbow-v*7,palm+v*2.67f,12.42f,11.43f,side,Ox,.17f,9);
    V cuff=elbow+v*3;
    band(cuff,palm-v*5,11.77f,8.8f,Bronze,r,1,.13f,11);
    for(int j=0;j<3;j++){
      V a=elbow+v*(6+j*5.24f);
      float radius=11.73f-1.09f*j;
      band(a,a+v*2.26f,radius+.12f,radius+.46f,j==1?DarkGold:Iron,r);
    }
    gem(palm,6.62f,7.27f,7.9f,f,Ox);
    for(int j=-2;j<=1;j++){
      V v=palm+shaft*(j*2.53f)+f*4.5f;
      band(v+up*4,v-up*4,1.81f,1.78f,Ox,r,1,.71f,6);
      stroke(v+f*1.7f-up*3,v+f*2-up*5,1.71f,Hoof,5.21f,.62f);
    }
    {
      for(int j=0;j<2;j++){
        V at=base+side*(4*j)-up*float(7*j);
        plate(at+up*16,at+side*10-up*4,f,17.64f-j,16.6f-j,Iron,Bronze,12);
      }
      for(int j=-2;j<=2;j++){
        V a=base+side*6+up*(15.3f-j*j)+f*(5.f*j);
        V b=base+side*22+up*(3.f-j*j)+f*(6.1f*j);
        stroke(a,b,j==0?3.8f:2.22f,Bronze,5.52f,.87f);
        sphere(b,2.66f,Bronze);
      }
    }
    anchor(i+1,palm);
  }
  bullHead(skullCenter,f,.23f+.07f*e.breathe+.68f*e.draw,e.time,heat);
  headsman(grip,shaft,broad,heat);
}
