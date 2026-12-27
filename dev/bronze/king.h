#pragma once
#include "hound.h"
// Acheron. Deep-set coals in an ivory death mask, horsehair like ragged
// brands, seven solar rays cut out of a dark disc when he breaks the seals.
static void helios(const Enemy& e,V root,V facing,float tilt,float fire){
  V r=turn(facing),f=incline(facing,tilt),h=f.cross(r);
  auto at=[&](float x,float y=0,float z=0){return root+f*x+r*y+h*z;};
  anchor(0,root);
  float t=e.time;
  for(int j=0;j<14;j++){
    float a=.63f*j+1.46f;
    float p=cosf(a),s=sinf(a);
    V base=at(-6+5*s,9.72f*p,10.57f+5*s);
    float phase=t*5.17f+j*1.58f;
    float len=40.4f+(.5f+.5f*cosf(2.74f*j))*19.81f+14.f*e.run;
    float rise=s*12.34f+5.11f*sinf(phase)+6.25f*fire;
    V mid=base-f*25.f+r*(p*18.f+2.46f*sinf(phase-.27f))+up*(14.f+rise);
    V tail=base-f*len+r*(20.3f*p+10.62f*sinf(phase-1.f))+up*(rise-10+s*15.f+8.7f*e.run+10.46f*fire);
    V side=up*p+r*s;
    taper(base,mid,tail,5.92f,1.07f,j%4==0?Wine:j%3?Hair:Red,side,8,-.41f);
    V tip=tail+r*4.72f*cosf(phase-1.4f)+up*(6+sinf(phase)*8.f)-f*5;
    if(j%2==1||fire>.5f){
      V k=bez(base,mid,tail,.42f);
      taper(k+up*2.f,mix(k,tail,.6f)+up*6.22f+r*5.76f,tip,2.29f,1.04f,fire>.5f?Fire:Hair,side,6,-.42f);
    }
  }
  // Crown and helmet are one form from behind. The sun disc is tilted back.
  const Slice cap[]={{0,8.83f,9.24f},{.12f,12.45f,12.46f},{.47f,14.84f,15.68f},{.74f,13.44f,13.52f},{.91f,9.23f,9.16f},{1,0,0}};
  loft(at(0,0,-15),at(-1,0,16.31f),r,DarkGold,cap,14);
  almond(at(10.f,0,-16),at(10.f,0,13),11.39f,6.71f,r,Black,-1.f,12);
  // Chiselled ivory mask. The eye sockets, nostril and mouth are three
  // deliberately separate black silhouettes even when the face is 20px wide.
  V n=at(20.91f,0,1.94f),lip=at(24.37f,0,-7.54f);
  V peak=at(17.45f,0,9.2f),cleft=at(20.1f,0,-9.17f);
  V chin=at(19.56f,0,-21.23f);
  bool wrath=fire>.5f;
  for(int sign=-1;sign<=1;sign+=2){
    const float s=sign;
    V jaw=at(9.11f,s*13.83f,-14.23f);
    V cheek=at(12.62f,s*15.72f,-.73f);
    V cut=at(16.64f,s*10.11f,-6.41f);
    V ear=at(.48f,s*15.72f,6.36f);
    V mouth=at(17.67f,s*6.91f,-11.83f);
    V snarl=at(18.83f,s*3.15f,-6.35f);
    V temple=at(8.31f,s*16.37f,8.72f);
    V optic=at(19.54f,s*2.47f,-1.17f);
    V pupil=at(17.46f,s*9.61f,.58f);
    V side=at(14.1f,s*14.6f,4.27f);
    float light=s>0?-.27f:.31f;
    tri(cheek,jaw,ear,Bone,1.84f);
    tri(temple,cheek,ear,Ivory,3.25f+light);
    tri(n,side,pupil,Black,0);
    tri(peak,n,temple,Bone,5.51f+light);
    tri(n,side,temple,Ivory,6.94f+light);
    tri(n,optic,pupil,Black,.7f);
    tri(optic,pupil,snarl,Black,0);
    tri(pupil,side,cheek,Bone,1.37f);
    tri(pupil,cut,cheek,Bone,6.81f+light);
    tri(cut,snarl,pupil,Bone,6.1f+light);
    tri(cut,mouth,snarl,Bone,4.81f+light);
    tri(snarl,lip,optic,Ivory,5.28f+light);
    tri(snarl,lip,mouth,Bone,6.f+light);
    tri(cut,jaw,cheek,Bone,2.57f+light);
    tri(n,lip,optic,Ivory,s>0?4.39f:6.79f);
    tri(lip,mouth,cleft,Black,0);
    tri(snarl,mouth,cleft,Black,0);
    V fold=at(17.64f,6.14f*s,-17.37f);
    V brow=at(19.83f,0,-11.22f);
    tri(fold,jaw,mouth,Bone,5.61f+light);
    tri(fold,chin,brow,Ivory,6.87f+light);
    tri(mouth,fold,brow,Bone,3.81f+light);
    tri(mouth,cut,jaw,Black,0);
    tri(ear,at(-5,s*12,-13.12f),jaw,DarkGold,1.43f);
    stroke(cheek+f*.67f,cut+f*.73f,2.12f,Bone,7.29f,.21f);
    stroke(mouth+f*1.23f,brow+f*.83f,1.96f,Black,.5f,.69f);
    V eyeIn=at(22.51f,3.31f*s,-1.13f);
    V eyeOut=at(16.65f,15.7f*s,5.4f);
    V gash=at(20.11f,8.46f*s,-2.34f);
    V browRoot=at(22.46f,5.24f*s,2.18f);
    V browEnd=at(14.42f,13.51f*s,9.32f);
    quad(eyeIn+h*.91f,browRoot,browEnd,eyeOut,Bone,s>0?4.71f:6.2f);
    stroke(browRoot+f*.81f,browEnd+f*.59f,1.41f,Bone,7.12f,.51f);
    tri(eyeIn,eyeOut,gash,Black,0);
    V ray=mix(eyeIn,eyeOut,.43f);
    tri(eyeIn,browRoot,eyeOut,Black,0);
    stroke(eyeIn+eye*1.82f,eyeOut+eye*1.8f,7.31f,Black,0,.51f);
    tri(eyeIn+eye*2.1f,eyeOut+eye*2.1f,ray-h*3.04f+eye*2.24f,Fire,wrath?5.18f:2.51f);
    tri(eyeIn+eye*2.42f,eyeOut+eye*2.42f,ray+h*2.02f+eye*2.34f,Fire,2.96f);
    stroke(eyeIn+eye*2.73f,eyeOut+eye*2.77f,2.42f,wrath?Sun:Glow,5.58f,.15f);
    sphere(ray+eye*2.76f,1.22f,Eye);
    if(wrath)stroke(ray+eye*1.87f,eyeOut+r*15.73f*s+f*.66f+h*.4f+eye*2.f,1.94f,Glow,5.14f,.18f);
    V nose=at(19.76f,0,-10.86f);
    tri(snarl,lip,nose,Bone,s>0?3.24f:5.12f);
    stroke(lip+f*.25f,n,1.96f,Ivory,7.f,.86f);
    V mark=at(5.2f,15.71f*s,9.57f);
    quad(peak,mark,at(.84f,14.17f*s,15.57f),at(16.f,0,14.17f),Gold,s>0?4.83f:6.13f);
    stroke(peak+f*.74f,mark+f*1.62f,2.52f,Pearl,6.63f,.54f);
    // Dark, ribbed horns curl outward behind the seven gilded rays.
    V a=at(-2.35f,s*11.15f,4.03f);
    V b=at(-13.7f,s*46.f,.34f);
    V end=at(-8.53f,s*30.24f,34.58f);
    taper(a,b,end,8.79f,1.74f,Hoof,f,12,-1.34f);
    V seam=a+h*8.8f;
    for(int i=0;i<7;i++){
      float u=i*.133f+.083f;
      float mass=8.79f*(1-u)+1.74f*sinf(pi*u)+.16f;
      V axis=mix(b-a,end-b,u).unit(),p=bez(a,b,end,u);
      V d=(f*.65f+h*.87f).plane(axis).unit();
      V k=p+d*mass;
      if(i>0)stroke(seam+eye*.32f,k+eye*.54f,1.97f-.15f*i,Ivory,5.42f,.32f);
      seam=k;
      band(p-axis*1.12f,p+axis*.61f,mass+.39f,mass-.41f,i<1?Bronze:Iron,f,.97f,-.64f,7);
    }
    gem(ear,4.2f,4.25f,4.42f,f,Gold);
    gem(ear+r*s*3.21f,2.6f,1.49f,2.76f,f,Fire);
    for(int j=0;j<4;j++){
      float w=sinf(.71f*j+t*4.6f);
      V k=at(2.f,10.44f*s,-7.4f);
      V curl=at(-6.f,s*(19.17f+j*3.11f),-13.42f+w*2.86f);
      V tail=at(-20.f-j*6.34f-w*4.61f,s*(17.62f+j*4.87f+2.61f*w),-18.18f+5.83f*j+4.11f*w);
      taper(k,curl,tail,6.25f,.63f,j&1?Hair:Red,h,6,j&1?.71f:.2f);
    }
  }
  for(int j=-3;j<=3;j++){
    float a=j*.526f;
    V v=(h*cosf(a)+r*sinf(a)-f*.36f).unit(),across=v.cross(f).unit();
    V heel=at(8.52f,0,3.62f)+v*8.71f;
    V seat=heel+v*7+f*8.f;
    float len=(j%2?21.42f:j==0?34.2f:29.58f)+fire*4.f;
    V tip=heel+v*len;
    V left=heel+across*6.27f,right=heel-across*6.27f;
    tri(left,seat,tip,Gold,6.13f);
    tri(right,seat,tip,Bronze,3.74f);
    tri(left,right,tip,DarkGold,1.36f);
    tri(left,right,seat,Gold,4.53f);
    stroke(seat+eye*.52f,tip+eye*.2f,2.22f,wrath?Glow:Pearl,6.83f,.2f);
    if(j==0){
      V k=at(15.54f,0,9.69f);
      gem(k,5.67f,3.67f,5.35f,r,Gold);
      gem(k+f*3.51f,3.41f,1.72f,4.45f,r,Fire);
      stroke(k+f*5.f+h*3.05f,k+f*5.f-h*2.8f,2.08f,Glow,7.2f);
    }
  }
}

static void sunSpire(V grip,V shaft,V flat,float overheat,float t,float size){
  V a=shaft,b=flat.plane(a).unit(),h=a.cross(b);
  auto p=[&](float x,float y=0,float z=0){return grip+a*(x*size)+b*y+h*z;};
  band(p(-19),p(17),3.f,3.47f,Leather,b);
  for(int i=-3;i<=3;i++)band(p(i*5),p(i*5+1.68f),3.71f,3.5f,i%2?Gold:DarkGold,b,1,.32f,8);
  gem(p(-19),5.12f,5.53f,5.18f,b,Bronze);
  gem(p(-19),3.3f,3.6f,6.f,b,Fire);
  V tip=p(91);
  anchor(5,tip);
  for(int q=-1;q<=1;q+=2){
    float s=q;
    // Forked crossguard with twin blades like a setting sun.
    V start=p(13,0),heel=p(11,s*8),elbow=p(17,s*16),end=p(33,s*20);
    V lip=p(18,s*12);
    for(int j=-1;j<=1;j+=2){
      V n=h*float(j);
      tri(start+n*5,heel,elbow,Bronze,4.28f);
      tri(start+n*5,elbow,lip+n*3.5f,Gold,5.67f);
      tri(elbow,lip+n*3.5f,end,Gold,3.69f);
      tri(lip+n*3.5f,p(18,s*9),end,DarkGold,2.17f);
      stroke(elbow+n*1.4f,end,2.58f,Pearl,6.9f,.26f);
      // The black blade has a channel of moving lava in both faces. A
      // thin inner reflection runs from palm to point as he lifts it.
      const float l[8]={15,25,34,43,51,64,70,91};
      const float widths[8]={5.16f,11.31f,7.27f,8.11f,9.88f,11.89f,11.11f,0};
      V prev[5];
      for(int k=0;k<8;k++){
        float x=l[k],w=widths[k]*s;
        float high=(1.f-ramp(x,60.f,91.f))*j;
        float crack=.415f+.17f*cosf(k*6.01f+j*1.57f+q);
        V now[]={p(x,w),p(x,w*.81f,1.03f*high),p(x,w*(crack+.13f),2.73f*high),p(x,w*crack,2.93f*high),p(x,0,4.24f*high)};
        if(k){
          float flick=cosf(t*5.82f-k*.86f+j);
          quad(prev[0],prev[1],now[1],now[0],overheat>.5f?Glow:Edge,4.41f+1.34f*flick);
          quad(prev[1],prev[2],now[2],now[1],Basalt,q==j?3.48f:1.71f);
          quad(prev[2],prev[3],now[3],now[2],Fire,3.45f+1.83f*flick+overheat);
          quad(prev[3],prev[4],now[4],now[3],q==j?Shadow:Basalt,3.67f+1.22f*flick);
          stroke(prev[0]+n*.4f,now[0]+n*.4f,1.51f,overheat>.5f?Sun:Glow,5.72f,.94f);
          stroke(prev[4]+n*.38f,now[4]+n*.38f,2.89f,Fire,3.47f+2.12f*flick,.72f);
          if(k&1)stroke(prev[3]+n*.74f,mix(now[3],now[4],.84f)+n*.74f,2.16f,Glow,5.15f,.17f);
        }
        for(int k1=0;k1<5;k1++)prev[k1]=now[k1];
      }
    }
    V core=p(16,0,s*4.1f);
    gem(core,7.6f,7.34f,7.1f,a,Gold);
    sphere(core+h*s*5.2f,4.72f,Fire);
    sphere(core+h*s*8.13f,2.61f,Glow);
  }
}

static void gorget(V hip,V chest,V face,float fire){
  Frame spine(hip,chest,face);
  V f=spine.u,r=spine.v,u=spine.n;
  auto q=[&](float x,float y,float z){return chest+f*x+r*y+u*z;};
  const Slice corset[]={{-.12f,13,19},{.04f,14.8f,18.7f},{.35f,13.71f,17.23f},{.68f,16.8f,22.54f},{.89f,18.79f,27.72f},{1,17.18f,27.63f},{1.22f,11.7f,16.9f},{1.28f,0,0}};
  loft(hip,chest,f,Bronze,corset,16,.56f);
  for(int s=-1;s<=1;s+=2){
    // The arched ridges and the overlapping abdominal segments echo the
    // contour of hammered southern Italian muscle cuirasses.
    almond(q(13.52f,1.08f*s,-.87f),q(9.54f,26.1f*s,1.12f),11.27f,8.54f,u,Gold,-.24f,11);
    for(int j=0;j<3;j++){
      V root=q(16.2f-1.73f*j,3.17f*s,-12.f-6.21f*j);
      V edge=q(10.87f-j*1.07f,s*(13.17f-1.11f*j),-14.3f-6.55f*j);
      almond(root,edge,5.07f,4.53f,u,Gold,-.29f);
      stroke(root+f*3.7f,edge+f*3.64f,1.67f,DarkGold,1.19f);
    }
    V upEdge=q(16.91f,12.3f*s,7.63f);
    stroke(q(21.47f,s*2.27f,-4),upEdge,3.24f,DarkGold,1.43f);
    stroke(q(21.54f,s*4.52f,-4.76f),upEdge+f*.92f,2.85f,Pearl,6.27f);
  }
  band(hip-u*4.73f,hip+u*4.53f,21.14f,20.61f,Leather,r,.84f,.3f,14);
  for(int i=-1;i<=1;i+=2)band(hip+u*(i*4.11f-1.12f),hip+u*(i*4.11f+1.12f),21.4f,21.4f,Gold,r,.84f,.35f,14);
  for(int i=0;i<12;i++){
    float a=tau*i/12.f;
    V d=r*cosf(a)+f*sinf(a)*.83f;
    sphere(hip+d*20.64f,2.79f,Bronze);
  }
  for(int i=0;i<2;i++){
    V center=i?q(21.31f,0,-3.18f):hip+f*17.5f;
    float mass=i?9.78f:7.53f;
    gem(center,mass,6.39f,mass,r,DarkGold);
    for(int j=0;j<12;j++){
      float a=pi*j/6.f;
      V d=r*cosf(a)+u*sinf(a),v=f.cross(d);
      V apex=center+d*(mass+(j%2?1.73f:4.52f))+f*3.26f;
      V in=center+d*5.13f+f*5.26f;
      tri(in+v*1.69f,in-v*1.69f,apex,Gold,(j%3)*1.22f+4.07f);
    }
    gem(center+f*4.92f,5.36f,2.71f,5.62f,r,Black);
    gem(center+f*6.58f,3.61f,1.83f,4.34f,r,fire>.4f?Glow:Fire);
  }
  V neck=q(-1.83f,0,13.5f);
  gem(neck,15.61f,13.5f,7.83f,r,Wine);
  band(neck-up*1,neck+up*2,14.55f,14.24f,Gold,r,.92f,.18f,11);
}
static void regalia(const Enemy& e,V shoulder,V across,V outward,V palm,V grip,bool open,float wrath){
  V side=outward;
  V elbow=twoJoint(shoulder,palm,side*.99f-across*.44f-up*.93f,28.8f,28.57f);
  V v=(palm-elbow).unit(),l=(elbow-shoulder).unit();
  V b=v.cross(side).unit();
  almond(shoulder-l*4.f,elbow+l*7.f,12.76f,12.18f,across,Ox,.13f,9);
  almond(shoulder+across*6.f,elbow+across*4.18f,9.33f,8.77f,side,Basalt,.31f,8);
  for(int j=0;j<2;j++){
    V bandAt=mix(shoulder,elbow,.58f+j*.16f);
    band(bandAt-l*2.f,bandAt+l*2.f,12.52f-j,12.4f-j,Gold,side,1,.15f,10);
  }
  sphere(elbow,10.04f,DarkGold);
  almond(elbow-v*7.f,palm+v,11.17f,10.88f,b,Leather,.16f,9);
  V cuff=elbow+v*2.62f;
  plate(palm-v*1.27f,cuff,b,11.81f,11.77f,DarkGold,Gold);
  for(int j=0;j<3;j++){
    V start=elbow+v*(2.43f+j*6.01f);
    float rad=11.57f-j*1.3f;
    band(start,start+v*2.48f,rad+1.25f,rad+1.12f,j==1?Bronze:Gold,b,1,.69f,10);
  }
  V handBack=(across*.64f+side*.57f+up*.56f).unit();
  gem(palm,7.52f,7.91f,7.8f,side,Iron);
  V acrossHand=grip.plane(handBack).unit();
  if(!open)acrossHand=grip;
  for(int j=0;j<4;j++){
    float k=j-1.5f;
    V a=open?palm+b*3.12f*k:palm+grip*(k*2.89f)+handBack*4.34f;
    V y=v*(9.34f-1.04f*abs(k))+b*(k*2.31f);
    V knuckle=open?a+y:a+side*3.56f+up*3.24f;
    V tip=open?knuckle+y*.49f+up*6.25f:a-side*1.28f-up*4.6f;
    band(a,knuckle,2.52f,2.61f,Bronze,b);
    gem(knuckle,2.53f,2.37f,2.49f,side,Gold,6);
    taper(knuckle,mix(knuckle,tip,.52f)+side*2.f,tip,2.58f,.37f,Gold,acrossHand,4,.18f);
  }
  if(open)taper(palm,palm+side*11.21f+across*4.41f,palm+side*9.11f+across*6.61f+up*7.55f,4.71f,.44f,Bronze,grip,5,.82f);
  // Three overlapping epaulettes. The centre is a little death's head cast
  // in the sunburst. Its teeth jut out above the lower layer of the armour.
  V start=shoulder+up*18.11f-side*3.43f;
  V axis=(side*.46f+l*.4f-up).unit();
  for(int j=2;j>=0;j--){
    V a=start+axis*(6.f*j);
    plate(a,a+axis*19.23f,across,19.52f-j*1.12f,17.25f-j, j==0?Gold:j==1?Iron:Shadow,j==0?SoftGold:Bronze,13);
  }
  V crown=start+axis*11.32f;
  V arch=(across*.81f+side*.24f+up*.54f).unit();
  V u=side.plane(arch).unit(),w=u.cross(arch);
  V pin=crown+arch*15.9f;
  gem(pin,7.51f,7.56f,8.48f,side,DarkGold);
  for(int j=0;j<7;j++){
    float a=j*tau/7.f;
    V d=u*cosf(a)+w*sinf(a),v=arch.cross(d);
    V base=pin+arch*3.1f+d*6.f,tip=pin+d*14.44f-arch*3.f;
    tri(base-v*2.31f,base+v*2.3f,tip,Gold,4.65f+1.48f*sinf(j*2.f));
    stroke(base,tip,1.71f,Pearl,6.24f,.14f);
  }
  V high=up.plane(arch).unit(),left=high.cross(arch);
  V skull=pin+arch*7.f;
  auto m=[&](float x,float h,float d){return skull+left*x+high*h+arch*d;};
  almond(m(0,-5.36f,0),m(0,7.78f,0),6.11f,4.27f,left,Bronze,.71f,8);
  for(int j=-1;j<=1;j+=2){
    float s=j;
    V brow=m(5.31f*s,3.18f,2.81f);
    V cheek=m(4.82f*s,-2.31f,2.71f);
    tri(brow,m(0,.39f,5.21f),m(0,6.83f,2.22f),Gold,j<0?6.72f:4.83f);
    tri(brow,cheek,m(.25f*s,-1.72f,5.67f),Black,0);
    stroke(m(.77f*s,-1.31f,5.81f),brow+arch*.64f,1.64f,wrath>.5f?Fire:DarkGold,wrath>.5f?5.61f:1.32f,.26f);
    stroke(m(.19f*s,.64f,5.62f),brow+arch*.8f,1.8f,Pearl,6.72f,.31f);
    V jaw=m(2.37f*s,-4.13f,4.83f);
    tri(cheek,jaw,m(.2f*s,-1.57f,5.62f),Gold,j<0?5.91f:4.72f);
    stroke(jaw,m(2.14f*s,-7.01f,3.27f),2.13f,Gold,5.94f,.56f);
  }
  stroke(m(0,-3.48f,5.27f),m(0,-7.71f,4.13f),1.78f,Gold,5.46f,.76f);
  for(int j=-2;j<=2;j++){
    V a=start+across*(5.83f*j);
    V b=a+up*(2.f-j*j*1.12f)+side*12.f;
    V point=b+side*10.24f-up*6.f;
    stroke(a,b,3.24f,Bronze,3.12f,.82f);
    stroke(b,point,2.8f,Pearl,6.38f,.58f);
    gem(point,2.21f,2.35f,2.61f,across,Gold,6);
  }
}

static void strideKing(const Enemy& e,V hip,V foot,V f,V side,int id,float rush){
  V ankle=foot+up*11.13f;
  V knee=twoJoint(hip,ankle,f+side*.39f-up*.06f,34.53f,33.64f);
  if(!id&&params[18]>0){
    V knelt=ankle+f*33.08f+up*1.15f;
    knee=mix(knee,knelt,ramp(params[18],.25f,.60f));
  }
  V n=(knee-ankle).unit(),thigh=(hip-knee).unit();
  anchor(3+id,foot);
  almond(hip+thigh*8.f,knee-thigh*7.f,12.8f,14.59f,f,Shadow,.42f,10);
  for(int j=0;j<2;j++){
    V a=knee+thigh*(14.34f+5.8f*j);
    band(a,a+thigh*2.56f,12.1f+j*1.4f,12.37f+j*1.31f,Bronze,f,1,.35f,9);
  }
  plate(ankle-up*2,knee-n*6,f,11.84f,10.86f,Bronze,Gold,11);
  gem(knee,12.25f,11.52f,11.47f,f,DarkGold);
  V pat=knee+f*7.85f;
  gem(pat,7.17f,10.52f,12.43f,f,Gold);
  V edge=pat+f*5.52f+up*6;
  stroke(edge,ankle+f*7.82f,3.56f,Gold,6.4f,.39f);
  for(int j=-1;j<=1;j+=2){
    V w=side*float(j);
    V a=pat+w*7.75f+f*4.72f;
    tri(edge,pat+up*14.6f,a,Gold,j==1?6.1f:3.6f);
    tri(edge,pat+f*6.4f-up*8.81f,a,Bronze,j==1?3.f:5.84f);
    stroke(pat+w*6.28f,ankle+f*5.f+w*3.25f,2.5f,DarkGold,1.48f);
  }
  band(ankle-n*3,ankle+n*4.28f,8.21f,7.73f,Gold,f,1,.3f,9);
  V toe=(f+side*.24f).unit();
  const Slice leather[]={{0,4,8},{.17f,7.58f,10.73f},{.48f,7.12f,8.81f},{.78f,7.36f,6.24f},{1,4.37f,0.36f}};
  loft(foot-toe*7+up*9.42f,foot+toe*21.5f+up*4.f,side,Leather,leather,10);
  for(int j=0;j<3;j++){
    V a=foot+toe*(5.25f*j)+up*(7.3f-1.46f*j);
    band(a,a+toe*4.17f,8.58f,8.1f,Bronze,side,1.21f-.07f*j,.42f,9);
  }
  gem(foot+toe*14.11f+up*5.f,9.13f,7.77f,5.97f,toe,Iron);
  stroke(foot+toe*11.f+up*10,foot+toe*23.11f+up*7.f,3.1f,Gold,6.3f,.54f);
}
static void eclipse(const Enemy& e){
  V f=e.f,r=e.r;
  // Keep the interrupted attack as the first frame. Release the hips
  // backwards, drop onto the right knee, plant the sword, then let the
  // unsupported shoulder and heavy mask slowly pitch towards the floor.
  float timeDown=params[18];
  float unwind=ramp(timeDown,.012f,.406f);
  float recoil=ramp(timeDown,0,.19f)*(1.f-ramp(timeDown,.19f,.45f));
  float drop=ramp(timeDown,.212f,.591f);
  float fold=ramp(timeDown,.522f,1.14f);
  float recoilUp=ramp(timeDown,.59f,.66f)*(1.f-ramp(timeDown,.66f,.84f));
  float lastBreath=ramp(timeDown,.71f,1.29f);
  float wrath=e.phase;
  bool cut=e.skill==1,slam=e.skill==2,sun=e.skill==9,fan=e.skill==10;
  float push=cut?e.press:0,over=slam?e.load:0,fall=slam?e.press:0;
  float gather=cut?e.load:0,chant=sun?e.draw:0,flare=fan?e.draw:0;
  float release=(sun||fan)?e.press:0;
  float charge=e.dash,brace=e.skill==3?e.draw:0;
  float clock=e.time,breath=e.breathe,stride=sinf(e.gait*tau)*e.run;
  float rush=hi(e.dash,brace*.80f);
  float crouch=fall*20.42f+charge*6.53f+push*8+brace*7;
  float step=2.1f*e.run*cosf(e.gait*tau*2.f)+.82f*breath;
  V hip=f*(3.7f*e.run+5.f*push+7.6f*charge+4.3f*fall-3.f*gather)+up*(65.f+step-crouch+4.9f*over);
  float twist=e.angle+.18f+.14f*stride-.91f*gather+1.35f*push-.23f*over+charge*.36f+.37f*flare;
  if(timeDown>0){
    hip=mix(hip,-f*(1.4f+7.1f*drop+3.42f*recoil)+up*(65.f-22.55f*drop+2.9f*recoilUp),unwind);
    twist+=delta(twist,e.angle-.18f+.14f*fold-.15f*recoil)*unwind;
  }
  V face=vec(twist),side=turn(face);
  V chest=hip+up*(38.55f+1.15f*breath-6.72f*rush-6.f*e.stagger-11.f*fall)
           +f*(4.31f+3.4f*e.run-6.31f*over+14.f*rush+16.18f*fall-7.3f*e.stagger+4.2f*push);
  V head=chest+up*(26.37f+1.07f*breath-6.67f*charge-6.2f*fall)+face*4.15f+f*(1.75f+5.4f*rush+3.4f*e.stagger);
  if(timeDown>0){
    const V cant=(up+f*(.065f-.46f*recoil+.87f*fold)-r*(.08f+.19f*lastBreath)).unit();
    chest=mix(chest,hip+cant*38.1f,unwind);
    head=mix(head,chest+cant*24.9f+f*(5.23f+4.1f*fold)-up*(lastBreath*3.1f),unwind);
  }
  for(int i=0;i<2;i++){
    float s=i?-1:1;
    V foot=f*(s*(-12-11*fall-8.2f*push+9.44f*gather))+r*s*(21.f+6.21f*gather+2.71f*fall);
    foot=mix(foot,runFoot(e,i,146.f,s*14.65f,19.f,0),e.run);
    V flying=f*(s*30.f-6.f)+r*s*17.f+up*(s<0?4.32f:10.24f);
    foot=mix(foot,flying,charge);
    if(timeDown>0){
      const V steps=i?f*23.f-r*20.1f:-f*39.24f+r*18.41f;
      float u=ramp(timeDown,.025f+i*.017f,.409f+i*.054f);
      foot=mix(foot,steps,u)+up*sinf(pi*u)*(i?5.f:9.52f);
    }
    strideKing(e,hip+r*s*13.f,foot,f,r*s,i,charge);
  }
  // Cape panels are pinned at the clavicles. The hems flare out during
  // turns, and lag the two hands as the king shifts his weight forwards.
  for(int j=-5;j<=5;j++){
    float u=j/5.f,k=clock*4.1f+.53f*j,w=sinf(k);
    float len=60.32f+16.f*cosf(j*1.39f)+16.6f*(1-abs(u));
    V a=chest-face*7+side*22.3f*u+up*8.1f;
    V m=a-face*17.63f-f*(14.f+22.1f*rush)+side*(10.f*u)+r*(w*5.42f+9.73f*gather)-up*(31.85f-15.f*rush);
    V end=a-face*(19.f+w*4.23f)-f*(21.37f+46.31f*rush)+r*(u*21.f+7.41f*w+13.1f*gather-18.f*push)
      -up*(len-(len*.82f)*rush-6.22f*sinf(k-.71f)-e.run*22.f-17.f*chant-11.54f*wrath);
    if(timeDown>0){
      end=end-f*(17.2f*drop+7.4f*recoil);
      end.z-=drop*13.2f;
      m=m-f*(6.2f*drop);
    }
    end.z=hi(7.f,end.z);
    clothStrip(a,m,end,side,3.95f,7.73f,j%4==0?Wine:Red,2.38f+1.16f*cosf(j*4.12f)+.38f*w,abs(j)==5?Bronze:Void);
  }
  streamers(hip,f,e,Red,Wine,18.23f,41.78f);
  gorget(hip,chest,face,wrath);
  V right=chest+side*22.f+up*5.73f,left=chest-side*22.f+up*5.73f;
  V main=right+side*11.f+f*(20.51f+stride*10.8f)-up*(37.56f+4.74f*stride);
  main=mix(main,hip-f*22.16f+r*44.51f+up*44.8f,gather);
  main=mix(main,hip+f*34.45f-r*27.8f+up*16.62f,push);
  main=mix(main,head+f*5.16f+r*15.3f+up*14.24f,over);
  // The 76.44 unit blade lands on the same plane as the sabatons,
  // independent of the breathing phase. Keep breathing in the chest.
  V impact=hip+f*49.4f+r*14.74f;
  impact.z=46.80f;
  main=mix(main,impact,fall);
  main=mix(main,hip+r*30.6f-f*22.f+up*33.54f,rush);
  main=mix(main,chest+r*(51.f+5.1f*flare)+f*(9.f+7.81f*release)+up*(21.5f*chant-8.7f*flare),sat(chant+flare));
  V other=left-side*22.78f+f*(17.53f-14.f*stride)-up*32.11f;
  other=mix(other,hip-r*36.37f+f*32.f+up*24.f,gather);
  other=mix(other,chest-r*15.f-f*42.f,push);
  other=mix(other,main-f*15.f-r*8.38f+up*3.2f,over);
  other=mix(other,chest-r*31.f-f*14.95f,fall);
  other=mix(other,chest+f*39.46f-r*19.28f-up*18.11f,rush);
  other=mix(other,chest-r*48.f+up*(33.71f-10.42f*release)+f*13.73f,chant);
  other=mix(other,chest-r*37.46f+f*(22.f+15.76f*release)+up*(9.82f+12.f*release),flare);
  float yaw=e.angle+.27f+.14f*stride+1.72f*gather-1.61f*push+.13f*over+2.17f*rush+1.34f*chant+.91f*flare;
  float pitch=(-.59f-.08f*stride+breath*.022f)*(1-hi(rush,e.draw))+gather*.23f+push*.09f+over*2.14f-fall*.654f
    +.03f*rush+chant*(.79f+.27f*release)+flare*(-.36f+.46f*release);
  if(timeDown>0){
    float plant=ramp(timeDown,.058f,.556f);
    // The 76.44-unit blade bears his weight. Once the point meets
    // the stone, the right gauntlet stays on the same hilt in world space.
    yaw+=delta(yaw,e.angle+.25f)*unwind;
    pitch+=delta(pitch,-1.36f)*plant;
    const V braceAt=f*(23.13f-2.28f*fold)+r*36.35f+up*(74.75f+3.8f*recoilUp+9.f*(1-drop));
    main=mix(main,braceAt,unwind);
    other=mix(other,chest+face*(19.f+3.f*fold)-side*(12.f+11.f*drop)-up*(17.f+25.6f*fold),unwind);
  }
  V axis=incline(vec(yaw),pitch),b=incline(vec(yaw),pitch+pi*.5f);
  b=rot(b,axis,1.26f*sinf(yaw)+.45f*push);
  regalia(e,right,face,side,main,axis,false,wrath);
  regalia(e,left,face,-side,other,r,true,wrath);
  const float tilt=mix(.16f+.07f*breath+.49f*chant-.33f*fall+.14f*over+.22f*e.stagger,
    .114f+.47f*recoil-.252f*drop-.65f*lastBreath,unwind);
  helios(e,head,vec(mix(e.angle,twist,.23f)),tilt,wrath);
  sunSpire(main,axis,b,wrath,e.time,.84f);
  anchor(1,main);anchor(2,other);
  anchor(6,chest+face*21.f);
}
