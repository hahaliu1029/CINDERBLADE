#pragma once
#include "warden.h"
// A tripod of independently scanning heads. The cheek, jaw hinge, canines
// and throat stay in the local space of each head as it snarls and bites.
struct Pack{
  bool pup;
  bool fire;
  Mat hide,fleece,scar,heat,white,mane;
  Pack(const Enemy& e):
    pup(e.species==8),fire(e.phase>.5f&&!pup),
    hide(pup?Moss:Basalt),fleece(pup?Teal:fire?Magmen:Basalt),
    scar(pup?Ocean:fire?Fire:Magmen),heat(pup?Aura:Fire),white(pup?EyeSea:Glow),mane(pup?Teal:fire?Magmen:Basalt){}
};
static void notchFur(V base,V crown,V tip,V edge,float span,const Pack& col,float light=1.f){
  V n=edge*span;
  V k=mix(crown,tip,.32f);
  V path=(tip-base).unit();
  V body=base+path*span*1.3f;
  V low=body-(crown-body)*.54f;
  tri(base-n,low,tip,col.mane,light*.25f);
  tri(base+n,low,tip,col.mane,light*.68f);
  tri(base-n,low,base+n,col.hide,light*.85f);
  tri(base-n,crown,tip,col.mane,light+.5f);
  tri(base+n,crown,tip,col.mane,light+2.7f);
  tri(base+n,base-n,crown,col.hide,light*.44f);
  tri(base-n,base+n,tip,Black);
  stroke(crown,k+(tip-k)*.72f,span*.39f,col.scar,light+3.88f,.03f);
}
static void wolfHead(V root,float yaw,float tilt,float open,float t,float scale,int id,const Pack& coat){
  V f=incline(vec(yaw),tilt),r=turn(vec(yaw)),h=f.cross(r);
  auto at=[&](float x,float y,float z){return root+(f*x+r*y+h*z)*scale;};
  const Mat mantle=coat.hide,cheek=coat.fleece;
  const Slice crown[]={{-.12f,1,1},{0,13.27f*scale,11.94f*scale},{.31f,15.75f*scale,16.15f*scale},{.59f,13.89f*scale,12.48f*scale},{.79f,10.72f*scale,9.27f*scale},{1.f,8.54f*scale,7.12f*scale},{1.08f,3.44f*scale,2.39f*scale}};
  loft(at(-13,0,1),at(23.7f,0,-3),r,mantle,crown,14,.45f);
  // Bridge of the muzzle and the three sharp planes of a wet black nose.
  almond(at(4,0,8.2f),at(25.64f,0,-.87f),6.88f*scale,4.83f*scale,r,cheek,-.24f,9);
  V nose=at(24.7f,0,-2.46f);
  almond(nose-r*7*scale,nose+r*7*scale,4.69f*scale,4.76f*scale,h,Slate,-2.44f,8);
  stroke(at(26.32f,-3.84f,1.78f),at(26.32f,3.84f,1.78f),2.19f*scale,Iron,6.15f,.37f);
  // The lower jaw rotates about a hinge rather than stretching vertically.
  float a=.115f+.67f*open;
  V hinge=at(1,0,-7.1f);
  V jaw=f*cosf(a)-h*sinf(a),rise=jaw.cross(r);
  auto bite=[&](float x,float y,float z){return hinge+(jaw*x+r*y+rise*z)*scale;};
  V chin=bite(22,0,-3.2f);
  almond(bite(-5,0,-1.5f),bite(25,0,-3.45f),9.86f*scale,5.32f*scale,r,mantle,.12f,10);
  V throat=mix(at(15,0,-8.2f),bite(14,0,.44f),.5f);
  almond(hinge,throat+f*9.54f*scale,8.74f*scale,(3.11f+open*6.28f)*scale,r,coat.heat,-.55f);
  almond(bite(3,0,0),bite(21,0,.48f),7.42f*scale,2.63f*scale,r,coat.heat,2.2f);
  anchor(id,at(10,0,6));
  anchor(6+id,mix(nose,chin,.52f));
  for(int s=-1;s<=1;s+=2){
    float v=float(s);
    V ear=at(-1,11.7f*v,11.28f);
    V earTip=at(-13.78f-2.51f*sinf(t),18.47f*v,24.85f+1.48f*cosf(t*.62f+s));
    V front=at(6.22f,9.34f*v,10.74f),outside=at(-6.25f,16.79f*v,4.25f);
    V inner=at(-4.12f,12.33f*v,11.63f);
    tri(front,earTip,inner,cheek,4.37f);
    tri(earTip,inner,outside,mantle,1.28f);
    tri(front,earTip,outside,Black);
    tri(ear,earTip,outside,cheek,2.59f);
    stroke(front+f*.39f,earTip,2.84f*scale,coat.scar,6.3f);
    stroke(outside,earTip,2.2f*scale,Iron,4.95f);
    // Angular amber eyes, receding cheeks.
    V eyePos=at(11.9f,10.76f*v,3.33f);
    gem(eyePos,4.88f*scale,4.11f*scale,4.41f*scale,r,Black,7);
    V q=at(12.84f,12.2f*v,5.11f);
    V browA=at(16.58f,6.73f*v,5.73f),browB=at(4.41f,15.84f*v,11.28f);
    almond(browA,browB,4.28f*scale,3.7f*scale,h,mantle,.16f,7);
    V innerEye=at(16.8f,8.96f*v,3.02f),edgeEye=at(10.52f,15.22f*v,7.05f);
    tri(innerEye,edgeEye,q-h*2.56f*scale,coat.heat,5.31f);
    V lid=innerEye+(f*1.23f+r*v*1.54f+h)*scale,tail=edgeEye+(f*.94f+r*v*1.38f+h*.52f)*scale;
    stroke(lid,tail,5.58f*scale,coat.heat,2.81f,.11f);
    stroke(lid+h*.15f+f*.45f,tail+r*.45f*v,2.87f*scale,coat.white,5.44f,.43f);
    stroke(browA+h*2.48f,browB+h*2.4f,1.74f,coat.scar,5.46f);
    stroke(at(9.44f,13.9f*v,1.74f),at(1.41f,15.26f*v,-4.85f),2.65f*scale,coat.scar,4.81f);
    stroke(at(28.3f,1.62f*v,-2.52f),at(27.26f,5.47f*v,-.96f),2.18f,Black);
    almond(at(7.23f,10.3f*v,-5),at(24.26f,5.33f*v,-7.4f),5.77f*scale,4.24f*scale,h,cheek,-.57f);
    stroke(at(10.13f,13.05f*v,-6.35f),at(21.12f,9.36f*v,-8.41f),2.51f*scale,coat.scar,5.1f);
    for(int k=0;k<4;k++){
      float x=11.3f+3.63f*k,y=v*(11.57f-1.2f*k);
      V base=at(x,y,-8.45f);
      float length=k==2?10.63f:k==1?5.52f:4.f;
      taper(base,base+(f-h*2.87f)*scale,at(x-1.12f,y*.92f,-7.7f-length),scale*(k==2?2.61f:1.62f),0,Ivory,r,3,1.7f);
      if(k&1){
        V tooth=bite(x-2.13f,y*.86f,-1.87f);
        taper(tooth,tooth+rise*3, tooth+rise*6.31f*scale+f*1.46f,scale*1.72f,0,Ivory,r,3,1.74f);
      }
    }
    for(int k=0;k<4;k++){
      V base=at(4-2.15f*k,v*(12.9f-k*.66f),5.4f-k*5.27f);
      V back=base-f*10*scale+r*(6.93f*v*scale);
      V tip=base-f*(20+2.1f*k)*scale+r*(8.2f*v*scale)+h*(8.f-6*k)*scale;
      notchFur(base,back,tip,h,5.4f*scale,coat,1.74f-.4f*k);
    }
  }
  for(int j=-1;j<=1;j++){
    V start=at(7-3*abs(j),j*7.24f,12);
    notchFur(start,at(-3,j*7.02f,19),at(-25.f,j*9.28f,24-6*abs(j)),r,5.47f*scale,coat,j==0?2.f:.9f);
  }
  if(id==0){
    V seat=at(7,0,11.7f);
    tri(at(4,-3.4f,15.14f),at(4,3.4f,15.14f),at(13,0,8),coat.pup?Aura:Bronze,5.32f);
    stroke(seat+h*4.f,at(12.44f,0,9.2f),2.71f,coat.white,5.42f);
  }
}

static void dogLeg(const Enemy& e,const Pack& p,V root,int i,float crouch,float arc,float reach,float hang){
  // Walk and trot. Opposite pairs share the same stance interval. The legs
  // keep each planted foot at a stable world coordinate during that interval.
  bool fore=i<2;
  V f=e.f,r=e.r;
  float sign=(i%2?1:-1);
  float t=wrap(e.gait+(fore?.0f:.48f)+(i%2?.5f:0.f));
  float a=sat((t-.425f)/.575f);
  float x=t<.425f?.2125f-t:mix(-.2125f,.2125f,sstep(a))-.07f*sinf(tau*a);
  float z=sinf(pi*a)*(1+.44f*cosf(pi*a)),stride=p.pup?195.f:151.f;
  float forward=(fore?51.f:-48.f)+sign*(fore?6.23f:-7.67f);
  float width=fore?31.6f:18.64f;
  V still=f*(forward+(fore?9.f:-4.f)*crouch)+r*(sign*(width+6.f*crouch));
  V trot=e.move*(x*stride)+f*(fore?39.f:-43.f)+r*sign*(width-7.7f)+up*z*(fore?17.f:22.f);
  V foot=mix(still,trot,e.run);
  float step=sinf(tau*(e.gait*1.f+(i%2?.5f:0)));
  if(arc>0){
    V extended=fore?f*(79+sign*7)+r*(sign*23)+up*(31.f+reach*26.f):f*(-89+sign*6)+r*sign*18+up*(19.f+hang*14.f);
    if(params[19]>0){
      // Push back from the forepaws. Tuck the wrists and sweep the rear
      // paws back, then open the stance for contact in reverse order.
      float u=sat((params[19]-.155f)/.706f);
      float tuck=ramp(u,.04f,.55f);
      extended=fore?f*(69.f-33.f*tuck+sign*5)+r*(sign*24)+up*(19.f+24.f*tuck):
        -f*(38.f+37.f*tuck+sign*7)+r*(sign*21)+up*(41.f-27.f*tuck);
    }
    foot=mix(foot,extended,arc);
  }
  float gallop=p.pup?e.dash*.44f:e.dash;
  if(gallop>0){
    V sprint=fore?f*(51+step*34)+r*(sign*17)+up*(13*(1.f+cosf(tau*t))):f*(-59+step*37)+r*(sign*19)+up*(15*(1.f+cosf(tau*t)));
    foot=mix(foot,sprint,gallop);
  }
  float mass=p.pup?.76f:fore?1.2f:.94f;
  V ankle=foot-f*5+up*10.41f;
  V wrist=mix(ankle-f*(fore?2.3f:13.f)+up*(fore?4.54f:16.f),ankle+f*(fore?-10.f:16.f)+up*5,arc);
  V joint=twoJoint(root,wrist,(fore?-1.f:1.f)*f+r*sign*.36f+up*.15f,fore?33.31f:30.6f,fore?30.32f:26.34f);
  if(fore){
    almond(root+up*10.83f,joint-up*6.51f,13.63f*mass,13.14f*mass,r,p.hide,.5f,10);
    almond(root+f*5.54f,joint+r*3.f*sign+f*5.46f,8.f*mass,10.53f*mass,r,p.fleece,-.44f);
    V flare=(r*(sign*.71f)+f*.67f)*mass;
    stroke(root+flare*13.f, mix(root,joint,.63f)+flare*15.2f,3.13f,p.heat,3.03f,.42f);
    stroke(mix(root,joint,.64f)+flare*15.2f, joint+flare*8.56f,2.57f,p.scar,5.46f);
  }else{
    almond(root+up*15.27f,joint-up*5.32f,17.17f*mass,15.42f*mass,r,p.hide,.19f,10);
    almond(root+r*sign*6.66f,joint+r*sign*3.27f,12.52f*mass,13.36f*mass,r,p.fleece,-1.17f);
    stroke(root+r*(sign*17),mix(root,joint,.61f)+r*(sign*15)+f*8.45f,2.57f,p.scar,5.62f,.13f);
  }
  const Slice leg[]={{-.08f,6.97f*mass,7.66f*mass},{.19f,10.06f*mass,10.53f*mass},{.64f,7.42f*mass,7.51f*mass},{1.07f,6.52f*mass,6.65f*mass}};
  loft(joint,wrist,r,p.hide,leg,9);
  almond(joint+(fore?-f:f)*4.54f,mix(joint,wrist,.81f),8.6f*mass,8.23f*mass,r,p.fleece,-.13f);
  stroke(joint+r*mass*(sign*7.83f),mix(joint,wrist,.64f)+r*mass*(sign*9.13f),3.46f,p.scar,5.1f,.22f);
  if(!fore){
    notchFur(joint-f*4.f,mix(joint,wrist,.66f)-f*7.f,wrist-f*7.f+up,r,5.21f,p,.16f);
    band(wrist,ankle,6.98f*mass,5.7f*mass,p.hide,r,1,.38f,8);
  }
  if(fore){
    // Raised dewclaw and a thin hot fracture across the forearm.
    V shin=mix(joint,wrist,.42f)+f*10.42f*mass;
    V crack=mix(joint,wrist,.63f)+f*8.97f*mass+r*sign*4.42f;
    stroke(shin,crack,3.35f,p.scar,6.66f,.62f);
    stroke(crack,wrist+f*7.f,2.4f,p.heat,3.43f);
    V dew=wrist-f*2.56f-r*sign*7.83f;
    taper(dew,dew-f*6.74f-r*sign*1.42f,dew-f*4.f-up*7.56f,3.63f,0,p.pup?Aura:Hoof,r,4,.62f);
  }
  V wristbone=fore?wrist:ankle;
  gem(wristbone,7.54f*mass,8.41f*mass,7.23f,f,p.fleece,8);
  gem(foot+up*8,11.35f*mass,11.1f*mass,9.55f,f,p.hide,10);
  for(int k=-1;k<=1;k++){
    V toe=foot+(f*(9.f-abs(k)*2.17f)+r*(k*6.45f))*mass+up*5.28f;
    almond(toe-f*9.f,toe+f*6.32f,4.97f*mass,5.92f,r,p.fleece,.18f);
    taper(toe+f*2.f+up*1.83f,toe+f*8.f+up*1.72f,toe+f*10.28f-up*4.78f,3.04f*mass,0,p.pup?Aura:Hoof,r,4,1.34f);
  }
  anchor(fore?3+i:7+i,foot);
}
static void collar(V a,V b,V dir,float mass,bool ally){
  V f=(b-a).unit(),r=dir.plane(f).unit(),h=f.cross(r);
  V mid=mix(a,b,.26f);
  V bottom=mid-f*mass*7.3f,top=mid+f*mass*7.3f;
  float rad=(ally?24.08f:27.13f)*mass;
  band(bottom-f*1.86f,top+f*1.69f,rad*.96f,rad*.96f,Black,r,1,0,14);
  band(bottom,top,rad,rad,ally?Moss:SoftGold,r,1,1.19f,14);
  for(int j=-1;j<=1;j+=2){
    V at=mid+f*(j*5*mass);
    band(at-f*1.81f,at+f*1.89f,rad+1,rad+1,ally?Aura:Gold,r,1,1.8f,14);
  }
  // An unbroken band of intaglio keys follows every neck bone. The smaller
  // spectral familiar has studs instead, so it is legible at shoulder height.
  if(!ally){
    const V* loop=wheel(14);
    const float pattern[][2]={{0,0},{.80f,0},{.80f,.72f},{.39f,.72f},{.39f,.46f},{.59f,.46f},{.59f,.25f},{.18f,.25f},{.18f,1},{1,1}};
    for(int k=0;k<14;k++){
      V start=(r*loop[k].x+h*loop[k].y)*(rad+1.83f);
      V end=(r*loop[k+1].x+h*loop[k+1].y)*(rad+1.83f);
      auto at=[&](float x,float y){return mid+mix(start,end,x)+f*((y-.5f)*mass*7.51f);};
      float light=sat(.7f+loop[k].x*.51f+loop[k].y*.37f);
      V a0=start*(.65f/rad),a1=end*(.65f/rad);
      quad(at(0,0)-a0,at(1,0)-a1,at(1,1)-a1,at(0,1)-a0,Gold,2.51f+2.63f*light);
      for(int i=-1;i<2;i+=2){
        float h=.5f+i*.641f;
        quad(at(0,h-.118f),at(1,h-.118f),at(1,h+.118f),at(0,h+.118f),SoftGold,3.12f+2.32f*light);
        stroke(at(0,h+.13f)+eye*.5f,at(1,h+.13f)+eye*.5f,1.59f,Pearl,4.05f+2.68f*light,.73f);
      }
      for(int i=1;i<10;i++){
        float x=pattern[i-1][0],y=pattern[i-1][1];
        float u=pattern[i][0],v=pattern[i][1];
        if(x==u)quad(at(x-.059f,y),at(x+.059f,y),at(u+.059f,v),at(u-.059f,v),DarkGold,.81f);
        else quad(at(x,y-.126f),at(x,y+.126f),at(u,v+.126f),at(u,v-.126f),DarkGold,.81f);
      }
    }
    return;
  }
  for(int k=0;k<10;k++){
    V d=r*cosf(tau*k*.1f)+h*sinf(tau*k*.1f),v=f.cross(d);
    V spot=mid+d*rad;
    quad(spot+f*3.53f,spot-v*4.44f,spot-f*3.53f,spot+v*4.44f,DarkGold,1.37f);
    tri(spot+f*2.46f,spot-v*3.27f,spot+d*4.36f,ally?Aura:SoftGold,5.91f);
    tri(spot-f*2.46f,spot-v*3.27f,spot+d*4.36f,ally?Ocean:Gold,3.14f);
    tri(spot-f*2.46f,spot+v*3.27f,spot+d*4.36f,ally?EyeSea:Gold,4.53f);
    tri(spot+f*2.46f,spot+v*3.27f,spot+d*4.36f,ally?Aura:Gold,5.63f);
  }
}

static void cerberus(const Enemy& e){
  const Pack p(e);
  V f=e.f,r=e.r;
  float t=e.time,scan=t*2.32f+e.seed*.72f,run=e.run;
  float swing=sinf(e.gait*tau),pace=cosf(e.gait*tau*2.f+.52f);
  // Animation 18 is only set on the captured last living pose. Let the
  // forelegs fold before the chest, then throw the snout up against the chain.
  const float free=p.pup?0.f:params[18],bow=ramp(free,.036f,.408f);
  const float howl=ramp(free,.418f,.646f)*(1-ramp(free,.84f,1.32f));
  const float releasePose=1-ramp(free,0,.314f);
  bool leap=e.skill==7,spit=e.skill==6,bite=e.skill==8;
  float air=leap?e.jump:0.f,flight=leap?params[14]:0.f;
  float reach=1-ramp(flight,.48f,1.f);
  float release=ramp(flight,.0f,.22f),extend=air*(1.64f-.64f*air);
  float land=leap?release*(1-ramp(e.end,.13f,.91f))*ramp(flight,.81f,1.f):0.f;
  const float back=params[19];
  if(back>0){
    const float u=sat((back-.155f)/.706f);
    air=4.f*u*(1.f-u);
    extend=air*(1.57f-.57f*air);
    reach=.39f*(1-ramp(u,.16f,.81f));
    land*=1-ramp(back,.13f,.32f);
    land+=.61f*ramp(back,.81f,.898f)*(1-ramp(back,.898f,.999f));
  }
  extend*=releasePose;air*=releasePose;
  float gather=(leap?ramp(e.wind,0,.49f)*(1-release):e.load)*releasePose;
  float squat=gather*(spit?-.59f:1.f)+land*.93f*releasePose+bow*(1.24f-.94f*howl);
  float roar=(spit?e.load:0.f)*releasePose+.96f*howl;
  float snap=bite?e.press*(1-ramp(back,.09f,.34f))*releasePose:0.f;
  float push=16.f*snap+(spit?12.f*e.press*releasePose:0.f)+e.dash*8.f-gather*9.f;
  float pulse=1.35f*e.breathe+run*pace*3.47f;
  V hip=f*(-35+push*.3f)+up*(58.7f+pulse*.74f-11.1f*squat+air*6.f)+r*run*swing*3;
  V shoulder=f*(25+push)+up*(65.4f+pulse-22.42f*squat-12.26f*snap+extend*reach*22.5f-e.dash*11.f)-r*run*swing*3;
  auto at=[&](float u,float v,float w){return mix(hip,shoulder,u)+r*v+up*w;};
  const Slice torso[]={{-.39f,.8f,.83f},{-.29f,15.3f,14.1f},{-.06f,21.56f,18.16f},{.35f,19.21f,18.98f},{.56f,22.67f,25.14f},{.85f,27.12f,29.39f},{1.12f,25.11f,26.31f},{1.25f,19.81f,19.53f},{1.4f,2,3}};
  loft(hip,shoulder,r,p.hide,torso,14);
  for(int i=0;i<4;i++){
    float sign=i%2?1:-1;
    V base=i<2?shoulder+r*sign*22.f:hip+r*sign*14.f;
    dogLeg(e,p,base,i,squat,extend,reach,air);
    float u=.18f+i*.217f;
    for(int s=-1;s<=1;s+=2){
      float w=22.25f+u*3.8f;
      V a=at(u,s*w,-6),b=at(u+.06f,s*(w-5),16);
      almond(a,b,6.5f,5.66f,f,p.fleece,-1.42f);
      stroke(a+r*float(s)*5.46f,b+r*float(s)*6.2f,2.42f,p.scar,5.f,.11f);
    }
  }
  // Spiked mane. Each lock rocks with the same breath but has its own lag.
  for(int j=0;j<5;j++){
    V seat=at(1.14f-j*.25f,0,28-j*1.64f);
    for(int k=-1;k<=1;k++){
      float h=8.43f-abs(k)*3.f+2.13f*cosf(k*3.13f+j*7.87f),ex=2.73f*sinf(scan-1.4f*j+k);
      V start=seat+r*(k*13.5f)+f*(3.8f*cosf(j*4.24f+k*3.9f))-up*(3.f*abs(k)+4.75f);
      V crown=start-f*11.f+up*h;
      V tip=start-f*(23.f+run*4.f+5.76f*cosf(k*5.83f+j*4.84f))+r*(k*6+ex*.55f)+up*(h*(2.31f-run*.85f)+ex);
      notchFur(start,crown,tip,r,12.57f,p,2.41f-j*.28f);
    }
  }
  // Tail: mobile root and a tapered burning end.
  float sway=sinf(scan*1.47f)+sinf(t*2.43f)*.48f;
  V root=hip-f*14+up*6,curve=root-f*32.f+r*(sway*21.f)-up*21.f;
  V spark=root-f*43.f+r*(sway*21.5f+34.f*f.y)+up*(17.f+16.f*cosf(scan*1.1f)+e.load*16.f);
  taper(root,curve,spark,8.86f,2.47f,p.fleece,r,11,.23f);
  for(int k=-1;k<=1;k++){
    V dir=(up*(1.3f+k*.12f)-f*(.47f+.13f*run)+r*(.37f*k+.18f*sway)).unit();
    torch(spark-r*float(k)*2.94f-up*(5.f+1.84f*abs(k)),dir,X,31.9f-abs(k)*11.f,7.64f,t*12.72f+k*1.7f,p.heat,p.white);
  }
  anchor(5,spark);
  for(int i=0;i<(p.pup?1:3);i++){
    float s=i?(i==1?-1:1):0;
    float size=i?.9f:p.pup?1.22f:1.13f;
    float wav=sinf(scan-.6f+i*1.63f);
    float nose=12.f+2.3f*wav;
    float flank=s*f.x;
    float dist=i?36.4f-22.5f*flank:37.4f;
    float lunge=(i?0.f:-9.82f*sq(f.x))+6.f*snap-5.24f*roar-6.7f*e.stagger;
    V base=shoulder+r*(s*11.5f);
    float lift=i?20.34f+12.64f*flank:p.pup?23.9f:54.16f;
    V center=shoulder+f*(dist+lunge)+r*(s*(43.73f+roar*4.1f)+2.13f*wav)+up*(lift+2.27f*wav+6.67f*roar-9.47f*snap+e.stagger*2.83f-gather*6.34f);
    center=center+up*bow*((i?-5.81f:-16.7f)*(1-howl)+(i?9.32f:4.22f)*howl);
    if(!i)anchor(11,mix(base,center,.38f));
    V spine=(center-base).unit();
    almond(base-spine*19.f,center+spine*11.43f,20.39f*size,19.87f*size,r,p.hide,-.57f,11);
    for(int k=-1;k<=1;k+=2){
      V crest=mix(base,center,.62f)+r*(k*14.f*size)+up*13;
      notchFur(crest,crest-f*nose+up*9,crest+r*k*8.f-f*(26.f+wav*4.f)+up*15.f,r,9.7f,p,1.86f);
    }
    collar(base+spine*7.17f,center,r,size,p.pup);
    float turnHead=e.angle+.43f*s+wav*(.094f-.067f*e.draw)+.092f*s*e.load;
    float pitch=.198f+.063f*cosf(scan+i)+.73f*roar+gather*.11f-.16f*snap+.1f*extend+.18f*e.stagger-.39f*bow*(1-howl);
    float open=.52f+.096f*wav+(.38f*e.load+(spit?.58f*e.press:0))*releasePose+.44f*roar+.4f*e.dash-.48f*snap-.32f*bow*(1-howl);
    wolfHead(center,turnHead,pitch,sat(open),scan*1.44f+i*2.1f,size,i,p);
  }
}
