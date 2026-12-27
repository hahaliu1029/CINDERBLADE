#pragma once
#include "shapes.h"
// Params are continuously integrated by the game. Attack clocks are sampled
// from simulation time so the exact contact pose survives hit stop.
// Carry speed limits across cancelled attacks. Control changes still apply to
// the root immediately. The weapon takes the shortest arc and the elbow is
// solved again after constraining a wrist, never stretched to fill the gap.
static Pose previous;
inline V limitTo(V origin,V goal,float d){
  V v=goal-origin;
  return v.len2()>d*d?origin+v.unit()*d:goal;
}
inline V steer(V a,V b,float angle){
  if(angle>=pi||a.dot(b)>=cosf(angle))return b;
  V tangent=b.plane(a);
  if(tangent.len2()<1e-6f)tangent=(abs(a.z)>.9f?X:up).plane(a);
  return a*cosf(angle)+tangent.unit()*sinf(angle);
}
static Pose pose(){
  Pose s{};
  float clock=params[0],a=params[1],gait=params[2],run=params[3],mv=params[4];
  s.kind=(int)params[5];
  float action=params[6],f=params[7],dash=params[8],special=params[9],rush=params[10],flinch=params[11];
  s.turning=params[12];s.step=params[13];s.air=params[14];
  const bool bow=s.kind==1,axe=s.kind==2;
  float ticks=hi(0.f,params[16])*60.f;
  bool continuous=ticks>0.f&&previous.kind==s.kind&&previous.head.z>0;
  const bool cancel=continuous&&(!action||dash>.01f||special>.01f||rush>.001f);
  const float breath=sinf(clock*2.9f),step=cosf(gait*tau*2-.8f);
  float arm=action>0?ramp(f,0,(!bow&&!axe&&action==1)?.173f:.201f)*(1.f-ramp(f,.62f,1)):0;
  float big=action==3?1.f:0;
  const float wind=ramp(f,-.07f,.2f),contact=ramp(f,.17f,.40f),sweep=ramp(f,.15f,.51f),recover=ramp(f,.50f,.89f);
  float phase=arm*(wind-contact);
  float spin=ramp(rush,0,.052f)*(1-ramp(rush,.94f,1));
  if(rush>0){a+=rush*tau*5;run*=1-.68f*spin;}
  // Transfer through the pivot foot on the finisher. Complete the rotation
  // before recovery; the finishing sword never folds through the torso.
  float pivot=!bow&&!axe&&action==3?ramp(f,.22f,.89f):0;
  a-=tau*pivot;
  // A cancelled pirouette used to lose the whole pivot in one sample. Carry
  // the orientation of the body (and therefore the cloak) through the cancel.
  // The input, displacement and strike clock still advance without delay.
  if(continuous){
    float arc=delta(previous.aim,a);
    if(previous.action==3&&action!=3&&!bow&&!axe&&arc>pi-.4f)arc-=tau;
    const float pace=ticks*(!cancel&&action==3?.84f:dash>.01f?.382f:.49f);
    if(abs(arc)>pace)a=previous.aim+(arc<0?-pace:pace);
  }
  const float targetDrag=(action==3?.95f:-.71f)*sq(sinf((a-params[1])*.5f));
  s.spin=continuous?mix(previous.spin,targetDrag,lo(1.f,.41f*ticks)):targetDrag;
  V forward=vec(a),right=turn(forward),move=vec(mv),side=turn(move);
  s.time=clock;s.aim=a;s.pace=gait;s.speed=run;s.dash=dash;s.action=action;s.heavy=big;
  s.look=forward;s.across=right;
  s.swing=arm;s.toss=0;s.load=0;
  s.flame=special;
  float lunge=arm*(contact-recover);
  float windUp=(1-bow)*phase;
  float stab=(!bow&&!axe)?lunge:0;
  float power=arm*(action==2?-1:1);
  float open=.66f+(.15f-.66f)*run+.17f*dash+windUp*.47f-lunge*.62f;
  if(bow)open+=arm*.78f;
  if(action==2&&!bow&&!axe)open=mix(open,-.16f+1.4f*sweep,arm);
  float recoil=flinch*.45f;
  const float theta=a+open;
  s.front=vec(theta);s.right=turn(s.front);
  // Avoid a hip inversion at the wrap from +pi to -pi while strafing.
  s.hipAxis=turn(vec(a+.48f+delta(a+.48f,mv)*run*.7f-.34f*stab));
  if(continuous){
    float cross=previous.hipAxis.cross(s.hipAxis).z;
    float dot=previous.hipAxis.dot(s.hipAxis);
    if(ticks*.64f<pi&&dot<cosf(ticks*.64f)){
      float arc=(cross<0?-1:1)*ticks*.64f;
      s.hipAxis=previous.hipAxis*cosf(arc)+turn(previous.hipAxis)*sinf(arc);
    }
  }
  float bob=run*(2+3.7f*step)+breath*(1-run)*.7f;
  float crouch=6.f*phase+stab*6+dash*11.f+flinch*4+special*6;
  s.duck=crouch;
  s.center=move*run*1.0f+forward*(2.f+12*stab+6*phase+13*dash-7*flinch)+up*(54+5*run+bob-crouch);
  s.hips=s.center;
  float lean=.185f+.18f*run+.44f*dash+stab*.21f-windUp*.12f-recoil;
  V posture=(up+forward*lean+move*run*.18f+right*(.04f-.16f*power)).unit();
  s.chest=s.hips+posture*31.f+up*(breath*.58f);
  s.neck=s.hips+posture*45.f+forward*2.3f+up*(breath*.54f);
  s.head=s.neck+up*14+forward*(5.5f+2.5f*run+2*dash)+right*flinch*3;
  s.down=posture;
  // Feet, knees, toes. A planted foot has zero world velocity over the
  // contact interval for a 164-unit cycle, the same unit used by the game.
  const float strideStart=30.f;
  for(int i=0;i<2;i++){
    float sideSign=(i==0?1.f:-1.f);
    float p=wrap(gait+i*.5f),swing=sat((p-.37f)/.63f);
    V hip=s.hips+s.hipAxis*(sideSign*9);
    s.leg[i]=hip;
    float swingLift=sinf(pi*swing);
    float x=p<.37f?strideStart-164*p:mix(-30.68f,strideStart,sstep(swing))-11*sinf(tau*swing);
    float sole=6.f+hi(0.f,swingLift)*(21.f+11*cosf(pi*swing));
    V walk=move*x+side*(sideSign*(8.4f+3*swingLift))+up*sole;
    float nr=forward.y*forward.y;
    V guard=forward*((i==0?-47.f+5*stab:42.f+13*stab)*(1-.36f*nr))+right*(sideSign*((i==0?18.f:9.f)+nr*19))+up*6;
    guard=mix(guard,forward*(sideSign*-13.f)+right*(sideSign*17.f)+up*(6.f+9.f*i),hi(spin,big*sinf(pi*pivot)));
    V ground=mix(guard,walk,run);
    V slide=forward*(i==0?-41.f:39.f)+right*(sideSign*(14.f))+up*(i?8.f:19.f);
    V foot=mix(ground,slide,dash);
    // The trailing sandal can rise on its toe during an extended lunge.
    V reach=foot-hip;
    if(reach.len2()>67.85f*67.85f)foot=hip+reach.unit()*67.85f;
    if(continuous){
      foot=limitTo(previous.foot[i],foot,ticks*24.f);
      foot=limitTo(hip,foot,67.9f);
    }
    V kneeAxis=mix((forward*.79f+right*(sideSign*1.08f)).unit(),move,run);
    V knee=chain(hip,foot,kneeAxis,34,34);
    s.knee[i]=knee;s.foot[i]=foot;
    float tipDown=hi(0.f,swingLift)*run;
    s.tip[i]=(mix((forward+right*(sideSign*(i==0?3.2f:.13f))).unit(),move,run)+up*(-1.5f*tipDown-.93f*dash*(1-i))).unit();
  }
  // Arms are solved from wrist targets. The hand for the string always
  // coincides with its nock. A thrown axe clears the palm during release.
  const V armBase=s.chest+posture*5.f;
  V lead=armBase-s.right*18.5f,trail=armBase+s.right*18.5f;
  s.arm[0]=trail;s.arm[1]=lead;
  float swingRun=cosf(gait*tau-.63f)*run;
  V t0=trail+forward*(-5.f+1.3f*breath)+right*16-up*36.f;
  V t1=lead+forward*30-right*3-up*29.5f;
  t0=mix(t0,trail+forward*(-27+15*swingRun)+right*12+up*(-19+9*swingRun),run);
  t1=mix(t1,lead+forward*(21-13*swingRun)-right*5+up*(-6+9*swingRun),run);
  t0=mix(t0,trail-forward*34+right*10-up*13,dash);
  t1=mix(t1,lead+forward*20-right*5-up*12,dash);
  s.weapon=(forward*.875f+right*.13f-up*.39f).unit();s.flat=up;
  if(bow){
    // Nock-to-grip changes continuously before the arrow is released.
    const float draw=ramp(f,.035f,.338f)*(1.f-ramp(f,.355f,.425f));
    const float raise=ramp(f,-.01f,.225f)*(1.f-ramp(f,.63f,1.f));
    float show=hi(raise,special);
    V grip=lead+forward*34+right*4-up*20;
    grip=mix(grip,lead+forward*(9-12*swingRun)-right*7-up*25,run);
    V direction=incline(forward,.015f+special*.97f);
    V pos=lead+direction*42.5f+right*6+up*4;
    t1=mix(grip,pos,show);
    V nock=t1-direction*(11.5f+ramp(f,.035f,.338f)*36.f);
    // The fingers let go. Only the string springs forward.
    V release=mix(nock,s.neck+right*20-forward*12+up*4,ramp(f,.334f,.55f));
    float drawHand=hi(ramp(f,-.032f,.259f)*(1.f-ramp(f,.56f,1.f))*arm,special);
    t0=mix(t0,release,drawHand);
    s.weapon=direction;
    s.flat=(up*1.f+right*(-.45f*run-.11f)).plane(direction).unit();
    s.load=draw*show;
  }else if(axe){
    float raise=ramp(f,-.038f,.233f);
    float throwOut=ramp(f,.196f,.355f);
    float hold=hi(arm,special);
    t0=mix(t0,trail+forward*6+right*16-up*30,1-run);
    V lift=trail+forward*(-15.f)+right*12+up*31.f;
    V cast=armBase+forward*35+right*11-up*(1+11*ramp(f,.4f,.83f));
    V goal=mix(mix(t0,lift,raise),cast,throwOut);
    if(special>0)goal=trail+forward*16+right*19+up*28;
    t0=mix(t0,goal,hold);
    s.toss=ramp(f,.355f,.388f)*(1-ramp(f,.696f,.89f));
    t1=mix(t1,lead+forward*29-right*8+up*3,phase);
    s.weapon=incline(vec(a+.32f*(1-hold)),mix(-.53f-1.89f*run,2.34f*raise-2.41f*throwOut+.88f*special,hold));
    s.flat=(up+right*(.45f*hold+.09f)).plane(s.weapon).unit();
  }else{
    // Alternate directions, transferring weight from the rear foot.
    float cut=ramp(f,.127f,.472f);
    float lift=ramp(f,.132f,.451f);
    // Diagonal overhand, rising backhand, then a horizontal pirouette.
    float slashAngle=action==2?-1.06f+1.58f*cut:1.35f-2.29f*cut;
    if(action==3)slashAngle=1.39f-1.78f*ramp(f,.064f,.403f)+ramp(f,.54f,.84f);
    V bladeAim=vec(a+slashAngle);
    V thrust=armBase+vec(a+slashAngle*.34f)*42+up*(action==2?-16.f+44*lift:25.f-53*lift)+right*5;
    V high=trail-forward*9+right*12+up*30;
    V strike=mix(high,thrust,ramp(f,.097f,.334f));
    if(action==2)strike=mix(lead-up*21+forward*12,thrust,ramp(f,.08f,.30f));
    if(action==3)strike=armBase+bladeAim*36+up*(1.f+8*cosf(f*tau))+right*9;
    t0=mix(t0,strike,arm);
    t1=mix(t1,lead-forward*6-right*18-up*22,arm*.85f);
    float el=action==3?.36f-.61f*cut:(action==2?-.58f+1.67f*lift:1.32f-2.30f*lift);
    float restYaw=.13f+hi(run,dash)*2.66f;
    float yaw=mix(restYaw,slashAngle,arm);
    float elev=mix(-.43f,el,arm);
    s.weapon=incline(vec(a+mix(yaw,2.59f,special)),mix(elev,.46f,special));
    t0=mix(t0,trail+forward*14+up*30,special);
    if(rush>0){
      s.weapon=mix(s.weapon,forward,spin).unit();
      t0=mix(t0,trail+forward*42+up*3,spin);t1=mix(t1,lead-forward*18-right*12-up*18,spin);
    }
    s.flat=(up*.9f+right*.4f).plane(s.weapon).unit();
  }
  for(int i=0;i<2;i++){
    V bone=s.arm[i],goal=i==0?t0:t1;
    if(continuous)goal=limitTo(previous.hand[i],goal,ticks*(cancel?18.f:31.f));
    float len=(goal-bone).len();
    if(len>44)goal=bone+(goal-bone)*(44.f/len);
    V pole=-forward*.84f+right*(i==0?1.f:-1.f)-up*.76f;
    s.hand[i]=goal;s.elbow[i]=chain(bone,goal,pole,22.5f,22.f);
  }
  if(continuous){
    float swingSpeed=cancel?.57f:(s.kind==0?.72f:1.09f);
    V weapon=steer(previous.weapon,s.weapon,ticks*swingSpeed);
    V broad=s.flat.plane(weapon);
    if(broad.len2()<.0001f)broad=previous.flat.plane(weapon);
    if(broad.len2()>.0001f)s.flat=broad.unit();
    s.weapon=weapon;
  }
  previous=s;
  anchor(0,s.head);anchor(1,s.hand[0]);anchor(2,s.hand[1]);anchor(3,s.foot[0]);anchor(4,s.foot[1]);
  return s;
}
