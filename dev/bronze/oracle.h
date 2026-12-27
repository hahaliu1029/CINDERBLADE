#pragma once
#include "king.h"
// Cubic, C1-continuous spine. Keeping a single frame all the way to the
// taper makes both the underbelly and overlapping scales follow each coil.
template<int N>
static V spline(const V (&p)[N],float t){
  float x=sat(t)*(N-1);
  int i=lo(N-2,int(x));float u=x-i;
  V a=p[hi(0,i-1)],b=p[i],c=p[i+1],d=p[lo(N-1,i+2)];
  V q=(c-a)*.5f,r=(d-b)*.5f;
  return b+q*u+((c-b)*3-q*2-r)*(u*u)+((b-c)*2+q+r)*(u*u*u);
}
static void coil(const Enemy& e,V hip){
  V f=e.f,r=e.r;
  float t=e.time*2.5f+e.seed,wave=e.gait*tau,run=e.run;
  float lash=11.63f*sinf(t-wave)*run;
  auto q=[&](float x,float y,float z){return f*x+r*y+up*z;};
  V base=q(-23.f,15.f+lash,13.f);
  float beat=cosf(t*1.17f);
  V plan[]={hip,hip-f*9+r*(13.54f+4.36f*sinf(t))-up*15.57f,
    base,q(-31.f,-12.f,13.f),q(-19,-30.1f+lash*.4f,12.f),q(11,-32.65f,11.12f),
    q(29.84f,1.85f+lash*.52f,11.14f),q(21.24f,27.74f,10.36f),
    q(-5.56f,39.27f+lash*.3f,9.56f),q(-41.6f,33.22f+6.43f*beat,8.44f),
    q(-65.37f,10.22f+11.7f*beat,6.43f),
    q(-69.53f+7*sinf(t),-23.01f+16*cosf(t+1.14f),5.53f),
    q(-84.35f,-31.7f+16.8f*beat,13.14f+sinf(t*1.47f)*7.f),
    q(-103.3f,-18.4f+18.14f*beat,18.71f+12.1f*sinf(t*1.47f+.86f))};
  V u=r,previous[13],normals[13];
  constexpr int segments=52,ribs=12;
  for(int i=0;i<=segments;i++){
    float a=float(i)/segments;
    V p=spline(plan,a),dir=(spline(plan,a+.006f)-spline(plan,a-.006f)).unit();
    u=u.plane(dir).unit();
    V v=dir.cross(u),now[13],newN[13];
    float rad=(14.4f-9.31f*a)*(1-ramp(a,.75f,1.f));
    for(int j=0;j<ribs;j++){
      float y=wheel(ribs)[j].y,x=wheel(ribs)[j].x;
      V n=u*x+v*y,surf=p+n*rad;
      if(surf.z<.97f)surf.z=.68f;
      now[j]=surf;newN[j]=n;
    }
    now[ribs]=now[0];newN[ribs]=newN[0];
    if(i)for(int j=0;j<ribs;j++){
      V a1=previous[j],b=previous[j+1],c=now[j+1],d=now[j];
      V out=(normals[j]+newN[j+1]).unit();
      bool belly=j==1||j==2||j==3;
      Mat m=belly?Scale:Orchid;
      float light=shade(out,m)*.77f-.16f+cosf((j-i)*2.12f)*.22f;
      V mid=(a1+b+c+d)*.25f+out*.67f+dir*1.16f;
      tri(a1,b,mid,m,light+.34f);
      tri(b,c,mid,m,light-.66f);
      tri(mid,c,d,m,light-.99f);
      tri(a1,mid,d,m,light+.33f);
      if(!belly&&i%4==0&&j%2==1)stroke(a1+out*.8f,c+out*.74f,1.24f,Scale,6.42f);
      if(i%11==4)stroke(a1+out*.71f,b+out*.71f,1.69f,Gold,light+1.32f,.88f);
    }
    for(int j=0;j<=ribs;j++){previous[j]=now[j];normals[j]=newN[j];}
  }
  anchor(3,plan[4]-up*10);anchor(4,plan[7]-up*10);
  anchor(6,plan[13]);
}
static void snakeHair(const Enemy& e,V root,V f,float flare){
  V r=turn(f);
  // Seven separate asps. Each has a fixed length and phase, an S-shaped
  // neck and a raised head. Steering the tips preserves the moving silhouette.
  for(int j=-3;j<=3;j++){
    float u=j/3.f,v=abs(u);
    float phase=e.time*(1.84f+.78f*v)+j*2.11f+e.seed;
    float beat=sinf(phase),wave=cosf(phase*1.13f),k=cosf(j*4.15f+.4f);
    float extent=41.32f+8.16f*k-5.42f*v;
    V start=root+r*10.36f*u+up*(10.8f-8.81f*v);
    V b=start-f*9.44f+r*(6.f*u)+up*(16.32f-11.33f*v+2.43f*beat);
    V c=start-f*(18.61f+4.15f*wave)+r*(18.61f*u+5.41f*beat)+up*(11.64f-23.f*v+5.54f*wave);
    V d=start-f*(extent*.73f)+r*(23.24f*u+6.31f*wave)+up*(19.7f-31.54f*v+6.43f*beat+7.5f*flare);
    V tail=start-f*extent+r*(29.f*u+7.f*beat)+up*(11.f-27.7f*v+7.7f*wave+6.51f*k+8.f*flare);
    V end=tail-f*(6.36f+4.27f*wave)+r*(9.37f*u+3.37f*beat)+up*(12.74f+6.33f*beat+12.f*flare);
    V plan[]={start,b,c,d,tail,end};
    V axis=r,prev[7],prevNormal[7];
    constexpr int n=21;
    for(int i=0;i<=n;i++){
      float t=float(i)/n;
      V a=spline(plan,t),v=(spline(plan,t+.01f)-spline(plan,t-.01f)).unit();
      axis=axis.plane(v).unit();
      V y=v.cross(axis);
      float sz=4.69f-t*2.59f+1.83f*ramp(t,.78f,.95f);
      V current[7],norm[7];
      for(int k=0;k<=6;k++){
        V dir=axis*wheel(6)[k].x+y*wheel(6)[k].y;
        current[k]=a+dir*sz;norm[k]=dir;
      }
      if(i)for(int k=0;k<6;k++){
        Mat m=i==4||i==18?Bronze:j%3?Orchid:Scale;
        float l=shade((norm[k]+norm[k+1]+prevNormal[k]+prevNormal[k+1]).unit(),m);
        quad(prev[k],current[k],current[k+1],prev[k+1],m,l*.78f+.35f*cosf(t*18.4f));
      }
      for(int k=0;k<=6;k++){prev[k]=current[k];prevNormal[k]=norm[k];}
    }
    float yaw=e.angle+u*1.1f+.47f*beat;
    V gaze=incline(vec(yaw),.13f+.35f*wave),side=turn(vec(yaw)),h=gaze.cross(side);
    V snout=end+gaze*9.1f;
    almond(end-gaze*4.2f,snout,5.32f,4.31f,side,Orchid,.21f,8);
    almond(end-h*3.15f,snout-h*2.65f,3.14f,1.6f,side,Scale,-.63f,7);
    V tongue=snout+gaze*(4.43f+1.1f*beat)-h*2.54f;
    stroke(snout-h*1.14f,tongue,1.27f,Red,6.2f,.47f);
    for(int k=-1;k<=1;k+=2){
      V eyePos=end+gaze*3.72f+side*float(k)*4.19f+h*.93f;
      stroke(eyePos+gaze*3.f,eyePos-gaze*2.51f+h*1.22f,2.41f,Amethyst,6.14f,.48f);
      stroke(tongue,tongue+gaze*3.2f+side*(k*2.03f),.87f,Hair,6.36f,.19f);
    }
  }
}
static void viperMask(const Enemy& e,V root,V f,float focus){
  V r=turn(f);
  f=incline(f,.25f+focus*.13f);
  V h=f.cross(r);
  auto q=[&](float x,float y=0,float z=0){return root+f*x+r*y+h*z;};
  const Slice head[]={{0,1,1},{.17f,8.1f,9.74f},{.46f,12.f,12.28f},{.73f,12.34f,11.62f},{.88f,8.41f,8.41f},{1,.38f,.38f}};
  loft(q(2,0,-13.44f),q(-2,0,15.5f),r,Shadow,head,12);
  V brow=q(12.61f,0,3.33f),beak=q(15.21f,0,-4.66f);
  for(int s=-1;s<=1;s+=2){
    V rim=q(4,13.13f*s,6.52f);
    V point=q(13.21f,3.67f*s,-11.73f);
    V temple=q(10.47f,10.37f*s,1.92f);
    tri(q(2,s*13.71f,-6.23f),temple,point,Bronze,3.72f);
    tri(rim,q(2,13.71f*s,-6.23f),temple,Gold,6.23f);
    stroke(temple,point,2.4f,Pearl,6.86f,.21f);
    V corner=q(13.92f,s*1.56f,1.43f),tip=q(9.95f,s*11.21f,4.11f);
    gem(q(10.23f,6.15f*s,1.78f),5.62f,3.72f,3.63f,r,Black,7);
    tri(corner,tip,q(13.37f,s*6.27f,.13f),Amethyst,4.1f);
    stroke(corner+f*1.32f,tip+f*1.6f,2.24f,Amethyst,6.62f,.52f);
    tri(brow,beak,q(12.35f,2.12f*s,-1),Gold,s==1?3.31f:6.41f);
    V crest=q(12.11f,0,11.93f);
    quad(brow,rim,q(3,s*10.63f,11.54f),crest,Bronze,s==1?5.54f:3.68f);
    stroke(brow+f*1.84f,rim+f*3.f,2.64f,Gold,6.5f,.61f);
    for(int j=0;j<3;j++){
      V a=q(9-2.f*j,s*(2.88f+j*4.f),7.1f-j*.76f);
      V b=a+f*5.f+h*8.63f+r*(3.f*s);
      V top=a+f*(13.83f-j*4.12f)+r*s*(3.92f+5.73f*j)+h*(26.64f-6.1f*j);
      tri(a-r*3.72f,b,top,Gold,5.36f);
      tri(a+r*3.72f,b,top,DarkGold,3.16f);
      stroke(b,top,2.02f,Gold,6.92f,.21f);
    }
    V ear=q(1,s*12.61f,0);
    gem(ear,3.f,3.26f,3.96f,r,Gold);
    V drop=q(1+1.37f*cosf(e.time*4+s),s*14.71f,-12.45f+e.breathe);
    band(ear,drop,1.15f,.94f,Gold,r);
    gem(drop,2.45f,2.6f,4.41f,r,Amethyst);
  }
  gem(q(13.41f,0,9.83f),3.17f,2.61f,4.42f,r,Amethyst);
  anchor(0,root);
}

static void oracle(const Enemy& e){
  float t=e.time,run=e.run,sideStep=sinf(t*2.4f+e.seed)+run*1.25f*sinf(e.gait*tau);
  float wind=e.load,shoot=e.press;
  V f=e.f,r=e.r;
  V hip=r*2.88f*sideStep-f*2.87f+up*(54.23f+wind*6.75f-shoot*3.84f+1.53f*e.breathe);
  V clavicle=hip+up*(35.73f-shoot*5.5f)+f*(3.45f-wind*6.48f+shoot*13.32f-e.stagger*6.55f)-r*(sideStep*4.84f);
  V skull=clavicle+up*(21.42f+1.1f*e.breathe)+f*(3.71f+shoot*6.36f);
  V face=vec(e.angle-.31f-.14f*sideStep+.58f*wind-.89f*shoot),side=turn(face);
  coil(e,hip);
  // Articulated hip scales and sashes. The folds meet in a single bronze clasp.
  for(int s=-1;s<=1;s+=2){
    for(int j=0;j<3;j++){
      V a=hip+side*s*(9.f+3.54f*j)+face*6.81f;
      V windward=a-face*(34+5.f*j)+side*s*13.46f+up*(5.f+2.f*j+3.17f*cosf(t*5+j));
      V tail=a-f*(51.32f+run*21.f+8.36f*j)+r*(s*(18.39f+3.12f*j)+8.27f*sinf(t*3.f-j))
        +up*(12.7f*sinf(t*4.f+j*1.3f)-17.46f+11.39f*j+wind*13.41f);
      clothStrip(a,windward,tail,up,6.72f,1.f,j==1?Orchid:Scale,3.24f,s==1?Bronze:Orchid);
    }
  }
  const Slice torso[]={{-.11f,14,12.45f},{0,15.33f,13.61f},{.27f,10.37f,8.95f},{.53f,11.61f,10.33f},{.78f,16.8f,12.12f},{.97f,17.37f,10.86f},{1.19f,7.71f,6.83f}};
  loft(hip,clavicle,side,Iron,torso,12);
  V spine=(clavicle-hip).unit();
  for(int i=0;i<5;i++){
    V p=hip+spine*(i*6.37f);
    float radius=12.12f+.74f*sq(float(i)-2);
    band(p-spine*2.57f,p+spine*2.13f,radius+.26f,radius-.14f,i%2==0?Bronze:Gold,side,.91f,.26f,12);
  }
  gem(hip+face*13,6.32f,4.88f,8.82f,side,Gold);
  gem(hip+face*17.4f,3.63f,2.82f,6.18f,side,Orchid);
  band(clavicle,skull,6.67f,6.73f,Iron,side);
  for(int k=0;k<2;k++){
    float sign=k==0?1.f:-1.f;
    V u=side*sign;
    V p=clavicle+face*9-up*4;
    almond(p-u,p+u*17.38f,8.94f,7.91f,up,Gold,.38f);
    V root=clavicle+u*16;
    V palm=root+u*11+f*(k?16.4f:32.f)-up*(k?27.44f:8.3f+2.13f*e.breathe);
    palm=mix(palm,clavicle+u*21.83f+f*32.21f+up*(k?2.24f:32.05f),wind);
    palm=mix(palm,clavicle+(k?-f*26.63f+u*36.f:f*48.31f+u*12.f)-up*2.64f,shoot);
    V elbow=twoJoint(root,palm,u*.8f-up*.82f-f*.5f,22.46f,23.12f);
    V v=(palm-elbow).unit();
    almond(root+up*5,elbow-up*2.96f,6.91f,6.54f,f,Iron,.07f);
    gem(elbow,5.52f,5.21f,5.82f,r,Iron);
    almond(elbow-v*6.34f,palm+v*2.f,6.14f,5.4f,u,Iron);
    plate(root+up*7-u*4,root+u*8-up*4,f,10.68f,10.77f,Gold,Bronze);
    band(elbow+v*5,palm-v*2,6.47f,4.16f,Bronze,side);
    for(int j=0;j<3;j++){
      V b=elbow+v*(6.f+j*6.28f);
      band(b,b+v*2.45f,7.58f-j,7.56f-j,Gold,r,1,.57f,8);
    }
    gem(palm,5.37f,4.78f,5.71f,r,Gold);
    V tip=k?-up:f;
    for(int i=-2;i<=2;i++){
      V finger=palm+r*i*2.f;
      V nail=finger+tip*(12.3f-abs(i)*2.f)+r*i*1.93f+up*3.f;
      taper(finger,finger+tip*7.f,nail,1.69f,.23f,Bronze,r,4,.74f);
    }
    anchor(1+k,palm);
    if(k==0){
      V center=palm+up*(18.32f+1.65f*cosf(t*5.14f))+f*(7.4f+wind*5.f);
      center=mix(center,palm+f*18,shoot);
      anchor(5,center);
      float size=hi(1-ramp(e.wind,.92f,1),ramp(e.end,.21f,.83f));
      if(size>.01f){
        float rad=size*(7.5f+3.7f*wind);
        V last=center;
        for(int j=0;j<=6;j++){
          V node=center+vec(1.88f*t+tau*j/6.f)*rad;
          if(j){
            tri(last,node,center+up*1.88f*rad,Amethyst,1.51f+j%4);
            tri(last,node,center-up*1.31f*rad,Amethyst,.65f+j%4);
            stroke(last,node,1.72f,Amethyst,7.83f,.73f);
          }
          last=node;
        }
        stroke(center+eye*(rad*1.1f)+up*rad*.63f,center+eye*(rad*1.1f)-up*rad*.65f,rad*.44f,Amethyst,7.31f,.34f);
      }
    }
  }
  gem(clavicle+face*15.f,4.81f,4.33f,6.62f,side,DarkGold);
  gem(clavicle+face*18.5f,2.87f,2.27f,4.05f,side,Amethyst);
  snakeHair(e,skull,f,wind);
  viperMask(e,skull,f,wind);
}
