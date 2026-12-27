/* Generated: live versions of four patterns. Regenerate, do not hand-edit. */
(function(){"use strict";var C={"k":"phyllotaxis:7","s":7,"p":{"count":900,"angle":137.508,"scale":1.12,"dot":0.6,"growth":0.6,"rings":0.2,"accent":0.7,"cx":0.5,"cy":0.5,"hand":0},"c":{"surface":"#211B11","ink":"#F4E6D2","accent":"#E19B1B","accent2":"#30ADD6"}};var D=document,M=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)");
if(!M||M.matches||!("IntersectionObserver"in window)||!("requestAnimationFrame"in window))return;
function rng(a){a>>>=0;return function(){a=a+0x6d2b79f5>>>0;var t=Math.imul(a^a>>>15,a|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function scan(root){var cs=root.querySelectorAll?root.querySelectorAll("canvas[data-field-art]"):[];
for(var q=0;q<cs.length;q++){var c=cs[q],v=c.getAttribute("data-field-art");if((!v||v===C.k)&&!c.__mg){c.__mg=1;run(c)}}}
scan(D);
// Client-rendered pages insert their canvas after this script runs, so keep watching rather than giving up on
// a first scan that found nothing: without this the art is simply missing wherever markup arrives from JS.
if("MutationObserver"in window)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;
for(var j=0;j<a.length;j++){var nd=a[j];if(nd.nodeType!==1)continue;if(nd.matches&&nd.matches("canvas[data-field-art]")){var v=nd.getAttribute("data-field-art");if((!v||v===C.k)&&!nd.__mg){nd.__mg=1;run(nd)}}else scan(nd)}}}).observe(D.documentElement,{childList:true,subtree:true});
function run(c){var g=c.getContext("2d");if(!g)return;var W=1,H=1,u=1,raf=0,vis=false,t0=0,st=null,cl={};
function col(n,f){var v=getComputedStyle(c).getPropertyValue("--color-"+n).trim();return v||(C.c&&C.c[n])||f}
function size(){var d=Math.min(2,window.devicePixelRatio||1),b=c.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);u=Math.min(W,H)/1000;c.width=Math.round(W*d);c.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);
cl={bg:col("surface","#F2EFE8"),ink:col("ink","#2B2A27"),a:col("accent","#A4532F"),a2:col("accent2","#5F7F6E")};st=init();t0=0}
function tick(t){raf=0;if(!vis||M.matches)return;if(D.documentElement.hasAttribute("data-still")){raf=requestAnimationFrame(tick);return}if(!t0)t0=t;step((t-t0)/1000);raf=requestAnimationFrame(tick)}
function start(){if(!raf&&vis&&!M.matches){c.setAttribute("data-state","live");raf=requestAnimationFrame(tick)}}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
new IntersectionObserver(function(e){vis=e[e.length-1].isIntersecting;if(vis)start();else stop()}).observe(c);
if(M.addEventListener)M.addEventListener("change",function(){if(M.matches){stop();c.removeAttribute("data-state");g.clearRect(0,0,W,H)}else start()});
addEventListener("resize",size);
size();
function init(){var r=rng(C.s);return{rot:r()*Math.PI*2}}
function step(T){var P=C.p,N=P.count,R=P.scale*.46*Math.min(W,H),c=R/Math.sqrt(N),cx=P.cx*W,cy=P.cy*H,gr=P.growth,
ang=P.angle*Math.PI/180+.0006*Math.sin(T*.21),rot=st.rot+T*.03,from=N*(1-P.rings),mods=[21,13,8].slice(0,Math.round(P.accent*3)),
shown=N,G=[[],[],[],[],[]],n,i,h,rr,a,x,y,rad;
g.globalAlpha=1;g.fillStyle=cl.bg;g.fillRect(0,0,W,H);
for(n=1;n<=shown;n++){rr=c*Math.sqrt(n);a=n*ang+rot;x=cx+rr*Math.cos(a);y=cy+rr*Math.sin(a);rad=P.dot*c*(1-gr+gr*1.5*Math.sqrt(n/N))*.95;
h=-1;for(i=0;i<mods.length;i++)if(n%mods[i]===0){h=i;break}
G[n>from?(h>=0?4:3):h===0?1:h>0?2:0].push(x,y,n>from?rad*.9:rad)}
var sty=[[cl.ink,.82,0],[cl.a,1,0],[cl.a2,1,0],[cl.ink,.7,1.3],[cl.a,1,1.6]];
for(i=0;i<5;i++){var L=G[i];if(!L.length)continue;g.beginPath();for(n=0;n<L.length;n+=3){g.moveTo(L[n]+L[n+2],L[n+1]);g.arc(L[n],L[n+1],L[n+2],0,6.2832)}
g.globalAlpha=sty[i][1];if(sty[i][2]){g.lineWidth=sty[i][2]*u;g.strokeStyle=sty[i][0];g.stroke()}else{g.fillStyle=sty[i][0];g.fill()}}}}})();
(function(){"use strict";var C={"k":"flowField:4410","s":4410,"p":{"noiseScale":0.0022,"octaves":2,"curl":1,"drift":0.8,"spacing":0.022,"lines":420,"steps":90,"weight":2,"accent":0.25,"hand":0},"c":{"surface":"#DBEEED","ink":"#0C2424","accent":"#008485","accent2":"#B2676E"}};var D=document,M=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)");
if(!M||M.matches||!("IntersectionObserver"in window)||!("requestAnimationFrame"in window))return;
function rng(a){a>>>=0;return function(){a=a+0x6d2b79f5>>>0;var t=Math.imul(a^a>>>15,a|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function scan(root){var cs=root.querySelectorAll?root.querySelectorAll("canvas[data-field-art]"):[];
for(var q=0;q<cs.length;q++){var c=cs[q],v=c.getAttribute("data-field-art");if((!v||v===C.k)&&!c.__mg){c.__mg=1;run(c)}}}
scan(D);
// Client-rendered pages insert their canvas after this script runs, so keep watching rather than giving up on
// a first scan that found nothing: without this the art is simply missing wherever markup arrives from JS.
if("MutationObserver"in window)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;
for(var j=0;j<a.length;j++){var nd=a[j];if(nd.nodeType!==1)continue;if(nd.matches&&nd.matches("canvas[data-field-art]")){var v=nd.getAttribute("data-field-art");if((!v||v===C.k)&&!nd.__mg){nd.__mg=1;run(nd)}}else scan(nd)}}}).observe(D.documentElement,{childList:true,subtree:true});
function run(c){var g=c.getContext("2d");if(!g)return;var W=1,H=1,u=1,raf=0,vis=false,t0=0,st=null,cl={};
function col(n,f){var v=getComputedStyle(c).getPropertyValue("--color-"+n).trim();return v||(C.c&&C.c[n])||f}
function size(){var d=Math.min(2,window.devicePixelRatio||1),b=c.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);u=Math.min(W,H)/1000;c.width=Math.round(W*d);c.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);
cl={bg:col("surface","#F2EFE8"),ink:col("ink","#2B2A27"),a:col("accent","#A4532F"),a2:col("accent2","#5F7F6E")};st=init();t0=0}
function tick(t){raf=0;if(!vis||M.matches)return;if(D.documentElement.hasAttribute("data-still")){raf=requestAnimationFrame(tick);return}if(!t0)t0=t;step((t-t0)/1000);raf=requestAnimationFrame(tick)}
function start(){if(!raf&&vis&&!M.matches){c.setAttribute("data-state","live");raf=requestAnimationFrame(tick)}}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
new IntersectionObserver(function(e){vis=e[e.length-1].isIntersecting;if(vis)start();else stop()}).observe(c);
if(M.addEventListener)M.addEventListener("change",function(){if(M.matches){stop();c.removeAttribute("data-state");g.clearRect(0,0,W,H)}else start()});
addEventListener("resize",size);
size();
function simplex(r){var p=[],i,j,t,P=new Uint8Array(512),Q=new Uint8Array(512),F=.5*(Math.sqrt(3)-1),G=(3-Math.sqrt(3))/6,X=[1,-1,1,-1,1,-1,1,-1,0,0,0,0],Y=[1,1,-1,-1,0,0,0,0,1,-1,1,-1];
for(i=0;i<256;i++)p[i]=i;for(i=255;i>0;i--){j=Math.floor(r()*(i+1));t=p[i];p[i]=p[j];p[j]=t}
for(i=0;i<512;i++){P[i]=p[i&255];Q[i]=P[i]%12}
return function(x,y){var s=(x+y)*F,i=Math.floor(x+s),j=Math.floor(y+s),t=(i+j)*G,x0=x-(i-t),y0=y-(j-t),i1=x0>y0?1:0,j1=1-i1,x1=x0-i1+G,y1=y0-j1+G,x2=x0-1+2*G,y2=y0-1+2*G,a=i&255,b=j&255,n=0,q,k;
q=.5-x0*x0-y0*y0;if(q>0){k=Q[a+P[b]];q*=q;n+=q*q*(X[k]*x0+Y[k]*y0)}
q=.5-x1*x1-y1*y1;if(q>0){k=Q[a+i1+P[b+j1]];q*=q;n+=q*q*(X[k]*x1+Y[k]*y1)}
q=.5-x2*x2-y2*y2;if(q>0){k=Q[a+1+P[b+1]];q*=q;n+=q*q*(X[k]*x2+Y[k]*y2)}
return 70*n}}
function fbm(n,o){o=Math.max(1,Math.round(o));var m=0,a=1,k;for(k=0;k<o;k++,a*=.5)m+=a;return function(x,y){var s=0,a=1,f=1;for(var k=0;k<o;k++){s+=a*n(x*f+k*17.17,y*f-k*9.31);a*=.5;f*=2.03}return s/m}}
function init(){var r=rng(C.s),P=C.p,f=fbm(simplex(r),P.octaves),da=(r()-.5)*.8,k=P.noiseScale/u,e=5*u,dx=Math.cos(da)*P.drift,dy=Math.sin(da)*P.drift,
N=Math.min(1400,Math.max(120,Math.round(W*H/Math.pow(P.spacing*Math.min(W,H),2)/3))),ps=[],o=[0,0];
function fld(x,y){var s=f(x*k,y*k),cx=f(x*k,(y+e)*k)-f(x*k,(y-e)*k),cy=-(f((x+e)*k,y*k)-f((x-e)*k,y*k)),l=Math.hypot(cx,cy)||1,a=s*Math.PI*2,
vx=P.curl*cx/l+(1-P.curl)*Math.cos(a)+dx,vy=P.curl*cy/l+(1-P.curl)*Math.sin(a)+dy;l=Math.hypot(vx,vy)||1;o[0]=vx/l;o[1]=vy/l}
function spawn(p){p.x=r()*W;p.y=r()*H;p.age=0;p.life=2+r()*5;return p}
for(var i=0;i<N;i++){var p=spawn({});p.age=r()*p.life;p.acc=r()<P.accent;ps.push(p)}
g.globalAlpha=1;g.fillStyle=cl.bg;g.fillRect(0,0,W,H);return{ps:ps,fld:fld,o:o,spawn:spawn,last:0}}
function step(T){var dt=Math.min(.05,T-st.last),sp=34*u*Math.max(.6,P2.weight),i,p,x,y;st.last=T;
g.globalAlpha=.06;g.fillStyle=cl.bg;g.fillRect(0,0,W,H);g.lineCap="round";
for(var pass=0;pass<2;pass++){g.beginPath();for(i=0;i<st.ps.length;i++){p=st.ps[i];if(p.acc!==(pass===1))continue;x=p.x;y=p.y;st.fld(x,y);p.x+=st.o[0]*sp*dt;p.y+=st.o[1]*sp*dt;p.age+=dt;
g.moveTo(x,y);g.lineTo(p.x,p.y);if(p.age>p.life||p.x<-5||p.y<-5||p.x>W+5||p.y>H+5)st.spawn(p)}
g.globalAlpha=pass?.9:.5;g.strokeStyle=pass?cl.a:cl.ink;g.lineWidth=P2.weight*u*(pass?1.7:1);g.stroke()}}
var P2=C.p;}})();
(function(){"use strict";var C={"k":"orbital:20261221","s":20261221,"p":{"n":4,"l":2,"points":1500,"scale":1.05,"rim":0.55,"tilt":28,"cx":0.5,"cy":0.5,"accent":0.5,"dot":1.9,"focus":1,"hand":0},"c":{"surface":"#101F1F","ink":"#D2EFEE","accent":"#00C3C3","accent2":"#D78389"}};var D=document,M=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)");
if(!M||M.matches||!("IntersectionObserver"in window)||!("requestAnimationFrame"in window))return;
function rng(a){a>>>=0;return function(){a=a+0x6d2b79f5>>>0;var t=Math.imul(a^a>>>15,a|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function scan(root){var cs=root.querySelectorAll?root.querySelectorAll("canvas[data-field-art]"):[];
for(var q=0;q<cs.length;q++){var c=cs[q],v=c.getAttribute("data-field-art");if((!v||v===C.k)&&!c.__mg){c.__mg=1;run(c)}}}
scan(D);
// Client-rendered pages insert their canvas after this script runs, so keep watching rather than giving up on
// a first scan that found nothing: without this the art is simply missing wherever markup arrives from JS.
if("MutationObserver"in window)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;
for(var j=0;j<a.length;j++){var nd=a[j];if(nd.nodeType!==1)continue;if(nd.matches&&nd.matches("canvas[data-field-art]")){var v=nd.getAttribute("data-field-art");if((!v||v===C.k)&&!nd.__mg){nd.__mg=1;run(nd)}}else scan(nd)}}}).observe(D.documentElement,{childList:true,subtree:true});
function run(c){var g=c.getContext("2d");if(!g)return;var W=1,H=1,u=1,raf=0,vis=false,t0=0,st=null,cl={};
function col(n,f){var v=getComputedStyle(c).getPropertyValue("--color-"+n).trim();return v||(C.c&&C.c[n])||f}
function size(){var d=Math.min(2,window.devicePixelRatio||1),b=c.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);u=Math.min(W,H)/1000;c.width=Math.round(W*d);c.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);
cl={bg:col("surface","#F2EFE8"),ink:col("ink","#2B2A27"),a:col("accent","#A4532F"),a2:col("accent2","#5F7F6E")};st=init();t0=0}
function tick(t){raf=0;if(!vis||M.matches)return;if(D.documentElement.hasAttribute("data-still")){raf=requestAnimationFrame(tick);return}if(!t0)t0=t;step((t-t0)/1000);raf=requestAnimationFrame(tick)}
function start(){if(!raf&&vis&&!M.matches){c.setAttribute("data-state","live");raf=requestAnimationFrame(tick)}}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
new IntersectionObserver(function(e){vis=e[e.length-1].isIntersecting;if(vis)start();else stop()}).observe(c);
if(M.addEventListener)M.addEventListener("change",function(){if(M.matches){stop();c.removeAttribute("data-state");g.clearRect(0,0,W,H)}else start()});
addEventListener("resize",size);
size();
function lag(k,a,x){var p=1,c=1+a-x,i,n;if(k===0)return p;for(i=1;i<k;i++){n=((2*i+a+1-x)*c-(i+a)*p)/(i+1);p=c;c=n}return c}
function leg(l,c){return l===0?1:l===1?c:l===2?.5*(3*c*c-1):l===3?.5*(5*c*c*c-3*c):.125*(35*c*c*c*c-30*c*c+3)}
function init(){var r=rng(C.s),P=C.p,n=P.n,l=Math.min(P.l,n-1),a0=P.scale*.055*Math.min(W,H),cx=P.cx*W,cy=P.cy*H,
t=P.tilt*Math.PI/180,ct=Math.cos(t),si=Math.sin(t),i,j,v,pk=0,gs=10*u,nx=Math.ceil(W/gs)+2,ny=Math.ceil(H/gs)+2;
function at(x,y,rot){var dx=(x-cx)/a0,dy=(y-cy)/a0,co=Math.cos(rot),so=Math.sin(rot),rx=dx*co+dy*so,ry=-dx*so+dy*co,
ax=rx*ct+ry*si,ay=-rx*si+ry*ct,rr=Math.hypot(ax,ay);if(rr<1e-6)return 0;
var rho=2*rr/n,R=Math.pow(rho,l)*Math.exp(-rho/2)*lag(n-l-1,2*l+1,rho),Y=leg(l,ay/rr),d=R*R*Y*Y*rr;return P.focus===1?d:Math.pow(d,P.focus)}
for(j=0;j<ny;j++)for(i=0;i<nx;i++){v=at(i*gs,j*gs,0);if(v>pk)pk=v}
if(pk<=0)pk=1;
var N=Math.min(4000,Math.max(240,Math.round(P.points*1.7*W*H/1150000))),ps=[],tries=0;
function spawn(p){for(var k=0;k<90;k++){var x=r()*W,y=r()*H,d=at(x,y,0);if(d>=pk*1.15*r()){p.x=x;p.y=y;p.d=d;p.ph=r()*6.2832;p.acc=r()<P.accent;return p}}p.x=-99;p.y=-99;p.d=0;p.ph=0;p.acc=false;return p}
while(ps.length<N&&tries++<N*4)ps.push(spawn({}));
var rings=[];
if(P.rim>.02){var R=Math.hypot(W,H)*1.3,A=168,L=[pk*.08,pk*.3],q,ang,rr,pv,cv,bk,idx;
for(q=0;q<L.length;q++){bk=[];
for(i=0;i<=A;i++){ang=i/A*6.2832;pv=0;idx=0;
for(rr=3;rr<R;rr+=R/230){cv=at(cx+Math.cos(ang)*rr,cy+Math.sin(ang)*rr,0);
// A ray out from the nucleus crosses each isosurface once per radial node, so the n-th crossing on every
// ray is the n-th ring: the same curves marching squares finds in the baked plate, for a fraction of the work.
if((pv-L[q])*(cv-L[q])<0){(bk[idx]=bk[idx]||[]).push(Math.cos(ang)*rr,Math.sin(ang)*rr);idx++}
pv=cv}}
for(i=0;i<bk.length;i++)if(bk[i]&&bk[i].length>16)rings.push(bk[i])}}
return{ps:ps,pk:pk,at:at,spawn:spawn,cx:cx,cy:cy,r:r,rings:rings}}
function step(T){var P=C.p,pk=st.pk,dot=P.dot*u,rot=T*.035,i,p,x,y,d,a,rr,co=Math.cos(rot),so=Math.sin(rot);
g.globalAlpha=1;g.fillStyle=cl.bg;g.fillRect(0,0,W,H);
for(var pass=0;pass<3;pass++){g.beginPath();
for(i=0;i<st.ps.length;i++){p=st.ps[i];if(p.d<=0)continue;
var dx=p.x-st.cx,dy=p.y-st.cy;x=st.cx+dx*co-dy*so;y=st.cy+dx*so+dy*co;
var near=p.d>pk*.45,band=near?2:p.acc?1:0;if(band!==pass)continue;
a=.55+.45*Math.sin(p.ph+T*(1.1+p.d/pk));rr=dot*(near?1.15:.85)*(.75+.35*a);
g.moveTo(x+rr,y);g.arc(x,y,rr,0,6.2832)}
g.globalAlpha=pass===2?.95:pass===1?.8:.5;g.fillStyle=pass===2?cl.a:pass===1?cl.a2:cl.ink;g.fill()}
if(st.rings.length){g.save();g.translate(st.cx,st.cy);g.rotate(rot);
g.globalAlpha=.25+.5*P.rim;g.strokeStyle=cl.a;g.lineWidth=1.1*u*(.6+P.rim);g.beginPath();
for(i=0;i<st.rings.length;i++){var R2=st.rings[i];g.moveTo(R2[0],R2[1]);for(var j=2;j<R2.length;j+=2)g.lineTo(R2[j],R2[j+1]);g.closePath()}
g.stroke();g.restore()}
if(T-(st.last||0)>.25){st.last=T;for(i=0;i<6;i++)st.spawn(st.ps[Math.floor(st.r()*st.ps.length)])}}}})();
(function(){"use strict";var C={"k":"interference:7739","s":7739,"p":{"wavelength":52,"separation":0.42,"spacing":15,"phase":0,"tilt":0,"decay":0.45,"cy":0.5,"accent":0.6,"dot":0.75,"hand":0},"c":{"surface":"#DEECF5","ink":"#10222B","accent":"#007EB0","accent2":"#C45B56"}};var D=document,M=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)");
if(!M||M.matches||!("IntersectionObserver"in window)||!("requestAnimationFrame"in window))return;
function rng(a){a>>>=0;return function(){a=a+0x6d2b79f5>>>0;var t=Math.imul(a^a>>>15,a|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function scan(root){var cs=root.querySelectorAll?root.querySelectorAll("canvas[data-field-art]"):[];
for(var q=0;q<cs.length;q++){var c=cs[q],v=c.getAttribute("data-field-art");if((!v||v===C.k)&&!c.__mg){c.__mg=1;run(c)}}}
scan(D);
// Client-rendered pages insert their canvas after this script runs, so keep watching rather than giving up on
// a first scan that found nothing: without this the art is simply missing wherever markup arrives from JS.
if("MutationObserver"in window)new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;
for(var j=0;j<a.length;j++){var nd=a[j];if(nd.nodeType!==1)continue;if(nd.matches&&nd.matches("canvas[data-field-art]")){var v=nd.getAttribute("data-field-art");if((!v||v===C.k)&&!nd.__mg){nd.__mg=1;run(nd)}}else scan(nd)}}}).observe(D.documentElement,{childList:true,subtree:true});
function run(c){var g=c.getContext("2d");if(!g)return;var W=1,H=1,u=1,raf=0,vis=false,t0=0,st=null,cl={};
function col(n,f){var v=getComputedStyle(c).getPropertyValue("--color-"+n).trim();return v||(C.c&&C.c[n])||f}
function size(){var d=Math.min(2,window.devicePixelRatio||1),b=c.getBoundingClientRect();W=Math.max(1,b.width);H=Math.max(1,b.height);u=Math.min(W,H)/1000;c.width=Math.round(W*d);c.height=Math.round(H*d);g.setTransform(d,0,0,d,0,0);
cl={bg:col("surface","#F2EFE8"),ink:col("ink","#2B2A27"),a:col("accent","#A4532F"),a2:col("accent2","#5F7F6E")};st=init();t0=0}
function tick(t){raf=0;if(!vis||M.matches)return;if(D.documentElement.hasAttribute("data-still")){raf=requestAnimationFrame(tick);return}if(!t0)t0=t;step((t-t0)/1000);raf=requestAnimationFrame(tick)}
function start(){if(!raf&&vis&&!M.matches){c.setAttribute("data-state","live");raf=requestAnimationFrame(tick)}}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0}
new IntersectionObserver(function(e){vis=e[e.length-1].isIntersecting;if(vis)start();else stop()}).observe(c);
if(M.addEventListener)M.addEventListener("change",function(){if(M.matches){stop();c.removeAttribute("data-state");g.clearRect(0,0,W,H)}else start()});
addEventListener("resize",size);
size();
function init(){return{}}
function step(T){var P=C.p,lam=P.wavelength*u,k=6.2831853/lam,sep=P.separation*W,step0=Math.max(4,P.spacing*u),
phi=P.phase*Math.PI/180,t=P.tilt*Math.PI/180,dec=P.decay,cyy=P.cy*H,
sx=Math.cos(t)*sep*.5,sy=Math.sin(t)*sep*.5,ax=W/2-sx,ay=cyy-sy,bx=W/2+sx,by=cyy+sy,
rM=Math.hypot(W,H),rD=P.dot*step0,acc=P.accent,ph=T*1.15,x,y,i,r1,r2,f1,f2,a,G=[[],[],[]];
for(y=step0*.5;y<H;y+=step0)for(x=step0*.5;x<W;x+=step0){
r1=Math.hypot(x-ax,y-ay);r2=Math.hypot(x-bx,y-by);
f1=1/(1+dec*(r1/rM)*6);f2=1/(1+dec*(r2/rM)*6);
a=f1*Math.cos(k*r1-ph)+f2*Math.cos(k*r2-ph+phi);i=Math.min(1,a*a/2.2);
if(i<.012)continue;
G[i>.62*(1-acc*.45)?2:i>.2?1:0].push(x,y,rD*Math.sqrt(i))}
g.globalAlpha=1;g.fillStyle=cl.bg;g.fillRect(0,0,W,H);
var sty=[[cl.ink,.3],[cl.a2,.75],[cl.a,1]];
for(var b=0;b<3;b++){var L=G[b];if(!L.length)continue;g.beginPath();
for(i=0;i<L.length;i+=3){g.moveTo(L[i]+L[i+2],L[i+1]);g.arc(L[i],L[i+1],L[i+2],0,6.2832)}
g.globalAlpha=sty[b][1];g.fillStyle=sty[b][0];g.fill()}}}})();
