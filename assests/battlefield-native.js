/* Offline native WebGL battlefield: no CDN or external 3D library required. */
export function mountNativeBattlefield(host, opts={}) {
  const say=(p,s)=>opts.onProgress?.(p,s);
  const canvas=document.createElement('canvas'); canvas.setAttribute('aria-label','Animated 3D battlefield');
  canvas.style.cssText='display:block;width:100%;height:100%;touch-action:pan-y'; host.appendChild(canvas);
  const gl=canvas.getContext('webgl',{alpha:false,antialias:true,powerPreference:'low-power'})||canvas.getContext('experimental-webgl');
  if(!gl) throw new Error('This browser has disabled WebGL. Enable hardware acceleration or use a browser with WebGL support.');
  const vs=`attribute vec3 p; uniform mat4 mvp; void main(){gl_Position=mvp*vec4(p,1.0);}`;
  const fs=`precision mediump float; uniform vec4 color; void main(){gl_FragColor=color;}`;
  const compile=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'WebGL shader failed');return s};
  const prog=gl.createProgram();gl.attachShader(prog,compile(gl.VERTEX_SHADER,vs));gl.attachShader(prog,compile(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw new Error('Could not initialise WebGL battlefield shaders.');gl.useProgram(prog);
  const verts=[];const faces=[[0,1,2,0,2,3],[4,6,5,4,7,6],[0,4,5,0,5,1],[3,2,6,3,6,7],[1,5,6,1,6,2],[0,3,7,0,7,4]];const pts=[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5]];for(const f of faces)for(const i of f)verts.push(...pts[i]);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);const loc=gl.getAttribLocation(prog,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);const mvpLoc=gl.getUniformLocation(prog,'mvp'),colLoc=gl.getUniformLocation(prog,'color');
  const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
  const persp=(f,a,n,z)=>{const t=1/Math.tan(f/2),o=new Float32Array(16);o[0]=t/a;o[5]=t;o[10]=(z+n)/(n-z);o[11]=-1;o[14]=2*z*n/(n-z);return o};
  const look=(eye,at)=>{let z=norm(sub(eye,at)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])};
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
  const model=(x,y,z,sx,sy,sz,rot=0)=>{const c=Math.cos(rot),s=Math.sin(rot);return new Float32Array([c*sx,0,-s*sx,0,0,sy,0,0,s*sz,0,c*sz,0,x,y,z,1])};
  let w=1,h=1,raf=0,dead=false,combat=false,combatStart=0,orbit=0,down=false,lastX=0,start=performance.now();const items=[];
  const add=(x,y,z,sx,sy,sz,color,rot=0)=>items.push({x,y,z,sx,sy,sz,color,rot,phase:Math.random()*6.28});
  // broad ground, road and fortress
  add(0,-1.1,-4,100,1,100,[.24,.22,.19,1]);add(0,-.53,-4,13,.05,100,[.36,.29,.21,1]);
  for(let i=0;i<18;i++){add(-19+i*2.25,2.1,-35,2.2,4.2,3.2,[.48,.43,.35,1]);if(i%2===0)add(-19+i*2.25,4.55,-35,1.2,1.1,3.5,[.58,.51,.41,1])}
  for(const x of [-22,22]){add(x,7,-35,5,14,5,[.5,.44,.36,1]);add(x,15,-35,5,3,5,[.28,.25,.22,1]);add(x,18,-35,.35,5,.35,[.78,.57,.24,1])}
  add(0,2,-31,8,4,2,[.22,.2,.17,1]);
  // soldiers as articulated groups of coloured armour blocks
  const troops=[];for(const side of [0,1])for(let i=0;i<42;i++){const row=Math.floor(i/7),col=i%7,x=(col-3)*2.15+(Math.random()-.5)*.35,z=side? -8-row*2.2:18+row*2.2,color=side?[.57,.19,.15,1]:[.19,.38,.58,1];const t={x,z,side,phase:Math.random()*6.28,color,alive:true};troops.push(t)}
  const draw=(item,viewProj,elapsed)=>{const bob=item.bob||0;gl.uniformMatrix4fv(mvpLoc,false,mul(viewProj,model(item.x,item.y+bob,item.z,item.sx,item.sy,item.sz,item.rot||0)));gl.uniform4fv(colLoc,item.color);gl.drawArrays(gl.TRIANGLES,0,36)};
  const resize=()=>{const r=host.getBoundingClientRect();w=Math.max(1,Math.floor(r.width));h=Math.max(1,Math.floor(r.height));const d=Math.min(devicePixelRatio||1,1.15);canvas.width=Math.floor(w*d);canvas.height=Math.floor(h*d);gl.viewport(0,0,canvas.width,canvas.height)};
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resize):null;ro?.observe(host);window.addEventListener('resize',resize);resize();
  const pd=e=>{down=true;lastX=e.clientX;canvas.setPointerCapture?.(e.pointerId)},pm=e=>{if(down){orbit+=(e.clientX-lastX)*.008;lastX=e.clientX}},pu=()=>down=false;canvas.addEventListener('pointerdown',pd);window.addEventListener('pointermove',pm);window.addEventListener('pointerup',pu);
  const frame=now=>{if(dead)return;raf=requestAnimationFrame(frame);const t=(now-start)/1000;gl.enable(gl.DEPTH_TEST);gl.clearColor(.25,.22,.2,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const eye=[Math.sin(orbit+t*.025)*48,25,Math.cos(orbit+t*.025)*48+2],vp=mul(persp(0.82,w/h,.1,220),look(eye,[0,2,-8]));for(const it of items)draw(it,vp,t);
    for(const u of troops){if(!u.alive)continue;const advance=combat?Math.min(1,Math.max(0,(t-combatStart)/6))*11:0;const z=u.z+(u.side?advance:-advance),bob=Math.abs(Math.sin(t*8+u.phase))*.13;const body={x:u.x,y:1.4,z,sx:.72,sy:1.05,sz:.48,color:u.color,rot:u.side?Math.PI:0,bob};draw(body,vp,t);draw({x:u.x,y:2.22+bob,z,sx:.42,sy:.43,sz:.42,color:[.72,.56,.4,1]},vp,t);draw({x:u.x-.48,y:1.52+bob,z,sx:.17,sy:.72,sz:.2,color:[.68,.69,.67,1],rot:Math.sin(t*7+u.phase)*.22},vp,t);draw({x:u.x+.5,y:1.65+bob,z,sx:.13,sy:.9,sz:.13,color:[.78,.68,.47,1],rot:Math.sin(t*8+u.phase)*.35},vp,t);draw({x:u.x-.57,y:1.35+bob,z:z+.22,sx:.55,sy:.65,sz:.16,color:u.side?[.3,.13,.12,1]:[.68,.52,.23,1]},vp,t)}
    if(combat){for(let i=0;i<7;i++)draw({x:-12+i*4,y:3+Math.abs(Math.sin(t*9+i))*3,z:-27,sx:1.2,sy:1.2,sz:1.2,color:[1,.35,.08,.9]},vp,t)} };
  say(95,'Drawing the first 3D frame…');frame(start);say(100,'3D battlefield rendered');
  return {play(){combat=true;combatStart=(performance.now()-start)/1000},dispose(){dead=true;cancelAnimationFrame(raf);ro?.disconnect();window.removeEventListener('resize',resize);canvas.removeEventListener('pointerdown',pd);window.removeEventListener('pointermove',pm);window.removeEventListener('pointerup',pu);canvas.remove()}};
}
