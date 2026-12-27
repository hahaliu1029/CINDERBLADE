#pragma once
#include "pit.h"
// Ivory skull with real orbital cavities, two staggered rows of teeth and a
// visible jaw hinge. Fine lines face away from the camera as the skull turns.
static void skull(V p,V look,float gap,bool hot){
  V r=turn(look),f=incline(look,-.18f),u=f.cross(r);
  auto pt=[&](float x,float y,float z){return p+(f*x+r*y+u*z)*1.08f;};
  const Slice cran[]={{0,3,4},{.17f,9.2f,9.1f},{.45f,11.2f,10.7f},{.69f,10.f,10.4f},{.88f,7.7f,7.4f},{1,3,2.8f},{1.012f,0,0}};
  loft(p-f*1.5f-u*8,p-f*2.f+u*12,f,Ivory,cran,12,.45f);
  // A fractured frontal plate. Neither the crack nor the sockets are
  // billboards: they follow the skull through the turn.
  V crown=pt(1.68f,-2.15f,11.85f),rift=pt(5.53f,-1.83f,9.37f);
  stroke(crown,rift,1.38f,Leather,1.02f,.57f);
  stroke(rift,pt(6.27f,-4.65f,8.47f),1.1f,Leather,1.2f);
  stroke(pt(6.27f,-4.65f,8.47f),pt(7.85f,-3.24f,6.24f),1.22f,Black);
  auto flare=hot?Glow:Aura;
  for(int i=-1;i<=1;i+=2){
    float z=i;
    V orbit=pt(7.02f,5.72f*z,.13f),brow=pt(9.35f,1.f*z,2.65f);
    almond(orbit-f*3.1f-u,orbit+f*4.34f+u*.23f,4.75f,4.5f,r,Black,0,8);
    V outer=pt(7.95f,z*10.36f,4.56f);
    almond(outer,brow+f*1.74f,1.85f,2.37f,u,Bone,.21f);
    stroke(outer+u*1.2f+f*2,brow+f*3.6f+u*.72f,1.85f,Pearl,6.9f,.22f);
    V ledge=pt(10.1f,6.7f*z,-3.45f);
    almond(ledge,pt(4,10*z,-3),2.54f,2.5f,u,Ivory,.69f);
    V flame=pt(11.42f,5.4f*z,-.72f);
    gem(flame,1.36f,3.21f,1.44f,f,flare,7);
    tri(flame+u*.92f+r*3.3f*z,flame-u*2.36f,flame-r*2.72f*z,flare,3.69f);
    stroke(flame-r*2.67f*z,flame+r*3.17f*z+u*1.09f,1.67f,flare,4.5f,.76f);
    almond(pt(7,8*z,-4),pt(8,4.37f*z,-7.6f),1.95f,2.5f,u,Ivory);
    V jaw=pt(8.35f,4.42f*z,-11.2f-gap);
    band(pt(1.24f,8.8f*z,-3.2f),jaw,2.62f,2.12f,Ivory,u,1,.15f,7);
    stroke(pt(6.5f,z*7.f,7.1f),pt(4.7f,z*8.6f,6.42f),1.08f,Black);
  }
  gem(pt(8.65f,0,-5.12f),4.f,6.4f,3.22f,r,Ivory);
  stroke(pt(11.39f,0,1.99f),pt(12.65f,0,-5.47f),2.f,Bone,5.9f);
  tri(pt(12,0,-.21f),pt(12.78f,-1.73f,-5.42f),pt(12.78f,1.95f,-5.42f),Black);
  V jaw=pt(9.f,0,-11.5f-gap);
  almond(jaw-r*5.8f,jaw+r*5.8f,2.32f,2.12f,f,Ivory,.45f);
  gem(pt(8,0,-8.43f-gap*.5f),3.34f,6.1f,2.6f+gap*.65f,f,Black,6);
  for(int n=-2;n<=2;n++){
    V a=pt(12.2f-.17f*n*n,1.98f*n,-6.84f);
    stroke(a,a-u*(2.29f+.32f*(n&1)),1.79f,Ivory,6.5f,.75f);
    stroke(a-u*(3.77f+gap),a-u*(2.95f+gap),1.6f,Ivory,5.7f,.76f);
  }
}
static void scythe(V grip,V axis,V curve){
  V d=axis.unit(),t=curve.plane(d).unit(),b=d.cross(t);
  auto q=[&](float x,float y=0,float z=0){return grip+d*x+t*y+b*z;};
  band(q(-10),q(12),2.21f,2.21f,Wood,t);
  sphere(q(-11.9f),3.2f,Bronze);
  almond(q(10,-6),q(10,6),3.84f,3.2f,d,Bronze,.3f,7);
  sphere(q(10,0,3),2.22f,Moss);
  V o[4];
  anchor(5,q(65,13));
  for(int i=0;i<=12;i++){
    float a=i/12.f,h=53*a;
    float bend=16.f*a*a*a-2.f*sinf(pi*a);
    float thick=(.4f+1.5f*a)*11*(1-a*a);
    V p[4]={q(11+h,bend-thick),q(11+h,bend-.34f*thick),q(11+h,bend+thick*.46f),q(11+h,bend+thick*.78f)};
    if(i)for(int j=0;j<3;j++){
      float tone=j==0?3.2f+a*2:j==1?4.31f+1.12f*sinf(a*7.f):7.21f;
      quad(o[j],o[j+1],p[j+1],p[j],j==0?Hoof:j==1?Bronze:Ivory,tone);
      if(j==2)stroke(o[3]+eye*.31f,p[3]+eye*.29f,1.44f,Pearl,7.f,.6f);
      if(j==1&&i%3==2)tri(o[0]+eye*.4f,p[0]+eye*.41f,p[1]+eye*.41f,Black,2.f);
    }
    for(int j=0;j<4;j++)o[j]=p[j];
  }
}
static void sentinel(const Enemy& e){
  const float wave=e.time*5.32f+e.seed*3.54f;
  const float walk=e.run,brace=e.load,reach=e.press;
  V f=e.f,r=e.r;
  V front=vec(e.angle+.21f-1.05f*brace+.62f*reach-.12f*walk),right=turn(front);
  float stride=cosf(e.gait*tau-.38f);
  V hip=f*(-4+8*reach+5*walk)+up*(51+e.breathe*1.1f+(3+2.5f*cosf(e.gait*tau*2-.6f))*walk-brace*1.4f-reach*4.f);
  V posture=(up+f*(.43f+.28f*walk-.24f*brace-.63f*e.stagger+.29f*reach)-r*.05f).unit();
  V chest=hip+posture*34.f;
  V collar=chest+posture*12.f+f*4.f;
  V head=collar+f*11.f+up*(6.68f+brace*3+e.breathe*.61f);
  V axis=turn(vec(e.angle+.22f+walk*stride*.29f));
  // Tibia, fibula, patellar discs and metal wraps.
  for(int i=0;i<2;i++){
    float hand=i?-1.f:1.f;
    V leg=hip+axis*(hand*9.f);
    V base=f*(-hand*(32+7*reach)*(1.f-.48f*sq(f.y)))+r*(hand*(18+sq(f.y)*8.f))+up*5;
    V foot=mix(base,runFoot(e,i,129.f,hand*9.25f,19,5),walk);
    foot=limitTo(leg,foot,66.f);
    V toe=mix((f+r*hand*(i?.17f:1.4f)).unit(),e.move,walk).unit();
    V knee=twoJoint(leg,foot,(f+r*hand*(1.03f-.92f*walk)).unit(),33.5f,33.9f);
    const Slice thigh[]={{0,4.66f,4.1f},{.26f,3.36f,3.6f},{.64f,2.88f,2.72f},{.86f,3.45f,4.f},{1,5.1f,4.15f}};
    loft(leg,knee,f,Bone,thigh,8,.58f);
    for(int b=0;b<2;b++){
      float t=.57f+b*.13f;
      band(mix(leg,knee,t),mix(leg,knee,t+.087f),3.52f,4.03f,b?Bronze:Leather,f);
    }
    V lateral=axis*hand;
    stroke(mix(leg,knee,.16f)+lateral*3.59f,mix(leg,knee,.54f)+lateral*3.12f,1.55f,Ivory,6.35f,.22f);
    gem(leg,5.54f,4.48f,5.5f,f,Ivory,7);
    gem(knee,4.97f,4.38f,4.27f,axis,Bone,7);
    for(int j=0;j<2;j++){
      V offset=r*(j?2.1f:-1.5f);
      band(knee+offset,foot+offset,1.91f,1.8f,Ivory,f,1,.23f,6);
    }
    plate(knee,knee*.69f+foot*.31f,f,6.8f,6.92f,Moss);
    band(mix(knee,foot,.69f),foot,5.07f,3.91f,Moss,f);
    for(int k=0;k<2;k++){
      float t=.64f+.18f*k;
      band(mix(knee,foot,t),mix(knee,foot,t+.12f),4.27f,5.91f,Bronze,f);
    }
    sphere(foot,4.8f,Bone);
    V end=foot+toe*12-up*2.13f;
    almond(foot-toe*4,end,3.9f,4.43f,up,Leather);
    band(foot-up*2.2f,end+toe*1.3f-up,2.16f,1.97f,Black,up,2.f);
    for(int b=0;b<3;b++){
      V q=mix(foot,end,b*.3f+.18f)+up*2.04f;
      band(q-toe*1.46f,q+toe*.34f,2.48f,2.37f,b==2?Bronze:Bone,up,1.92f,.3f,7);
    }
    for(int j=-2;j<=2;j++)stroke(end+turn(toe)*1.93f*j,end+toe*(6.5f-.47f*j*j)+turn(toe)*2.36f*j,2.4f,Ivory,4.83f,.56f);
    anchor(i+3,foot);
  }
  streamers(hip,front,e,Moss,Shadow,15.f,42);
  for(int j=0;j<7;j++){
    float v=j/3.f-1;
    V p=hip+front*(11-4*v*v)+right*v*16;
    V mid=p+front*(v*v*6+3)-up*(11+1.7f*cosf(j*4.f));
    V tip=mid+right*(7.f*sinf(wave*.47f+j*4.7f)+v*7)-up*(13+10*cosf(j*7.83f))+f*(8*v*v-21*walk);
    clothStrip(p,mid,tip,right+up*(.3f*sinf(j)),5.36f,.4f,j%2?Moss:Teal,3.74f-.7f*sinf(j*5.14f));
  }
  // The vertebral column and negative spaces between the five ribs.
  almond(hip-up*7,hip+posture*9,14.35f,11.56f,axis,Bone);
  for(int i=0;i<9;i++){
    V a=mix(hip,chest,(i+.1f)/8.7f)-front*6;
    band(a,a+posture*3.3f,4.61f,3.64f,Bone,right,1,.23f,6);
  }
  almond(chest-posture*17,chest+posture*10,13.7f,8.1f,right,Black);
  for(int i=-1;i<=1;i+=2){
    for(int j=0;j<5;j++){
      float k=j*4.28f,rad=16.69f-.47f*(j-2.f)*(j-2.f);
      V start=chest+posture*(6-k)-front*6;
      V b=start+right*rad*i+front*7.f;
      V c=start+front*17.f+right*2.f*i-posture*(6+2*(j==4));
      band(start,b,1.72f,1.87f,Ivory,up,1,.44f,6);
      band(b,c,1.93f,1.32f,Ivory,up,1,.99f,6);
      stroke(b+front*.92f+right*(i*1.63f),c+front*1.63f,1.48f,Pearl,6.5f,.2f);
    }
  }
  band(chest+front*11+posture*5,chest+front*10-posture*17,2.9f,1.7f,Ivory,right);
  band(collar-posture*7,head,5.8f,5.6f,Bone,axis);
  band(hip-up*2,hip+up*5,17,15,Leather,right,.78f,1,10);
  band(hip+up*5,hip+up*7,16.57f,16.18f,Bronze,right,.79f,.73f,10);
  V brooch=hip+front*14+up*2.1f;
  gem(brooch,5.2f,3.2f,6.2f,right,Bronze);sphere(brooch+front*3.8f,2.9f,Moss);
  anchor(0,head);
  for(int i=0;i<2;i++){
    float sign=i?-1.f:1.f;
    V root=chest+right*(sign*18.f)+up*5.4f;
    bool armed=i==0;
    V palm=armed?root+f*25+r*8-up*39:root-f*29-r*23-up*31;
    V moving=armed?root+f*(12+27*stride)+r*17-up*25:root-f*(25+26*stride)-r*17-up*(19+11*stride);
    palm=mix(palm,moving,walk);
    palm=mix(palm,armed?root-f*15+r*12+up*37:root+f*34-r*17-up*8,brace);
    palm=mix(palm,armed?root+f*47-r*13-up*8:root-f*24-r*16-up*17,reach);
    palm=limitTo(root,palm,48.6f);
    V elbow=twoJoint(root,palm,(-f+r*sign-up*.23f).unit(),24.52f,25.1f);
    V dir=(palm-elbow).unit();
    band(root,elbow,3.72f,2.8f,Ivory,front,1,.37f,7);
    band(elbow+right*2,palm+right*1,2.22f,1.8f,Bone,f);
    band(elbow-right*2,palm-right*1,2.11f,1.92f,Ivory,f);
    gem(elbow,4.68f,5.07f,4.8f,r,Bronze,7);
    plate(elbow+dir*2,palm-dir*6,r,5.59f,5.1f,Moss);
    if(!i||e.elite){
      plate(root+up*13,root+right*sign*10-up*5,front,15.26f,14.6f,Moss);
      V side=right*sign;
      band(root+up*1,root+up*3,14.89f,14.57f,Bronze,front,1,.4f,12);
      gem(root+side*6+up*5,12.45f,11.14f,8.6f,front,Teal,10);
      for(int bandNo=-2;bandNo<=2;bandNo++){
        V pin=root+side*4.f+up*(14.1f-bandNo*bandNo*.82f)+front*bandNo*4.3f;
        V lip=root+side*17.f+up*(3.f-bandNo*bandNo)+front*bandNo*5.82f;
        stroke(pin,lip,2.2f,Bronze,bandNo==0?6.3f:3.52f,.87f);
        stroke(pin+front,lip+front,1.31f,Black,1.53f,.87f);
        sphere(lip,1.88f,Bronze);
      }
      for(int j=0;j<3;j++){
        V base=root+right*(sign*(12+j*2.4f))+up*6+front*((j-1)*7);
        taper(base,base+up*3,base+right*sign*(7+2*j)+up*8,2.79f,.2f,Bronze,f,3);
      }
    }else plate(root+up*8,root+sign*right*3-up*4,front,8.f,8.6f,Teal);
    anchor(i+1,palm);
    gem(palm,4.31f,4.27f,5.28f,f,Bone);
    for(int j=-1;j<3;j++){
      V a=palm+f*(j-1)*1.93f+right*(sign*2.4f);
      V b=a+dir*7.f-f*1.56f;
      V c=b+f*2.83f-r*sign*5.f;
      stroke(a,b,1.7f,Ivory,5.8f,.73f);
      stroke(b,c,1.5f,Ivory,5.8f,.43f);
    }
    if(armed){
      float angle=e.angle+.36f+.12f*walk-.78f*brace-.67f*reach;
      float elev=-.64f+.21f*walk+3.18f*brace+.08f*reach;
      scythe(palm,incline(vec(angle),elev),f*(-sinf(elev))+up*cosf(elev)+r*.19f);
    }
  }
  bool hot=e.elite>.5f;
  skull(head,f,.21f+e.breathe*.19f+2.71f*(brace+reach),hot);
  for(int i=-1;i<=1;i+=2){
    V flick=head-f*3.7f+r*i*9.4f+up*2;
    anchor(i<0?6:7,flick);
    V stream=(-f+r*i*.1f+up*(.36f+.16f*(1-walk))).unit();
    torch(flick,stream,(up+r*i*.54f).unit(),16.f+4*walk+2*i,3.74f,wave+i*.52f,hot?Fire:Ocean,hot?Glow:Aura,.43f);
  }
}
