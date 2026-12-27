// Orthographic Z-buffer for small animated figures. All geometry is authored in
// right-handed 3D. Forward at angle zero is screen right, +y is towards us.
// No headers or heap required. Clang's WebAssembly and native targets both work.
#pragma once
using U = unsigned;
using U8 = unsigned char;
extern "C" float sinf(float),cosf(float),atan2f(float,float),powf(float,float),acosf(float),expf(float);
extern "C" void* memset(void* b,int k,__SIZE_TYPE__ n){
  auto p=(U8*)b; for(__SIZE_TYPE__ i=0;i<n;i++)p[i]=(U8)k;return b;
}
extern "C" void* memcpy(void* b,const void* a,__SIZE_TYPE__ n){
  auto p=(U8*)b;auto q=(U8 const*)a;for(__SIZE_TYPE__ i=0;i<n;i++)p[i]=q[i];return b;
}
constexpr float pi=3.14159265f,tau=pi*2;
inline float sq(float a){return a*a;}
inline float abs(float a){return __builtin_fabsf(a);}
inline float root(float a){return __builtin_sqrtf(a);}
template<class T> T lo(T a,T b){return a>b?b:a;}
template<class T> T hi(T a,T b){return a<b?b:a;}
inline float sat(float a){return hi(0.f,lo(1.f,a));}
inline float sstep(float a){a=sat(a);return a*a*(3.f-2.f*a);}
template<class T> T mix(T a, T b,float t){return a+(b-a)*t;}
inline float ramp(float x,float l,float h){return sstep((x-l)/(h-l));}
struct V{
  float x,y,z;
  V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
  V operator-(V a)const{return {x-a.x,y-a.y,z-a.z};}
  V operator-()const{return {-x,-y,-z};}
  V operator*(float f)const{return {x*f,y*f,z*f};}
  float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
  V cross(V q)const{return {y*q.z-z*q.y,z*q.x-x*q.z,x*q.y-y*q.x};}
  float len2()const{return x*x+y*y+z*z;}
  float len()const{return root(len2());}
  V unit()const{return *this*(1.f/root(hi(1e-9f,len2())));}
  V plane(V axis)const{return *this-axis*dot(axis);}
};
inline V operator*(float v,V p){return p*v;}
constexpr V up{0,0,1},X{1,0,0},Y{0,1,0};
inline V vec(float a){return {cosf(a),sinf(a),0};}
inline V turn(V a){return {-a.y,a.x,0};}
inline V incline(V v,float a){return v*cosf(a)+up*sinf(a);}
inline V rot(V v,V axis,float angle){
  const float s=sinf(angle),c=cosf(angle);
  return v*c+axis.cross(v)*s+axis*(axis.dot(v)*(1-c));
}
// The bands are purposefully asymmetric. The small, sharp hot bands give
// the blade, bronze, horsehair and skin different responses to the key light.
enum Mat : int {Void,Gold,Skin,Hair,Red,Iron,Leather,Black,Sun,Eye,Cloth,DarkGold,Edge,Ocean,Bone,Teal,Ember,Slate,Grain,SoftGold,Wine,Pearl,EyeSea,Wood,Scale,Fire,Ivory,Moss,Aura,Tallow,Ox,Fur,Hoof,Bronze,Shadow,Glow,Orchid,Amethyst,Ash,Seam,Basalt,Magmen,Mats};
static constexpr U inks[Mats][8]={
 {0,0,0,0,0,0,0,0},
 {0x110908,0x2a1109,0x69330c,0xb86516,0xea9724,0xffc34b,0xffe77b,0xfff9be}, // gold
 {0x120809,0x341210,0x70331a,0xa95127,0xd5793a,0xe99957,0xffbf74,0xffe8a6}, // skin
 {0x09050a,0x230413,0x510513,0x8d010d,0xcd0710,0xf51b14,0xff4122,0xff6e30},
 {0x080609,0x1a050c,0x3a020a,0x68030a,0xa30a09,0xde1c0d,0xf93713,0xff6c2a},
 {0x070811,0x100d19,0x211b22,0x393038,0x665557,0x95827b,0xe3c19c,0xfff2c1},
 {0x09060a,0x170c0c,0x291411,0x4d2616,0x784021,0xa35b24,0xc37c33,0xffb559},
 {0x090509,0x090509,0x090509,0x090509,0x090509,0x090509,0x0c0707,0x1c0908},
 {0xffdc4b,0xffeb8d,0xfff8c9,0xfff9db,0xfff9e0,0xffffeb,0xffffee,0xffffff},
 {0xff8c15,0xffbd18,0xffdb31,0xffeb50,0xfff973,0xfff8be,0xfffdd4,0xffffee},
 {0x05050a,0x0b080e,0x130d12,0x1d1520,0x30212b,0x45353a,0x705153,0x906f57},
 {0x080508,0x210d0a,0x47200e,0x763711,0x9a531c,0xd28b33,0xe5a642,0xffcd78},
 {0x642109,0xbd530c,0xff9418,0xffbc31,0xffd355,0xffe794,0xfffcbe,0xffffff},
 {0x032632,0x014549,0x007571,0x00a890,0x15deba,0x58f8cf,0x9affe9,0xd9ffff},
 {0x0c060c,0x261821,0x514139,0x776455,0xa08e71,0xd8cda1,0xece4bf,0xffffe4},
 {0x070711,0x0c1418,0x0d2c2c,0x165451,0x38827a,0x65b8a3,0x9ed5b4,0xe2ffed},
 {0x58080b,0x9b0a12,0xe51d09,0xff4711,0xff8019,0xffa91e,0xffea6c,0xfffbc5},
 {0x050608,0x09090d,0x101321,0x222434,0x373541,0x58545e,0x828088,0xc4b4ac},
 {0x180908,0x220b08,0x3b160a,0x5f2209,0x9b4310,0xd37318,0xf6a828,0xffce56},
 {0x35120c,0x773514,0x935423,0xc5751c,0xf9aa28,0xffdf71,0xffef96,0xfff9c5},
 {0x0a0308,0x140609,0x28070c,0x44080e,0x630d12,0x83121a,0xa02014,0xd23c20},
 {0x412115,0x954c12,0xb8771e,0xe6ab3a,0xffda69,0xffe78c,0xfff7c8,0xfffee5},
 {0x08deb2,0x38ffbf,0x91ffe7,0xacfff9,0xb6ffee,0xeaffff,0xeaffff,0xeaffff},
 {0x0a0411,0x291724,0x39261d,0x654023,0x885927,0xb58348,0xc5ae6e,0xe0d395},
 {0x100814,0x230d1c,0x421830,0x6b3853,0x935b8d,0xbb8ccc,0xdeb6e0,0xffe0ef},
 {0x7f0006,0xc80006,0xf01004,0xff3d07,0xff7512,0xffba27,0xffda49,0xffef99},
 {0x0a080a,0x21171a,0x4a3730,0x826350,0xaf9275,0xe0ca94,0xffebb4,0xfffcd9},
 {0x03080b,0x071116,0x0d252a,0x1d3c37,0x31695b,0x479787,0x81cbae,0xc7ecbe},
 {0x035446,0x008c71,0x00c895,0x0de6a7,0x18ffcc,0x72ffeb,0xd5fff4,0xf7ffff},
 {0x0e060a,0x291311,0x502419,0x894324,0xbc7643,0xe8ab6b,0xffdf88,0xffffd1},
 {0x0a070b,0x180e15,0x2a1721,0x4e2f30,0x704336,0x9e684b,0xcd9062,0xffb676},
 {0x06050a,0x0e0b14,0x1c101c,0x30202a,0x513342,0x704950,0xbd7862,0xffb478},
 {0x080409,0x110b11,0x2b2027,0x533539,0x826059,0xba8970,0xe0c893,0xffeaab},
 {0x0b0609,0x261310,0x532718,0x855022,0xb27a39,0xd8a353,0xfee385,0xfff3bb},
 {0x05040a,0x080611,0x161329,0x292037,0x413b50,0x6a5559,0x917268,0xd4a684},
 {0xef1c08,0xff4313,0xff6d18,0xff951f,0xffc02a,0xffd186,0xffe7b3,0xffffed},
 {0x09040e,0x190a27,0x30133c,0x50235f,0x783387,0xbc4ace,0xe6a8ff,0xfff3ff},
 {0x4b0c62,0x7e11ae,0x9e2ceb,0xcd65ff,0xe67dff,0xf8b1ff,0xffe1ff,0xfffaff},
 {0x070405,0x160712,0x34121d,0x68211e,0x89331f,0xae4a37,0xe26d4b,0xffc089},
 {0x101019,0x252332,0x38384a,0x596076,0x728498,0xabb2b7,0xd1dbcb,0xfffbc9},
 {0x090509,0x100610,0x1d0d17,0x2f1420,0x482128,0x672b28,0x934338,0xe78358},
 {0x0b0409,0x1a0812,0x310e14,0x651315,0x9b1915,0xd52810,0xff4925,0xffba73}
};
static U palette[Mats][256];
static bool prepared=false;
static constexpr int w0=304,h0=282,ax=152,ay=211;
static constexpr int maxW=w0*3,maxH=h0*3,N=maxW*maxH;
static int W,H; static float scale;
static U color[N],result[N],footprint[152*106];
static float depth[N];
static int minx,maxx,miny,maxy;
static int triangles=0;
static float tilt=.548f,lift=.83647f;
static V eye{0,.83647f,.548f};
inline U pack(int r,int g,int b){return r|(g<<8)|(b<<16);}
static void prepare(){
  for(int i=0;i<Mats;i++)for(int j=0;j<256;j++){
    float m=j*(1.f/32.f);int k=lo(6,(int)m);
    float t=sat((m-k-.74f)*4.1f)*.68f+sat(m-k)*.32f;
    U a=inks[i][k],b=inks[i][k+1];
    auto c=[&](int shift){return int(mix(float((a>>shift)&255),float((b>>shift)&255),t)+.5f);};
    palette[i][j]=pack(c(16),c(8),c(0))|(U(i)<<24);
  }
  prepared=true;
}
static void start(float s){
  if(!prepared)prepare();
  scale=s; W=int(w0*s);H=int(h0*s);triangles=0;
  minx=W;maxx=0;miny=H;maxy=0;
  for(int i=0;i<W*H;i++)depth[i]=-500.f;
}
struct Point{float x,y,z,k;};
// The accelerated path emits a single interleaved triangle stream. Coordinates
// are in stage units before the packing transform. Every face has one metal
// index and three independent luminance samples, shared with the CPU path.
struct Vertex{float x,y,z,k;};
constexpr int capacity=490000;
static Vertex buffer[capacity];
static int count=0;
static float ox=0,oy=0;
static bool emit=false;
inline void append(Point p,Mat m){
  buffer[count++]={ox+p.x*.5f,oy+p.y*.5f,p.z,int(m)*512.f+128.f+hi(0.f,lo(255.f,p.k))};
}
static float localScale=1.f;
inline V projected(V v){v=v*localScale;return {v.x+ax,v.y*tilt-v.z*lift+ay,v.dot(eye)};}
inline Point project(V v,float k){V p=projected(v);return {p.x*scale,p.y*scale,p.z,k*32.f};}
inline float shade(V n,Mat mat){
  const float l=n.dot({-.498f,.173f,.8501f});
  float d=n.dot(eye);
  const float back=n.dot({.85f,-.458f,.265f});
  float value=-.16f+5.9f*l+.36f*d;
  const float metal=(mat==Gold||mat==DarkGold||mat==Iron||mat==SoftGold||mat==Edge||mat==Ocean||mat==Pearl||mat==Bronze||mat==Seam);
  if(metal){
    float spec=sat(n.dot({-.28f,.63f,.7245f}));
    float sp=sq(sq(spec));
    value+=3.48f*sp*sp*sp + 2.67f*sat(1-abs(l-.25f)*10)-.89f;
    value=hi(value,back*7.5f-2.f);
    value=hi(value,6.6f*sat((.21f-abs(d))*5.1f));
  }else{
    value+=2.15f*sq(sq(sat(l)))-.22f;
    value=hi(value,back*6.f-1.4f);
    if(mat==Hair||mat==Red)value+=.23f;
    if(mat==Skin)value+=.39f;
  }
  return value;
}
// Degenerate triangles occur at the points of hair locks and blade tips.
inline void paint(Point a,Point b,Point c,Mat m){
  const float dx=b.x-a.x,dy=b.y-a.y,dx2=c.x-a.x,dy2=c.y-a.y;
  const float det=dx*dy2-dx2*dy;
  if(abs(det)<.015f)return;
  int x0=hi(2,(int)lo(a.x,lo(b.x,c.x))),y0=hi(2,(int)lo(a.y,lo(b.y,c.y)));
  int x1=lo(W-3,(int)hi(a.x,hi(b.x,c.x))), y1=lo(H-3,(int)hi(a.y,hi(b.y,c.y)));
  if(x0>x1||y0>y1)return;
  minx=lo(minx,x0);maxx=hi(maxx,x1);miny=lo(miny,y0);maxy=hi(maxy,y1);
  triangles++;
  if(emit){
    if(count+3<=capacity){append(a,m);append(b,m);append(c,m);}
    return;
  }
  const float inv=1.f/det;
  const float u=dy2*inv,v=-dy*inv,u2=-dx2*inv,v2=dx*inv;
  float dz1=b.z-a.z,dz2=c.z-a.z,dk1=b.k-a.k,dk2=c.k-a.k;
  const U* ramp=palette[m];
  for(int y=y0;y<=y1;y++){
    const float yy=y+.5f-a.y,xx=x0+.5f-a.x;
    float l=u*xx+u2*yy,r=v*xx+v2*yy;
    int idx=y*W+x0;
    for(int x=x0;x<=x1;x++,l+=u,r+=v,idx++){
      if((l>=-.00005f)&(r>=-.00005f)&(l+r<=1.00005f)){
        float z=a.z+l*dz1+r*dz2;
        if(z>depth[idx]){
          int k=(int)(a.k+l*dk1+r*dk2);
          depth[idx]=z;color[idx]=ramp[lo(255,hi(0,k))];
        }
      }
    }
  }
}
inline void tri(V a,V b,V c,Mat m,float k=-20){
  if(k< -8){V normal=(b-a).cross(c-a).unit();if(normal.dot(eye)<0)normal=-normal;k=shade(normal,m);}
  paint(project(a,k),project(b,k),project(c,k),m);
}
inline void quad(V a,V b,V c,V d,Mat m,float k=-20){
  tri(a,b,c,m,k);tri(a,c,d,m,k);
}
inline U ink(U c,U k){return (((c&0xff00ff)*k>>8)&0xff00ff)|(((c&0x00ff00)*k>>8)&0x00ff00);}
static U* finish(){
  const int d=hi(1,int(scale*1.2f+.47f)),dy=W*d;
  const U outline=0xff09050a;
  memset(result,0,W*H*4);
  memset(footprint,0,sizeof(footprint));
  for(int y=hi(d,miny-d);y<=lo(H-d-1,maxy+d);y++){
    const int end=y*W+lo(W-d-1,maxx+d);
    for(int i=y*W+hi(d,minx-d);i<=end;i++){
      float z=depth[i];
      float rear=hi(hi(depth[i-d],depth[i+d]),hi(depth[i-dy],depth[i+dy]));
      if(z<=-500){
        if(rear>-500)result[i]=outline;
        continue;
      }
      U c=color[i];int material=c>>24;
      const bool luminous=material==Sun||material==Eye||material==EyeSea||material==Fire||material==Aura||material==Glow||material==Amethyst;
      // Dry, tapered internal ink for crossing limbs. Preserve hot edge glints.
      if(!luminous){
        const float gap=rear-z;
        if(gap>3.8f)c=ink(c,(material==Gold||material==Edge)?84:44);
        else if(gap>1.8f)c=ink(c,146);
        else if((material==Gold||material==Skin||material==Iron)&&
          (((color[i-W]^c)>>24)&&depth[i-W]>z-1.1f))c=ink(c,166);
        if(y>=7*d&&i%W>=5*d&&material!=Hair&&material!=Black){
          // Three near-field contact samples under the key, with a short
          // penumbra; moving surfaces stay attached to their occlusion.
          float occ=sat((depth[i-2*dy-d]-z-2.2f)*.29f)
              +sat((depth[i-4*dy-3*d]-z-4.2f)*.22f)
              +sat((depth[i-7*dy-5*d]-z-7.6f)*.17f);
          if(occ>.05f)c=ink(c,255-int(occ*52.f));
        }
      }
      result[i]=c|0xff000000;
      // Reconstruct world height and project a second time, onto the
      // stone floor. A low resolution map keeps the penumbra soft.
      int x=i%W;
      float sy=(y+.5f)/scale-ay,px=(x+.5f)/scale-ax;
      float wy=sy*tilt+z*lift,wz=z*tilt-sy*lift;
      int tx=int(76+(px+.40f*wz)*.5f),ty=int(59+(.55f*wy-.17f*wz)*.5f);
      if(unsigned(tx)<152&&unsigned(ty)<106)footprint[ty*152+tx]=0xff0d060b;
    }
  }
  return result;
}
