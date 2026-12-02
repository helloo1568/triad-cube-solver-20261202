import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// The sticker grid is geometric; both cubie parsing and the move tables use the same geometry.
const F = "URFDLB";
const normals = [[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
const right = [[1,0,0],[0,0,-1],[1,0,0],[1,0,0],[0,0,1],[-1,0,0]];
const down = [[0,0,1],[0,-1,0],[0,-1,0],[0,0,-1],[0,-1,0],[0,-1,0]];
const stickers = Array.from({length:54}, (_,i) => {
  const f=(i/9)|0, cell=i%9, row=(cell/3)|0, col=cell%3;
  return [normals[f].map((a,j)=>a+(col-1)*right[f][j]+(row-1)*down[f][j]), normals[f]];
});
const indices=new Map(stickers.map(([p,n],i)=>[p+":"+n,i]));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function clockwise(v,n) {
  const a=dot(v,n);
  return [a*n[0]-n[1]*v[2]+n[2]*v[1],a*n[1]-n[2]*v[0]+n[0]*v[2],a*n[2]-n[0]*v[1]+n[1]*v[0]];
}
const cornerNames=["URF","UFL","ULB","UBR","DFR","DLF","DBL","DRB"];
const edgeNames=["UR","UF","UL","UB","DR","DF","DL","DB","FR","FL","BL","BR"];
function slots(names) {
  return names.map(name=>{
    const n=[...name].map(f=>normals[F.indexOf(f)]);
    const p=[0,1,2].map(j=>n.reduce((sum,v)=>sum+v[j],0));
    return n.map(v=>indices.get(p+":"+v));
  });
}
const cs=slots(cornerNames), es=slots(edgeNames);
function decode(s) {
  const cp=[],co=[],ep=[],eo=[];
  for(const a of cs) {
    const colors=a.map(i=>s[i]);
    const orient=colors.findIndex(x=>x==="U"||x==="D");
    const name=colors.map((_,i)=>colors[(i+orient)%3]).join("");
    cp.push(cornerNames.indexOf(name));co.push(orient);
  }
  for(const a of es) {
    const name=s[a[0]]+s[a[1]],id=edgeNames.indexOf(name);
    ep.push(id<0?edgeNames.indexOf(name[1]+name[0]):id);eo.push(id<0?1:0);
  }
  return [cp,co,ep,eo];
}
const solved=[...F].map(f=>f.repeat(9)).join("");
const move=[];
for(let f=0;f<6;f++){
  const n=normals[f], p=stickers.map(([x,y])=>dot(x,n)===1?indices.get(clockwise(x,n)+":"+clockwise(y,n)):indices.get(x+":"+y));
  let a=[...solved];
  for(let k=0;k<3;k++){const b=a.slice();for(let j=0;j<54;j++)b[p[j]]=a[j];a=b;move.push(decode(a));}
}
function encOri(a,n,b){let t=0;for(let i=0;i<n-1;i++)t=t*b+a[i];return t}
function decOri(t,n,b){let a=Array(n),sum=0;for(let i=n-2;i>=0;i--){a[i]=t%b;sum+=a[i];t=(t/b)|0}a[n-1]=(b-sum%b)%b;return a}
function encPerm(a,n,off=0){let x=0;for(let i=0;i<n;i++){let d=0;for(let j=i+1;j<n;j++)d+=+(a[off+j]<a[off+i]);x=x*(n-i)+d}return x}
function decPerm(x,n){const a=Array(n),q=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>=0;--i){a[i]=x%(n-i);x=(x/(n-i))|0}for(let i=0;i<n;i++)a[i]=q.splice(a[i],1)[0];return a}
const masks=[], maskId=new Int16Array(4096).fill(-1);
for(let a=0;a<9;a++)for(let b=a+1;b<10;b++)for(let c=b+1;c<11;c++)for(let d=c+1;d<12;d++){const m=(1<<a)|(1<<b)|(1<<c)|(1<<d);maskId[m]=masks.length;masks.push(m)}
const homeSlice=maskId[3840];
const all=Array.from({length:18},(_,i)=>i);
const half=[0,1,2,4,7,9,10,11,13,16];
function oriTable(n,b,k,size){
  const t=new Uint16Array(size*18);
  for(let i=0;i<size;i++){const a=decOri(i,n,b);for(const m of all){
    const p=move[m][k],d=move[m][k+1];let x=0;
    for(let j=0;j<n-1;j++)x=x*b+(a[p[j]]+d[j])%b;
    t[i*18+m]=x;
  }}return t;
}
function permTable(n,k,off,size){
  const t=new Uint16Array(size*10),q=Array(n);
  for(let i=0;i<size;i++){const a=decPerm(i,n);for(let m=0;m<10;m++){
    const p=move[half[m]][k];for(let j=0;j<n;j++)q[j]=a[p[j+off]-off];
    t[i*10+m]=encPerm(q,n);
  }}return t;
}
const twist=oriTable(8,3,0,2187),flip=oriTable(12,2,2,2048),slice=new Uint16Array(495*18);
for(let i=0;i<495;i++)for(const m of all){let x=0;for(let j=0;j<12;j++)x|=((masks[i]>>move[m][2][j])&1)<<j;slice[i*18+m]=maskId[x]}
const corners=permTable(8,0,0,40320),edges=permTable(8,2,0,40320),middle=permTable(4,2,8,24);
function pdb(a,b,width,goalA,goalB){
  const B=b.length/width,N=a.length/width*B;
  const dist=new Uint8Array(N).fill(255),queue=new Int32Array(N);
  let take=0,put=1; queue[0]=goalA*B+goalB;dist[queue[0]]=0;
  while(take<put){
    const u=queue[take++],y=u%B,aa=((u-y)/B)*width,bb=y*width,d=dist[u]+1;
    for(let m=0;m<width;m++){const v=a[aa+m]*B+b[bb+m];if(dist[v]===255){dist[v]=d;queue[put++]=v;}}
  }
  return dist;
}
const ts=pdb(twist,slice,18,0,homeSlice),fs=pdb(flip,slice,18,0,homeSlice);
const tf=pdb(twist,flip,18,0,0);
const cm=pdb(corners,middle,10,0,0),em=pdb(edges,middle,10,0,0);
const masks4=Array.from({length:256},(_,i)=>i).filter(i=>i.toString(2).replace(/0/g,"").length===4);
const id4=new Int8Array(256).fill(-1); masks4.forEach((x,i)=>id4[x]=i);
function pattern4(k){
  const a=new Uint8Array(70*10);
  for(let i=0;i<70;i++)for(let j=0;j<10;j++){
    const p=move[half[j]][k];let x=0;
    for(let n=0;n<8;n++)x|=((masks4[i]>>p[n])&1)<<n;
    a[i*10+j]=id4[x];
  }return a;
}
const ce4=pdb(corners,pattern4(2),10,0,id4[15]);
const ec4=pdb(edges,pattern4(0),10,0,id4[15]);
const perm4=new Uint8Array(40320);
for(let i=0;i<40320;i++){
  const x=decPerm(i,8);let m=0;
  for(let j=0;j<8;j++)m|=+(x[j]<4)<<j;
  perm4[i]=id4[m];
}
const bound2=(c,e,m)=>Math.max(cm[c*24+m],em[e*24+m],ce4[c*70+perm4[e]],ec4[e*70+perm4[c]]);

// For the last few phase-one moves, retain the exact joint distance of
// (twist, flip, slice) rather than the maximum of two-coordinate bounds.
const radius=6, hashMask=(1<<23)-1, nearKeys=new Uint32Array(hashMask+1), nearDepth=new Uint8Array(hashMask+1);
function nearSlot(id){
  const key=id+1;
  let h=Math.imul(key^(key>>>17),0x85ebca6b);
  h=(h^(h>>>14))&hashMask;
  while(nearKeys[h]!==0&&nearKeys[h]!==key)h=(h+1)&hashMask;
  return h;
}
function initNear(){
  const queue=new Uint32Array(hashMask+1);
  let from=0,to=1;
  queue[0]=homeSlice;nearKeys[nearSlot(homeSlice)]=homeSlice+1;
  while(from<to){
    const id=queue[from++],d=nearDepth[nearSlot(id)];
    if(d===radius)break;
    const ss=id%495, ff=((id-ss)/495)%2048, tt=Math.floor(id/(495*2048));
    const a=tt*18,b=ff*18,c=ss*18;
    for(let j=0;j<18;j++){
      const v=(twist[a+j]*2048+flip[b+j])*495+slice[c+j],h=nearSlot(v);
      if(!nearKeys[h]){
        if(to>(hashMask>>>1))throw Error("near-state table exceeded its construction bound");
        nearKeys[h]=v+1;nearDepth[h]=d+1;queue[to++]=v;
      }
    }
  }
}
initNear();
function admissible(t,f,s,d){
  if(ts[t*495+s]>d||fs[f*495+s]>d||tf[t*2048+f]>d)return false;
  if(d===radius||d===radius-1){
    const id=(t*2048+f)*495+s,h=nearSlot(id);
    return nearKeys[h]!==0&&nearDepth[h]<=d;
  }
  return true;
}
const faces=all.map(m=>(m/3)|0);
const isHalf=Uint8Array.from(all,m=>+half.includes(m));
const ok=(f,p)=>f!==p&&(p<0||Math.abs(f-p)!==3||f>p);
const menu=Array.from({length:7},(_,p)=>all.filter(m=>ok(faces[m],p-1)));
const menu2=Array.from({length:7},(_,p)=>half.map((_,i)=>i).filter(i=>ok(faces[half[i]],p-1)));
const inverse=m=>m%3===1?m:m%3===0?m+2:m-2;
function invert([cp,co,ep,eo]){
  const a=[],b=[],c=[],d=[];
  for(let i=0;i<8;i++){a[cp[i]]=i;b[cp[i]]=(3-co[i])%3}
  for(let i=0;i<12;i++){c[ep[i]]=i;d[ep[i]]=eo[i]}
  return [a,b,c,d];
}
const views=[null,normals[2],normals[1]].map(axis=>{
  if(!axis)return [null,[0,1,2,3,4,5]];
  const map=stickers.map(([p,n])=>indices.get(clockwise(p,axis)+":"+clockwise(n,axis)));
  const nf=normals.map(n=>normals.findIndex(v=>v.join()==clockwise(n,axis).join()));
  return [s=>{const result=[];for(let i=0;i<54;i++)result[map[i]]=F[nf[F.indexOf(s[i])]];return result},normals.map((_,i)=>nf.indexOf(i))];
});
function search(cube,bestLength,quota,lowerTotal){
  const [C,CO,E,EO]=cube, phase1=new Uint8Array(13),phase2=new Uint8Array(19);
  const edge=[E.slice(),new Uint8Array(12)],corner=[C.slice(),new Uint8Array(8)];
  const t=encOri(CO,8,3),f=encOri(EO,12,2);let mask=0;
  for(let j=0;j<12;j++)if(E[j]>=8)mask|=1<<j;
  const s=maskId[mask],h=(t,f,s)=>Math.max(ts[t*495+s],fs[f*495+s],tf[t*2048+f]);
  let work=0, best=null, stop=false, limit=bestLength, leafLimit=quota;
  function p2(c,e,m,depth,p,at) {
    if(++work>leafLimit)return false;
    if(cm[c*24+m]>depth||em[e*24+m]>depth||ce4[c*70+perm4[e]]>depth||ec4[e*70+perm4[c]]>depth)return false;
    if(!depth)return !(c|e|m);
    for(const j of menu2[p+1]){
      phase2[at]=half[j];
      if(p2(corners[c*10+j],edges[e*10+j],middle[m*10+j],depth-1,faces[half[j]],at+1))return true;
      if(work>leafLimit)break;
    }return false;
  }
  function joinPhase(d,p) {
    let src=0;
    for(let i=0;i<d;i++){
      const [c,,e]=move[phase1[i]],to=src^1;
      for(let j=0;j<8;j++)corner[to][j]=corner[src][c[j]];
      for(let j=0;j<12;j++)edge[to][j]=edge[src][e[j]];
      src=to;
    }
    const c=encPerm(corner[src],8),e=encPerm(edge[src],8),m=encPerm(edge[src],4,8);
    // The alternate arrays originally contain the root; restore it for the next phase-1 leaf.
    for(let j=0;j<8;j++)corner[0][j]=C[j];
    for(let j=0;j<12;j++)edge[0][j]=E[j];
    leafLimit=Math.min(quota, work+(lowerTotal===0?quota:20000));
    for(let j=bound2(c,e,m);j<=(lowerTotal===0?18:11)&&d+j<limit;j++){
      if(p2(c,e,m,j,p,0)){
        best=[...phase1.slice(0,d),...phase2.slice(0,j)];limit=d+j;
        if(lowerTotal===0||limit<=lowerTotal)stop=true;
        break;
      }
      if(work>leafLimit)break;
    }
  }
  function p1(t,f,s,depth,p,at) {
    if(++work>quota||!admissible(t,f,s,depth))return;
    if(!depth){joinPhase(at,p);return}
    const a=t*18,b=f*18,c=s*18;
    for(const m of menu[p+1]){
      if(depth===1&&isHalf[m]&&at)continue;
      phase1[at]=m;p1(twist[a+m],flip[b+m],slice[c+m],depth-1,faces[m],at+1);
      if(stop||work>quota)return;
    }
  }
  for(let d=h(t,f,s);d<=12&&d<limit&&!stop&&work<=quota;d++)p1(t,f,s,d,-1,0);
  return best;
}
function leftTurn([cp,co,ep,eo], m) {
  const [C,T,E,F]=move[m];
  return [cp.map(x=>C[x]),co.map((or,j)=>(or+T[cp[j]])%3),
    ep.map(x=>E[x]),eo.map((or,j)=>or^F[ep[j]])];
}
function solve(s){
  const plan=views.flatMap(([rotate,unmap])=>{
    const c=decode(rotate?rotate(s):s);return [[c,unmap,false],[invert(c),unmap,true]];
  });
  const unmap=(moves,f,inverted)=> (inverted?moves.slice().reverse().map(inverse):moves).map(m=>3*f[faces[m]]+m%3);
  let best=null;
  for(const [cube,map,inv] of plan){
    const trial=search(cube,31,2500000,0);
    if(trial){best=unmap(trial,map,inv);break}
  }
  if(!best)throw Error("search could not establish a solution");
  for(const [cube,map,inv] of plan){
    if(best.length<=14)break;
    const trial=search(cube,best.length,4000000,14);
    if(trial)best=unmap(trial,map,inv);
  }
  // Solve M*C then append M; this admits solutions whose last turn leaves the subgroup.
  for(const m of [3,6,14,17]){
    for(const [cube,map,inv] of plan){
      if(best.length<=15)break;
      const trial=search(leftTurn(cube,m),best.length-1,275000,14);
      if(trial)best=unmap([...trial,m],map,inv);
    }
  }
  return best.map(m=>F[faces[m]]+["","2","'"][m%3]).join(" ");
}
const I=process.env.MAKEFUN_INPUT_DIR??"/input",O=process.env.MAKEFUN_OUTPUT_DIR??"/output";
for(const id of readdirSync(I).sort()){
  const s=readFileSync(join(I,id,"cube.txt"),"utf8").trim();
  mkdirSync(join(O,id),{recursive:true});
  writeFileSync(join(O,id,"solution.txt"),solve(s)+"\n");
}
