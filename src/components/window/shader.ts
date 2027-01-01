/**
 * The train window: what is outside (four strips at their own distances), the
 * rain on the pane, the breath on the inside of it, and the cabin's own
 * reflection. One pass, one quad.
 */
export const VERT = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`;

export const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 outColor;
uniform vec2 uRes;
uniform float uTime, uDist, uSpeed, uFog, uRain, uMoon, uTunnel, uReflect, uBreath;
uniform vec3 uZenith, uHorizon;
uniform vec4 uPlat;            // the two platforms in reach, as [from,to] metres along the line
uniform sampler2D uFar, uMid, uNear, uPlatform, uRefl, uMask;

float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }

// A strip of scenery L metres long, smeared sideways by the distance covered in a frame.
vec4 strip(sampler2D s, float x, float L, float v, float smear, float lod){
  if(v>1.) return vec4(0.);
  v=max(v,.004);
  vec4 c=vec4(0.);
  for(int i=0;i<5;i++) c+=textureLod(s,vec2((x+smear*(float(i)*.25-.5))/L,v),lod);
  return c*.2;
}

vec3 outside(vec2 p, float lod){
  float a=uRes.x/uRes.y, sx=(p.x-.5)*a, smear=uSpeed*.034;
  // sky
  float y=clamp(p.y,0.,1.);
  vec3 c=mix(uHorizon,uZenith,smoothstep(.12,.85,y));
  if(uMoon>0. && lod<3.5){
    vec2 q=vec2(sx*7.+uDist*.0004,y*7.)*7.; float st=h2(floor(q)); vec2 o=fract(q)-.5;
    c+=step(.965,st)*smoothstep(.11,.0,length(o))*uMoon*.8*smoothstep(.35,.7,y);
  }
  if(uMoon>0.){ float d=length(vec2(sx-.18*a,y-.80)); c+=vec3(1.,.94,.80)*(smoothstep(.040,.036,d)+.16*exp(-d*9.))*uMoon; }
  vec3 amb=mix(uHorizon,uZenith,.4);
  // far hills and the town under them
  float vf=(y*84.-4.)/110.;
  vec4 f=strip(uFar,sx*84.+uDist*.10,700.,vf,smear*.10,lod); c=c*(1.-f.a)+f.rgb+amb*f.a*.34;
  c+=textureLod(uFar,vec2((sx*84.+uDist*.10)/700.,max(vf,.004)),5.5).rgb*.55;
  // a mist lying between the hills and the houses
  c=mix(c,uHorizon*1.15,.30*smoothstep(.42,.05,y));
  // houses
  float vm=(y*19.+1.1)/27.;
  vec4 m=strip(uMid,sx*19.+uDist*.30,170.,vm,smear*.30,lod); c=c*(1.-m.a)+m.rgb*1.25+amb*m.a*.10;
  c+=textureLod(uMid,vec2((sx*19.+uDist*.30)/170.,max(vm,.004)),5.).rgb*.45;
  // the line's own poles and hedges, close by
  float vn_=(y*9.)/10.1;
  vec4 n=strip(uNear,sx*9.+uDist*.62,64.,vn_,smear*.62,lod); c=c*(1.-n.a)+n.rgb;
  // a platform, when there is one
  float wx=sx*4.1+uDist;
  float on=max(smoothstep(uPlat.x-.4,uPlat.x,wx)*smoothstep(uPlat.y+.4,uPlat.y,wx), smoothstep(uPlat.z-.4,uPlat.z,wx)*smoothstep(uPlat.w+.4,uPlat.w,wx));
  if(on>0.){
    float vp=mix(.085,.835,y);
    vec3 pl=strip(uPlatform,wx,24.,vp,smear,lod).rgb;
    pl=pl*pl*1.25+pl*.22+textureLod(uPlatform,vec2(wx/24.,vp),5.5).rgb*.16;
    // the station at night: dim, its colours held back, its lights never brighter than the words
    pl=mix(vec3(dot(pl,vec3(.3,.59,.11))),pl,.62)*.72; pl=pl/(1.+max(0.,max(pl.r,max(pl.g,pl.b))-.22)*1.5);
    c=mix(c,pl,on);
  }
  // tunnel: concrete, and a lamp every so often
  if(uTunnel>0.){
    float tx=sx*5.+uDist*1.; float k=fract(tx/26.)-.5; float len=.02+smear*.05;
    float lamp=smoothstep(len+.012,len*.6,abs(k))*smoothstep(.06,.0,abs(y-.66));
    float halo=exp(-abs(k)*16./(1.+smear))*exp(-abs(y-.66)*5.);
    vec3 w=vec3(.018,.019,.020)*(.6+.8*vn(vec2(tx*.4,y*22.)))+vec3(1.,.66,.34)*(lamp*1.3+halo*.16)+vec3(.05,.045,.04)*smoothstep(.02,.0,abs(y-.30));
    c=mix(c,w,uTunnel);
  }
  return c;
}

// Water on the pane: xy = how it bends the view, z = how much water is here.
vec3 water(vec2 p, float t){
  vec3 o=vec3(0.); float a=uRes.x/uRes.y; vec2 q=vec2(p.x*a,p.y);
  // beads that sit still, in two sizes, each drying out and coming back
  for(int k=0;k<2;k++){
    float s=k==0?15.:31.; vec2 g=q*s+float(k)*7.3, id=floor(g), f=fract(g)-.5; float r=h2(id+float(k)*19.);
    vec2 c=(vec2(h2(id+3.1),h2(id+8.7))-.5)*.55; float age=fract(t*.021*(.5+r)+r*9.);
    float R=(k==0?.24:.27)*smoothstep(0.,.25,age)*smoothstep(1.,.7,age)*step(r,uRain*.62);
    vec2 d=(f-c)*vec2(1.,.86); float m=smoothstep(R,R*.72,length(d));
    if(R>.01 && m>o.z) o=vec3(d/max(R,.01),m);
  }
  // drops that lose their grip and run, leaving a broken track
  float cols=9.; float x=q.x*cols, ci=floor(x); float r=h1(ci+2.3);
  if(r<uRain*.8){
    float cyc=t*(.045+.05*h1(ci+5.))+r*7.; float n=floor(cyc), ph=fract(cyc); float r2=h2(vec2(ci,n));
    float fall=ph+.05*sin(ph*21.+r2*6.); float yd=1.12-fall*1.3;
    float cx=ci+.5+(r2-.5)*.5+.10*sin(p.y*17.+r2*9.)+.05*sin(p.y*41.);
    vec2 d=vec2(x-cx,(p.y-yd)*cols*(p.y>yd?.62:1.)); float m=smoothstep(.19,.12,length(d));
    if(m>o.z) o=vec3(d/.19,m);
    float above=smoothstep(yd,yd+.03,p.y)*smoothstep(yd+.62,yd+.05,p.y); float w=abs(x-cx);
    vec2 b=vec2(x-cx,fract(p.y*cols*2.6)-.5); float bd=smoothstep(.085,.05,length(b))*above*step(.35,h2(vec2(ci,floor(p.y*cols*2.6))));
    if(bd>o.z) o=vec3(b/.085,bd);
    o.z=max(o.z,0.); if(o.z<.01) o.xy=vec2(sign(x-cx)*smoothstep(.10,.0,w)*above*.25,0.);
  }
  return o;
}

void main(){
  vec2 p=uv; float t=uTime;
  vec3 w=uRain>0.?water(p,t):vec3(0.);
  // where a finger has been: an uneven edge, and a film of water left inside it
  vec2 px=p*uRes/min(uRes.x,uRes.y);
  vec2 wob=vec2(vn(px*34.)-.5,vn(px*34.+9.)-.5)*.007+vec2(vn(px*120.)-.5,vn(px*120.+5.)-.5)*.003;
  vec2 mp=p+wob*min(uRes.x,uRes.y)/uRes;
  float mask=texture(uMask,vec2(mp.x,1.-mp.y)).r;
  float edge=vn(px*70.);
  float clear=smoothstep(.16+.20*edge,.52+.22*edge,mask);
  float film=.16*vn(px*vec2(90.,16.))+.14*smoothstep(.55,.9,vn(px*26.+3.));
  clear*=1.-film;
  // the rain is on the far side: written letters stay clean of it
  w*=1.-.85*clear*uFog;
  float fog=uFog*(1.-clear)*(.70+.20*vn(px*3.3)+.14*vn(px*9.))*(1.-.16*smoothstep(.52,.85,vn(px*vec2(30.,2.2))))*(1.-.35*smoothstep(.72,1.,p.y));
  float br=smoothstep(1.12,.62,length((p-vec2(.5,.56))/vec2(.60,.56))+.16*(vn(p*5.)-.5)+.05*(vn(p*23.)-.5));
  fog*=mix(1.,br,uBreath);
  fog*=1.-.10*w.z*uRain;
  vec3 sharp=outside(p+w.xy*.008*(1.-w.z),uRain>0.?.6:0.);
  vec3 c=sharp;
  if(w.z>.01){
    vec3 b=outside(p-w.xy*vec2(.085,.14),2.2);
    float rim=dot(w.xy,w.xy); b=b*(1.18-.75*rim)+vec3(1.,.72,.44)*.16*smoothstep(.45,.0,length(w.xy-vec2(-.25,.55)))+.012;
    c=mix(c,b,w.z*(.92-.25*clear));
  }
  if(fog>.003){
    float g=h2(floor(p*uRes*.75)); float fine=vn(p*uRes*.11);
    vec3 blur=outside(p+(vec2(g,fine)-.5)*.02,6.2);
    vec3 haze=mix(vec3(.52,.50,.46),vec3(.74,.64,.50),smoothstep(.45,1.05,p.y));
    haze*=1.-.34*smoothstep(.25,.95,length((p-vec2(.5,.62))*vec2(1.25,1.5)));
    vec3 f=blur*.55+haze*(.74+.06*(fine-.5)+.05*(g-.5));
    // a wet lip where a finger pushed the water aside
    float lip=smoothstep(.10,.30,mask)*(1.-smoothstep(.30,.62,mask));
    f=f*(1.-.20*lip)+vec3(.9,.95,1.)*lip*.05;
    c=mix(c,f,fog);
  }
  // through a wiped line the night stays dark: a passing lamp glows in it, never outshines the mist
  float lit=max(c.r,max(c.g,c.b));
  c*=mix(1.,.62/(1.+2.6*max(0.,lit-.16)),clear*uFog);
  // the lit cabin behind you
  vec3 rf=texture(uRefl,vec2(1.-p.x,p.y)).rgb; c+=rf*rf*uReflect*(1.-.6*fog);
  c*=.90+.10*smoothstep(0.,.05,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));
  c+=(h2(p*uRes+fract(t))-.5)/255.;
  outColor=vec4(c,1.);
}`;
