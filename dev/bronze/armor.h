#pragma once
#include "choreography.h"

static void greaves(const Pose& s,int i){
  const V hip=s.leg[i],knee=s.knee[i],foot=s.foot[i],dir=s.tip[i];
  const V lateral=up.cross(dir).unit(),sole=dir.cross(lateral),u=(knee-foot).unit();
  const V f=lateral.cross(u).unit();
  V upper=(knee-hip).unit(),out=s.hipAxis*(i==0?1.f:-1.f);
  const Slice quad[]={{-.06f,4,6},{.11f,10.1f,10.4f},{.35f,10.7f,10.f,.7f},
    {.54f,9.6f,8.95f,1.45f,0,.4f},{.83f,7.3f,7.f,.54f,0,-.45f},{1,5.4f,6.2f,0,0,-1.f}};
  loft(hip,knee,f,Skin,quad,11);
  almond(hip+out*4+f*3+upper*6,knee+out*3+f*4-upper*3,5.3f,5.6f,f,Skin,.3f);
  stroke(hip+out*7+f*6+upper*15,knee+out*4+f*5,1.55f,Leather,2);
  sphere(knee,6.9f,Skin);
  // A raised knee cup flows into the central gilt arris of the shin.
  const Slice shin[]={{-.08f,4.4f,4.5f},{.06f,5.6f,5.1f},{.23f,4.7f,4.25f},
    {.49f,6.4f,5.1f,-.45f},{.74f,8.4f,7.0f,-1},{.94f,7.8f,7},{1.09f,7,6.3f,.4f},{1.1f,.3f,.3f}};
  loft(foot,knee,f,Iron,shin,10,.55f);
  V cap=foot+(knee-foot)*.88f;
  band(cap-u*1.8f,cap+u*1.4f,8.54f,8.5f,Gold,f,.94f,0,10);
  band(foot+u,foot+u*4,5.6f,5.7f,Gold,f,.99f,0,10);
  band(foot+u*5,foot+u*6,5.26f,5.12f,DarkGold,f,.97f);
  V top=knee+f*9+u*6,base=foot+f*5.5f,mid=knee+f*9.7f-u*4;
  for(int side=-1;side<=1;side+=2){
    V rim=cap+f*5.3f+lateral*(side*6.5f);
    tri(top,rim,mid,Gold,side==1?6.5f:3.8f);
    tri(mid,rim,base,DarkGold,side==1?4.8f:2.1f);
    stroke(top,rim,1.4f,SoftGold,5.4f,.59f);
    stroke(rim,foot+f*4+lateral*(side*3),1.6f,Gold,6.0f,.29f);
  }
  stroke(mid,base,1.43f,SoftGold,6,.44f);
  // Open-toed sandal, toe guard, stacked leather binding.
  V toe=foot+dir*14-sole*3;
  almond(foot-dir*6-sole*1.5f,toe+dir*2,5.1f,3.91f,lateral,Leather,-1);
  almond(foot-dir*7-sole*4.9f,toe+dir*3-sole*1.8f,5.4f,1.5f,lateral,Black);
  almond(foot+dir*4-sole*2,toe+dir*3,4.8f,2.54f,lateral,Skin,0);
  band(foot+dir*6-sole*2,foot+dir*10-sole*2.15f,5.1f,5.4f,DarkGold,lateral,.61f);
  stroke(foot+dir*6+sole*1.4f-lateral*4,foot+dir*10+sole*1.4f+lateral*4,1.7f,Gold,6.5f,.64f);
}
static void body(const Pose& s){
  V a=s.hips,b=s.chest,c=s.neck,f=s.front,r=s.right,u=s.down;
  const Slice form[]={{-.25f,8.f,6.f,0,0,-1},{-.1f,13,10},{.05f,12,9},{.27f,10.8f,8.45f,0,0,-.76f},
     {.63f,16,10.8f,0,0,-.3f},{.94f,20,11.9f},{1.17f,19,10.72f},{1.35f,8.3f,7.2f,0,0,-.5f}};
  loft(a,b,r,Skin,form,13);
  almond(c-u*11,s.head,8.25f,7,r,Skin,-1.f);
  // Pectorals and the rib cage.
  for(int sign=-1;sign<=1;sign+=2){
    V side=r*sign;
    V neck=c-u*6,deltoid=b+u*4+side*17;
    almond(neck,deltoid,7.3f,6.5f,u,Skin,-.3f);
    V clav=b+f*8+side*1.2f-u*2;
    almond(clav-side*2,clav+side*17+u*3-f*2,6.9f,6.9f,u,Skin,-.14f,9);
    almond(b+u*3+side*14-f*7,a+side*7-f*3,7.5f,6.3f,f,Skin,-.4f);
    stroke(clav-u*3+f*5,clav+side*13+f*3-u*2.2f,2,Leather,1.5f);
    for(int j=0;j<3;j++){
      V v=b+f*(10.2f-j*.9f)+side*(4-j*.3f)-u*(8.65f+5.8f*j);
      almond(v-side*4.1f-u*.3f,v+side*5.45f+u*.45f,4.3f-j*.25f,3.4f,u,Skin,-.85f,7);
      stroke(v+f*2+u*2,v+f*3+side*4+u*2,1.f,Skin,6.3f);
    }
  }
  // Pteruges: separate overlapping hide strips with a rivet and gold tip.
  gem(a-up*3,15,12,10,s.hipAxis,Cloth);
  const int count=14;
  V forward=s.hipAxis.cross(up);
  for(int j=0;j<count;j++){
    float phi=j*tau/count,noise=cosf(phi*3+s.pace*tau)*s.speed;
    V ray=forward*cosf(phi)+s.hipAxis*sinf(phi),e=turn(ray);
    float slot=abs(sinf(phi)),length=22-slot*4+3*cosf(j*3.4f);
    V q=a+up*3+ray*13;
    V base=a-up*(length-6)+ray*(21.f+3.5f*slot+noise*3)-s.look*(s.speed*4+s.dash*9);
    int leg=(sinf(phi)>=0?0:1);
    float kd=(s.knee[leg]-a).dot(ray);
    if(kd>17)base=base+up*((kd-17)*.44f)+ray*((kd-17)*.33f);
    V tip=base-up*5+ray*2.f,spine=base+ray*1.6f;
    float width=4.85f;
    for(int side=-1;side<=1;side+=2){
      V t=base+e*(side*width);
      quad(q+e*(side*3.2f),t,spine,q+ray,Cloth,side==1?3.1f:4.4f);
      tri(t,spine,tip,Iron,side==1?1.52f:3.3f);
      stroke(t+ray*.4f,tip+ray*.48f,1.62f,Gold,5.7f,.76f);
      if(!(j%3))stroke(q+e*(side*2.7f)+ray,base+e*(side*4.47f)+ray,1.f,Gold,4.3f,.75f);
    }
    if(j%2==0)stroke(spine-up*1.8f+ray*.53f,q+ray*1.8f,2.75f,Gold,4.66f);
    sphere(mix(base,q,.24f)+ray*1.5f,1.06f,Gold);
  }
  V belt=a+up*3;
  band(belt-up*3,belt+up*5,16.6f,14.75f,Leather,s.hipAxis,.945f,-.53f,14);
  for(int i=0;i<2;i++){
    float h=-3+i*7,w=16.94f-1.24f*i;
    band(belt+up*h,belt+up*(h+1.6f),w,w-.2f,DarkGold,s.hipAxis,.956f,0,14);
  }
  for(int i=0;i<12;i++){
    V p=forward*cosf(i*pi/6)+s.hipAxis*sinf(i*pi/6);
    sphere(belt+p*15.6f+up,1.53f,Gold);
  }
  V seal=belt+forward*16.1f+up;
  almond(seal-forward*3,seal+forward*3.2f,6.7f,6.5f,up,Gold,.17f,12);
  almond(seal+forward*2,seal+forward*4.3f,4.65f,4.65f,up,DarkGold,0);
  V o=seal+forward*4.45f;
  for(int i=0;i<8;i++){
    V p=up*cosf(i*pi/4)+s.hipAxis*sinf(i*pi/4);
    stroke(o,o+p*(i%2?3.1f:4.5f),1.95f,SoftGold,6);
  }
}
static void gauntlet(const Pose& s,int i){
  V k=s.arm[i],q=s.elbow[i],p=s.hand[i],r=s.right*(i==0?1.f:-1.f);
  V u=(q-k).unit(),w=(p-q).unit(),b=r.plane(u).unit(),f=s.front;
  // Anatomical volumes share joints. The elbow stays on the outside of the chain.
  sphere(k,8.82f,Skin);
  almond(k-u*3,q+u,8.5f,7.43f,b,Skin,-.32f);
  almond(k+u*3+s.front*3,q-u*2+s.front*2,6.5f,5.44f,b,Skin,.37f);
  almond(k+u*6-f*4,q+u*2-f*2,5.38f,4.33f,b,Skin,-.46f);
  sphere(q,5.7f,Skin);
  almond(q-w*3.4f,p+w*1.5f,6.9f,6.23f,up,Skin,-.06f);
  band(k+u*6,k+u*8.3f,9.22f,9.15f,DarkGold,r,1);
  if(i==0){
    // Domed shoulder with overlapping bronze lames and ridge.
    V top=k+up*11+f*.6f;
    V n=(up-u*.42f-r*.15f).unit();
    V end=k+r*4-up*4;
    const Slice plates[]={{0,12.55f,12.5f},{.18f,12.92f,12.95f},{.53f,11.64f,11.8f},{.82f,9.76f,10},{1,1.2f,1.2f}};
    loft(end,top,f,Gold,plates,13,.28f);
    band(end-n*1,end+n*1.7f,13,13.38f,Black,f,1,0,12);
    band(end+n*.67f,end+n*2.4f,13.45f,13.42f,SoftGold,f,1,.13f,12);
    band(end+n*3,end+n*4.7f,13.12f,13.16f,DarkGold,f,1,0,12);
    for(int j=0;j<10;j++){
      V rad=r*cosf(tau*j/10)+f*sinf(tau*j/10);
      sphere(end+n*4.1f+rad*12.87f,.94f,Gold);
      stroke(end+n*6.4f+rad*12.1f,top+rad*6.1f,1.3f,SoftGold,5.8f);
    }
  }
  const Slice couter[]={{0,8.38f,8.25f},{.23f,7.6f,7.1f},{.73f,5.23f,5.41f},{1,5.34f,5.2f}};
  loft(q+w*4,p-w*3,r,Gold,couter,10,.54f);
  band(q+w*3,q+w*5,8.45f,8.5f,SoftGold);
  band(q+w*5,q+w*6,8.31f,8.09f,Leather);
  band(p-w*5,p-w*2.9f,5.72f,6.12f,DarkGold);
  band(p-w*3.3f,p-w*2.1f,6.19f,6.22f,Gold);
  V axis=(r+f*.37f).plane(w).unit();
  stroke(q+w*4.1f+axis*9.2f,p-w+axis*5.49f,2.1f,SoftGold,6.6f);
  almond(p-w*4,p+w*4,5.5f,5.2f,w.cross(eye),Leather,0);
  V grip=s.kind==1?s.flat:s.weapon;
  if(i==1&&s.kind!=1)grip=r;
  V back=eye.plane(grip).unit();
  for(int j=0;j<4;j++){
    V base=p+grip*((j-1.5f)*2.14f)+back*2.4f;
    V edge=back.cross(grip).unit();
    V reach=(s.toss>0&&i==0?w*(s.toss*6):V{});
    almond(base-edge*3,base+edge*4+reach,1.45f,2.3f,grip,Skin,.48f,6);
  }
  almond(p-w*2+back*2,p+grip*5+back*3,2.3f,2.7f,w,Skin,0,6);
}
