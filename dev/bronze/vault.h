#pragma once
#include "oracle.h"
// A gilded scarab with articulated amber flight feathers. The outer plate
// rises before the vanes, which bend under load as each stroke reverses.
static void pinion(V socket,V front,V side,float run,float phase){
  float direction=sinf(phase);
  float fold=.24f+run*.71f;
  float angle=.78f+.56f*direction*fold;
  V outward=side*cosf(angle)+up*sinf(angle);
  V normal=up*cosf(angle)-side*sinf(angle);
  V keel=socket+outward*31.64f+front*(6.f-10.1f*run);
  V far=keel+outward*35.54f+normal*10.f-front*(12.f+7.31f*run);
  for(int j=0;j<9;j++){
    float k=j*.125f;
    float twist=5.72f*cosf(phase-k)-2.32f*j;
    V root=socket-front*(18.f*k)+outward*(7.46f*sstep(k));
    V mid=keel-front*(29.f*k)+normal*(5.16f-11.52f*k);
    V tip=mix(far,socket-front*44+outward*28,k)-front*(14.22f*sinf(pi*k))+normal*twist;
    V last=root,outer=root,inner=root;
    for(int l=1;l<=7;l++){
      float u=l/7.f;
      V n=bez(root,mid,tip,u);
      float span=5.61f*powf(hi(.0f,sinf(pi*u)),.56f)*(1.f-.2f*k);
      V a=n+front*span,b=n-front*span;
      V ridge=n+normal*(span*.49f);
      float tone=3.91f+1.32f*cosf(3.18f*u+phase+.52f*j)+1.21f*u;
      quad(outer,a,ridge,last,Gold,tone+.45f);
      quad(inner,b,ridge,last,Bronze,tone-.72f);
      stroke(outer+normal*.37f,a+normal*.37f,2.13f,Black,1.2f,.84f);
      stroke(last+normal*.37f,ridge+normal*.37f,1.64f,Gold,tone+1.45f,.68f);
      if(j==0)stroke(outer,a,2.85f,Pearl,6.17f,.64f);
      outer=a;inner=b;last=ridge;
    }
  }
  taper(socket,keel,far,5.22f,1.25f,Bronze,front,13,1.2f);
  taper(socket-front*13,keel-front*27,far-front*26,4.15f,.51f,DarkGold,front,11);
}

static void scarab(const Enemy& e){
  float t=e.time,run=e.run;
  float pace=(t*13.21f+e.gait*tau*2.f);
  float beat=sinf(t*7.5f);
  V r=e.r,a=incline(e.f,.16f-.32f*run+.07f*beat),u=a.cross(r);
  V at=up*(44.72f+beat*2.42f)+u*(4.6f*e.stagger);
  auto q=[&](float x,float y=0,float z=0){return at+a*x+r*y+u*z;};
  const Slice body[]={{.0f,2.81f,1.31f},{.15f,16.71f,11.52f},{.45f,22.58f,16.75f},{.69f,21.33f,15.41f},{.93f,14.23f,12.74f},{1,0,0}};
  loft(q(-35),q(24),r,Shadow,body,13);
  for(int k=0;k<4;k++){
    V start=q(-22+8.5f*k);float w=17.56f+3.31f*sinf(k*.81f);
    band(start,start+a*2.36f,w,w+.45f,Bronze,r,.86f,.3f,10);
  }
  // A raised carapace is split longitudinally. The winglets articulate on
  // ball joints behind the thorax and the long hind claws trail in flight.
  for(int k=-1;k<=1;k+=2){
    float s=k;
    V side=r*s;
    V hinge=q(-3,17.31f*s,6.3f);
    pinion(hinge,a,side,run,pace);
    V shell=q(-3,10.31f*s,8.51f);
    V back=q(-37,13.14f*s,4.41f+8.13f*run);
    almond(back,shell+a*13.84f,13.71f,9.96f,r,Gold,.67f,11);
    stroke(shell-side*10.11f+u*8.11f,back,2.34f,Black,1.23f,.58f);
    for(int j=0;j<3;j++){
      float p=.07f+.185f*j;
      V root=mix(shell,back,p)+u*(11.46f-j*.66f)-side*4.61f;
      V arch=mix(shell,back,p+.061f)+side*5.31f+u*(10.81f-.44f*j);
      V edge=mix(shell,back,p+.166f)+side*(13.19f-.82f*j)+u*5.64f;
      stroke(root,arch,2.21f,Bronze,2.52f,.76f);
      stroke(arch,edge,1.82f,Bronze,2.52f,.11f);
      stroke(root+a*1.52f,arch+a*1.52f,1.79f,Pearl,5.4f,.62f);
      stroke(arch+a*1.52f,edge+a*1.52f,1.5f,Pearl,5.4f,.23f);
    }
    gem(hinge,6.34f,8.65f,6.92f,a,Bronze);
    for(int j=0;j<3;j++){
      float swing=sinf(t*5.6f+j*2.27f+s*.83f)+run*cosf(pace*.42f+j*3.1f);
      float spread=(1-j)*18.f;
      V base=q(spread,s*13,-7);
      V elbow=q(spread*1.52f-5.f*run+3.74f*swing,s*(28.13f+j*2.74f),-6.33f+3.45f*swing);
      V ankle=elbow+side*(8.18f+3.6f*swing)+a*(3.4f*swing-6.63f*run)-up*(18.31f+2.65f*swing);
      V toe=ankle+side*7.f-up*6.72f+a*(2.15f-6.43f*run);
      almond(base,elbow,5.39f,4.74f,u,Bronze,.15f,7);
      gem(elbow,3.74f,3.34f,4.61f,a,Gold);
      band(elbow,ankle,3.56f,2.35f,Iron,a);
      band(mix(elbow,ankle,.77f),ankle,3.19f,2.57f,Gold,a);
      taper(ankle,toe+up*3.1f,toe+side*3.4f-up*4.4f,2.54f,.54f,Bronze,a,4,.72f);
      if(j==1)anchor(k>0?3:4,toe);
    }
    V horn=q(26,s*10);
    taper(horn,horn+a*19.f+side*11, q(44,s*6,10.f+2.41f*beat),3.73f,.46f,Bronze,u,10,.75f);
    taper(horn,q(38,s*19.f,14.4f),q(40,s*20,21.22f),2.58f,.31f,SoftGold,a,7,.47f);
    V eyePos=q(31,s*9,5.42f);
    gem(eyePos,4.78f,5.11f,4.81f,a,Black);
    gem(eyePos+a*2.4f+u*1.95f,2.84f,3.21f,2.52f,a,Fire);
    anchor(k>0?1:2,hinge);
  }
  almond(q(12),q(36),13.8f,12.4f,r,DarkGold,1.f,11);
  gem(q(11),18.83f,16.64f,17.73f,r,Gold,13);
  V jewel=q(8,0,17.73f);
  gem(jewel,12.76f,11.46f,6.25f,a,Bronze,12);
  gem(jewel+up*4.31f,11.3f,8.44f,5.71f,a,Red,11);
  stroke(jewel+u*10.f-a*4.f-r*4.51f,jewel+u*10.f+a*7.f,3.72f,Glow,6.83f,.38f);
  anchor(0,q(28));anchor(5,jewel+up*8.f);
}

// The ruby is suspended between gilded prongs. Its fire is visible through
// the vents before the boss enters the second phase and after the seal cracks.
static void altar(const Enemy& e){
  V f=Y,r=X;
  float t=e.time,heat=1-sat(params[16]),pulse=sinf(4.6f*t+e.seed);
  bool core=params[17]>.5f;
  auto q=[&](float z,float x=0,float y=0){return up*z+r*x+f*y;};
  const Slice plinth[]={{0,38.24f,38.24f},{.08f,38,38},{.19f,31.64f,31.64f},{.27f,30.13f,30.13f},
    {.69f,24.21f,24.21f},{.83f,28.54f,28.54f},{1,26.18f,26.18f}};
  loft(q(0),q(69),f,Slate,plinth,10);
  band(q(1),q(7),39.47f,38.74f,Bronze,f,1,.7f,10);
  band(q(9),q(11),35.76f,34.37f,Gold,f,1,.26f,10);
  band(q(18),q(22),31.83f,31.33f,Bronze,f,1,.94f,10);
  band(q(47),q(54),27.31f,28.9f,Gold,f,1,.16f,10);
  band(q(56),q(62),30.22f,31.34f,Bronze,f,1,.53f,10);
  band(q(64),q(69),29.1f,33.1f,Gold,f,1,.63f,10);
  // Open ten-sided bowl, black interior, fire reflected on its inner rim.
  // A closed shiny cap used to catch one broad square patch of pink light.
  for(int j=0;j<10;j++){
    V l=vec(.5f*pi+j*tau*.1f),u=vec(.5f*pi+(j+1)*tau*.1f);
    V a=q(69)+l*33.23f,b=q(69)+u*33.23f;
    V c=q(70.5f)+l*27.1f,d=q(70.5f)+u*27.1f;
    V e0=q(61)+l*19.6f,e1=q(61)+u*19.6f;
    quad(a,b,d,c,Bronze,3.27f+2.41f*l.y);
    stroke(c+up*.38f,d+up*.38f,1.92f,Glow,4.22f+1.36f*l.x,.63f);
    quad(c,d,e1,e0,Wine,1.72f+1.08f*pulse);
    V mid=mix(c,d,.49f);
    tri(mid-l*1.23f,e0,e1,Fire,1.23f+pulse);
    tri(e0,e1,q(61),Black,0);
  }
  V ruby=q(102.63f+2.14f*pulse);
  for(int j=0;j<10;j++){
    float a=tau*j/10.f;
    V d=f*cosf(a)+r*sinf(a),w=turn(d);
    V start=q(12)+d*35.f;
    V end=q(54)+d*27.14f;
    V lip=end+d*3.64f+up*6.34f;
    V point=lip+d*7.44f+up*(j%2?17.52f:9.13f);
    V base=start-d*2.75f;
    tri(start-w*4.21f,start+d*7.43f,end+d*2.24f,Bronze,3.66f);
    tri(start+w*4.21f,start+d*7.43f,end+d*2.24f,Gold,4.47f);
    stroke(base+d*8.f,end+d*2.12f,2.24f,Pearl,6.22f,.31f);
    V side=lip+w*6.43f;
    tri(lip-w*6.83f,lip+d*5.27f,point,Gold,5.62f);
    tri(side,lip+d*5.27f,point,Bronze,2.61f);
    tri(side,lip-w*6.83f,point,DarkGold,1.53f);
    stroke(lip+d*5.61f,point,1.48f,Pearl,6.71f,.43f);
    V vent=q(33.45f)+vec(pi*.5f-a-pi/10.f)*28.1f;
    V n=turn(vec(pi*.5f-a-pi/10.f));
    float width=2.15f+heat*2.78f;
    quad(vent+n*width,vent+up*13.4f,vent-n*width,vent-up*10.f,Fire,1.61f+heat*2.51f+.65f*pulse);
    sphere(end+w*7.54f+up*5.41f,2.91f,Bronze);
  }
  // A small death mask faces down-stage. Lateral sun rays are separate from
  // the crystal and stay stationary under its rotating specular line.
  V skull=q(57,0,34);
  gem(skull,10.34f,6.87f,10.17f,r,Ivory,9);
  for(int s=-1;s<=1;s+=2){
    V eyePos=skull+r*(4.56f*s)+f*5.3f;
    gem(eyePos,4.37f,2.62f,4.24f,r,Black);
    stroke(eyePos+r*2.86f*s+f*2.72f+up*1.27f,eyePos-r*2.73f*s+f*2.71f-up,2.27f,Fire,4.31f,.28f);
    V horn=skull+r*(8.68f*s)+up*3.42f;
    taper(horn,horn+r*(17.3f*s)+up*3.36f,horn+r*(10.47f*s)+up*22.52f,4.42f,.63f,Gold,f,8,.31f);
    V heel=q(72,s*16.32f,6.73f);
    for(int j=0;j<3;j++){
      V mid=heel+up*(j*12.f)+r*s*4.21f;
      V ray=mid+up*(j*11.63f)+r*(s*(32.41f-6.82f*j));
      tri(mid-up*5.27f,mid+f*7.51f,ray,DarkGold,2.5f);
      tri(mid+up*5.25f,mid+f*7.51f,ray,Gold,5.86f);
      stroke(mid+f*7.52f,ray,1.88f,Pearl,6.52f,.47f);
    }
  }
  for(int i=-2;i<=2;i++){
    V a=q(52,2.78f*i,36);
    band(a,q(41+abs(i)*1.34f,2.47f*i,36.82f),1.47f,1.f,Ivory,f,1,.83f,6);
  }
  V top=ruby+up*39.41f,bottom=ruby-up*32.27f;
  for(int j=0;j<8;j++){
    float a=t*.86f+j*pi*.25f;
    V l=ruby+vec(a)*18.92f,m=ruby+vec(a+pi*.25f)*18.92f;
    float k=cosf(a+2.74f);
    tri(l,m,top,core?Ember:Fire,1.92f+1.67f*k);
    tri(l,m,bottom,Fire,.83f+1.31f*k);
    stroke(l,top,2.71f,Glow,4.22f+1.71f*k,.31f);
    stroke(l,bottom,1.94f,Fire,5.41f+.5f*k,.37f);
    if(j%3==0&&heat>.18f){
      V n=vec(a+.37f);
      V knot=mix(top,mix(l,m,.54f),.71f)+n*.75f;
      stroke(mix(top,l,.41f)+n,knot,heat*3.68f,Black,1.17f,.75f);
      stroke(knot,mix(bottom,m,.65f)+n,heat*2.75f,Black,1.21f,.49f);
    }
  }
  anchor(0,ruby);anchor(1,top);anchor(2,bottom);anchor(5,ruby);
  anchor(3,q(0,-25,6));anchor(4,q(0,25,6));
}
