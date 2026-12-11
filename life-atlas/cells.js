import {C,mix} from './render.js';
const pi=Math.PI,tau=2*pi;
const oval=(v,p,s,c,cut=false)=>v.surface(p,s,c,{cut,lat:10,lon:18});
function dna(v,k,t){
  const fork=k===0?1.2:k===1?.9-.60*t:.28-.50*t, split=u=>Math.min(1,Math.max(0,(u-fork)*5));
  function strand(u,side,newStrand=false){
    const f=split(u),a=u*tau*2.18+.65+(side<0?pi:0), offset=newStrand?pi:0;
    const y=(1-u)*3.47-1.73,x=.58*Math.cos(a+offset)+side*f*.88;
    return [x+y*.37,y,.58*Math.sin(a+offset)];
  }
  for(const side of [-1,1]){
    const col=side===1?C.teal:C.red;
    for(let i=0;i<60;i++){
      const u=i/60;v.line(strand(u,side),strand((i+1)/60,side),.084,col);
      if(k===2&&u>fork+.10)v.line(strand(u,side,true),strand((i+1)/60,side,true),.078,C.gold);
    }
  }
  for(let i=0;i<=23;i++){
    const u=i/23,a=strand(u,1),b=strand(u,-1);
    if(u<=fork){
      const mid=mix(a,b,.5);v.line(a,mid,.056,i%2?C.mint:C.violet);v.line(mid,b,.056,i%2?C.gold:C.light);
    }else for(const side of [-1,1]){
      const p=strand(u,side),q=strand(u,side,true);v.line(p,mix(p,q,k===2&&u>fork+.1?1:.42),.052,side===1?C.mint:C.light);
    }
  }
  v.label(k===0?'糖磷酸骨架':'舊模板',strand(.2,-1));v.label(k===0?'鹼基對':k===1?'複製叉':'新合成股',k===0?mix(strand(.58,1),strand(.58,-1),.5):k===1?strand(fork,1):strand(.88,1,true));
}
function protein(v,k,t){
  const rna=[[-1.94,-.47,.22],[-1.08,-.61,.29],[-.3,-.43,.19],[.58,-.25,.22],[1.64,-.52,.18],[2.17,-.36,.11]];
  if(k<2){
    oval(v,[-.97,.03,-.13],[1.13,1.39,.72],C.violet,true);
    for(const side of [-1,1]){
      const pts=Array.from({length:36},(_,i)=>[-1.77+i*.044,.50+side*.20*Math.cos(i*.35),side*.19*Math.sin(i*.35)]);
      v.tube(pts,.057,side<0?C.red:C.teal);
      if(side===1)for(let i=0;i<36;i+=3)v.line(pts[i],[pts[i][0],1-pts[i][1],-pts[i][2]],.032,C.gold);
    }
    const tail=k===0?-.65+t*.52:.03+t*1.10;
    const pts=Array.from({length:20},(_,i)=>[tail-i*.054,-.25+.18*Math.sin(i*.33+t*2),.32]);
    v.tube(pts,.063,C.gold);v.label('mRNA',pts[7]);v.label('細胞核',[-1.73,.85,-.12]);
    if(k===0)oval(v,[tail,.33,.32],[.23,.22,.18],C.mint);else{v.tube([[.05,-.6,.18],[.11,-.39,.34],[.09,-.2,.16]],.073,C.teal);v.label('核孔',[.1,-.40,.32]);}
    return;
  }
  v.tube(rna,.071,C.gold);
  for(let i=0;i<23;i++)v.line([-1.8+i*.16,-.46,.25],[-1.8+i*.16,-.33,.23],.036,[C.red,C.mint,C.violet][i%3]);
  oval(v,[.03,-.69,-.07],[.67,.33,.43],C.teal);oval(v,[.04,-.09,-.12],[.84,.48,.49],C.mint);
  v.tube([[1.51-t*.9,1.02-t*.48,.26],[1.69-t*.9,.71-t*.48,.23],[1.45-t*.9,.46-t*.48,.2]],.072,C.violet);
  for(let i=0;i<4+Math.floor(t*4);i++){const p=[-.16-i*.17,.29+i*.105+.09*Math.sin(i*1.3),.19+.11*Math.cos(i)];v.ball(...p,.12,[C.red,C.gold,C.violet,C.teal][i%4]);}
  v.label('核糖體',[.33,-.19,.24]);v.label('多肽鏈',[-.58,.59,.21]);v.label('tRNA',[1.54-t*.90,.74-t*.48,.23]);
}
function mitosis(v,k,t){
  const colors=[C.red,C.teal];
  function chromosome(x,y,idx,whole=true,sign=1){
    for(const d of whole?[-1,1]:[sign]){
      v.tube([[x+d*.15,y+.30,.22],[x,y,.20],[x+d*.18,y-.30,.22]],.075,colors[idx]);
    }
  }
  if(k===3){
    for(const side of [-1,1]){
      const x=side*(.78+.34*t);
      oval(v,[x,0,-.13],[1.04-.11*t,1.04,.62],C.light,true);
      oval(v,[x,.03,0],[.52,.62,.39],C.violet,true);
      for(let i=0;i<2;i++)chromosome(x+i*.18-.1,.13-.24*i,i,false,side);
    }v.label('子細胞',[-1.34,-.67,0]);v.label('重建的細胞核',[1.22,.29,.17]);return;
  }
  oval(v,[0,0,-.24],[1.99,1.26,.86],C.light,true);
  for(let i=0;i<2;i++){
    const y=.51-i*.93;
    if(k===0){chromosome(i*.94-.48+.09*Math.sin(t*tau),y*.7,i);continue;}
    const x=k===1?(1-t)*.42:0;
    for(const side of [-1,1]){
      const dx=k===1?x*(i===0?-1:1):side*(.16+.94*t);
      v.tube([[side*1.63,0,0],[side*1.11,y*.55,.07],[dx,y,.17]],.029,C.bone);
      if(k===2)chromosome(dx,y,i,false,side);
    }if(k===1)chromosome(x*(i===0?-1:1),y,i);
  }v.label(k===0?'複製後的染色體':'紡錘絲',k===0?[-.48,.34,.23]:[1.07,.27,.06]);
  if(k===2)v.label('子染色體',[-(.16+.94*t),-.41,.2]);
}
function differentiate(v,k,t){
  if(!k){oval(v,[0,0,0],[1.28,1.08,.77],C.light,true);oval(v,[-.14,.09,.12],[.50,.50,.42],C.violet);
    const p=[[-2.05,1.05,.12],[-1.6,.81,.15],[-1.11,.5,.15]];v.flow(p,t,C.teal,3,.12);
    v.label('細胞核',[-.14,.12,.37]);v.label('發育訊號',p[1]);return;}
  // The same two gene regions remain visible in both developmental paths.
  const geneY=1.41;
  v.line([-1.23,geneY,0],[1.24,geneY,0],.043,C.violet);
  for(let i=0;i<2;i++){
    const x=-.67+1.33*i,on=(k===1&&i===0)||(k===2&&i===1);
    v.line([x-.38,geneY,.10],[x+.38,geneY,.10],.084,on?C.teal:C.violet);
    if(on)v.flow([[x,geneY-.10,.13],[x,geneY-.35,.15],[x*.77,geneY-.55,.12]],t,C.gold,2,.05);
  }
  v.label(k===1?'肌肉相關基因表現':'神經相關基因表現',[k===1?-.67:.66,geneY,.10]);
  if(k===1){
    oval(v,[0,0,-.18],[2.04,.82,.63],C.tissue,true);
    for(let i=0;i<5;i++){
      const y=(i-2)*.23;v.tube([[-1.67,y*.65,.14],[-.52,y,.19],[.82,y+.04*Math.sin(t*tau),.22],[1.66,y*.61,.14]],.075,i%2?C.red:C.light);
      for(let j=0;j<9;j++)v.line([-1.23+j*.3,y-.047,.27],[-1.23+j*.3,y+.047,.27],.022,C.bone);
    }
    v.label('平行排列的肌原纖維',[.7,.22,.24]);return;
  }
  oval(v,[-.58,.03,0],[.55,.51,.38],C.violet);v.ball(-.6,.06,.26,.18,C.gold);
  for(let i=0;i<5;i++){const a=(i+1)*pi/4+.1,b=[-.64-.85*Math.sin(a),.97*Math.cos(a),.15];
    v.tube([[-.69,.04,0],b,[b[0]-.36,b[1]+.24,.20]],.065,C.violet);
    v.line(b,[b[0]-.28,b[1]-.22,.08],.044,C.violet);}
  const ax=[[-.22,.02,.01],[.41,-.18,.03],[1.12,.14,.08],[1.81,.05,.08]];
  v.tube(ax,.091,C.violet);v.flow(ax,t,C.gold,1);for(let i=-1;i<=1;i++)v.line(ax[3],[2.14,i*.35,.12],.054,C.violet);
  v.label('軸突',[1.09,.11,.10]);v.label('樹突',[-1.56,.64,.13]);
}
function membraneLayer(v,color=C.teal){
  for(let i=-6;i<=6;i++)for(const side of [-1,1]){
    const x=i*.30;v.ball(x,side*.24,-.08,.115,color);
    v.line([x,side*.22,-.11],[x+.07,side*.02,-.16],.032,C.bone);
    v.line([x-.04,side*.22,-.06],[x-.08,side*.03,-.05],.029,C.gold);
  }
}
function atp(v,k,t){
  if(!k){
    oval(v,[.54,.08,-.10],[1.45,.91,.64],C.tissue,true);
    const folds=Array.from({length:38},(_,i)=>[-.52+i*.061,-.06+.38*Math.sin(i*.51),.06]);
    v.tube(folds,.105,C.light,46);
    const route=[[-2.22,.36,.23],[-1.74,.34,.28],[-1.34,.08,.24],[-.82,.06,.21]];
    v.ball(...route[0],.19,C.gold);
    for(const sign of [-1,1]){const p=mix(route[1],route[3],t);v.ball(p[0],p[1]+.17*sign,.23,.096,C.gold);}
    v.label('粒線體內膜',folds[15]);v.label('糖解作用',route[1]);return;
  }
  membraneLayer(v,C.light);
  for(let i=0;i<3;i++){const x=-1.35+i*.64;oval(v,[x,0,.06],[.19,.38,.23],[C.violet,C.teal,C.red][i]);}
  for(let i=0;i<8;i++)v.ball(-1.65+i*.43,.84+.22*Math.sin(i*2+t*3),-.12,.075,C.gold);
  const sx=1.1;
  v.tube([[sx,.33,.13],[sx,-.13,.14],[sx,-.65,.14]],.13,C.teal);
  for(let i=0;i<3;i++){const a=i*tau/3+(k===2?t*tau:0);oval(v,[sx+.24*Math.cos(a),-.75,.12+.24*Math.sin(a)],[.25,.24,.23],C.mint);}
  if(k===1){
    for(let i=0;i<2;i++){const x=-1.35+i*1.28;v.flow([[x,-.86,.32],[x,-.26,.35],[x,.42,.32],[x,.93,.27]],t,C.gold,2,.07);}
    v.flow([[-1.60,-.04,.37],[-.75,.07,.38],[-.12,.02,.38],[.38,-.33,.36]],t,C.mint,2,.055);
    v.label('電子傳遞鏈',[-.76,-.02,.20]);v.label('膜間腔的質子',[.48,.92,.02]);
  }else{
    v.flow([[.63,1.10,.35],[sx,.55,.35],[sx,-.1,.36],[1.37,-.42,.34]],t,C.gold,3,.074);
    const joined=t>=.50, p=joined?[sx+.7*(t-.5),-.90-.62*(t-.5),.37]:mix([.16,-1.31,.37],[sx,-.90,.37],t*2);
    v.ball(...p,.14,C.violet);
    const phosphate=joined?[p[0]+.12,p[1],p[2]]:mix([1.93,-1.22,.37],[sx+.12,-.90,.37],t*2);
    v.ball(...phosphate,.075,C.light);
    v.label('ATP 合成酶',[sx,-.72,.26]);v.label(joined?'ATP':'ADP',p);
    if(!joined)v.label('無機磷酸',phosphate);
  }
}
function muscle(v,k,t){
  const shift=k===2?-.42*t:0;
  for(let i=0;i<16;i++){const x=-2.21+i*.29+shift;for(let j=0;j<2;j++){const a=i*.88+j*pi;v.ball(x,.63+.105*Math.cos(a),.15*Math.sin(a),.167,j?C.light:C.red);}}
  v.tube([[-2,-.86,0],[0,-.83,0],[1.97,-.86,0]],.14,C.teal);
  const tip=k===0?[.12+.18*t,.46-.32*t,.13]:k===1?[.30+.51*t,.14+.20*t,.13]:[.81-.42*t,.45,.13];
  v.tube([[-.58,-.82,0],[-.12,-.51,.07],[tip[0]-.18,tip[1]-.24,.1],tip],.10,C.teal);
  oval(v,tip,[.21,.16,.19],C.mint);
  if(k!==2||t<.48)v.ball(tip[0]+.18,tip[1]-.11,.22,.093,C.gold);
  v.label('肌動蛋白',[1.23+shift,.68,.09]);v.label('肌球蛋白頭',tip);if(k===0)v.label('ATP',[tip[0]+.18,tip[1]-.11,.22]);
}
function membrane(v,k,t){
  membraneLayer(v);
  const down=k!==2, x=k===0?-.82:.29;
  if(k>0){for(const side of [-1,1])oval(v,[x+side*.22,.01,.12],[.16+(k===2?.05*Math.sin(t*tau):0),.48,.31],k===1?C.violet:C.red);}
  for(let i=0;i<9;i++)v.ball(-1.77+i*.42,.83+.26*Math.sin(i*2.6+t*1.3),-.05+.12*Math.cos(i),.076,C.gold);
  for(let i=0;i<3;i++)v.ball(-1.12+i*.96,-.97+.11*Math.sin(t*3+i),-.04,.076,C.gold);
  const route=[[x,.98,.45],[x,.35,.44],[x,-.35,.44],[x,-1.04,.43]];v.flow(down?route:[...route].reverse(),t,C.gold,2,.09);
  if(k===2)v.ball(x+.49,-.44,.25,.15,C.violet);
  v.label(['磷脂雙層','離子通道','主動運輸幫浦'][k],k===0?[.83,.17,-.05]:[x+.22,.02,.3]);v.label('高濃度側',[-1.37,1.04,.1]);
}
function nerve(v,k,t){
  if(k<2){
    const ax=[[-2.26,0,0],[-1.28,.13,.01],[-.20,.02,.05],[1.02,-.11,.05],[2.13,.03,.03]];
    v.tube(ax,.31,C.violet);
    for(let i=0;i<6;i++){
      const x=-1.77+i*.67,active=k===0?i===1:Math.floor(t*6)===i;
      v.line([x,.20,.17],[x,.41,.19],.10,active?C.gold:C.mint);
      if(active){v.flow([[x,1.22,.19],[x,.63,.24],[x,.21,.34],[x,-.09,.33]],k===0?t:(t*6)%1,C.gold,3);v.label('鈉離子流入',[x,.64,.24]);}
      if(k===1&&i===Math.floor(t*6)-1)v.flow([[x,-.02,.32],[x,-.57,.21],[x,-.97,.23]],(t*6)%1,C.teal,2);
    }v.label('軸突',[1.42,-.17,.07]);return;
  }
  oval(v,[-.7,.70,-.12],[1.11,.79,.56],C.violet,true);v.tube([[-1.72,1.69,-.20],[-1.38,1.22,-.19],[-1.03,.92,-.17]],.26,C.violet);
  for(let i=0;i<3;i++)oval(v,[-1.27+i*.43,.54-.11*i,0],[.16,.17,.16],C.mint);
  v.tube([[-1.94,-.86,-.07],[-.72,-.72,-.04],[.34,-.66,-.04],[1.64,-.83,-.07]],.16,C.light);
  for(let i=0;i<3;i++){const x=-1.26+i*.60;v.tube([[x-.13,-.48,.05],[x,-.63,.10],[x+.13,-.48,.05]],.056,C.teal);}
  v.flow([[-.44,.26,.19],[-.40,-.01,.22],[-.51,-.33,.27],[-.65,-.54,.19]],t,C.gold,4,.064);
  v.label('突觸囊泡',[-.84,.40,.1]);v.label('突觸後受體',[-.64,-.57,.10]);
}
function recycle(v,k,t){
  const cx=k===1?-.75+.77*t:0;
  if(k!==2){
    oval(v,[cx,.02,.04],[.61,.32,.31],C.red);v.tube([[cx-.4,.03,.29],[cx-.17,.14,.29],[cx,.02,.33],[cx+.19,.12,.29],[cx+.41,.01,.26]],.055,C.light);
  }
  if(k===0||k===1){
    const gap=k===0?1.44-1.20*t:.10;
    for(let ring=0;ring<2;ring++){
      const r=.94+ring*.13;
      v.surface([cx,0,-.06],[r,r,r*.72],ring?C.teal:C.mint,{start:gap,end:tau-gap,warp:(x,y,z)=>[x,z,-Math.abs(y)]});
      const pts=Array.from({length:43},(_,i)=>{const a=gap+(tau-2*gap)*i/42;return [cx+r*Math.cos(a),r*Math.sin(a),.10];});v.tube(pts,.042,ring?C.teal:C.mint);
    }
    if(k===1){oval(v,[1.19-.53*t,0,-.17],[.65,.65,.51],C.violet,true);v.label('溶體',[1.29-.53*t,.41,-.12]);}
    v.label(k===0?'隔離膜':'自噬體',[cx-.92,.39,.03]);return;
  }
  oval(v,[0,0,-.08],[1.28,1.01,.71],C.violet,true);
  for(let i=0;i<12;i++){const a=i*tau/12,p=[.51*Math.cos(a),.46*Math.sin(a),.14];
    v.ball(...p,.08,[C.teal,C.light,C.gold][i%3]);}
  v.flow([[.43,.01,.23],[.93,.25,.27],[1.32,.29,.21],[1.96,.66,.11]],t,C.gold,4,.082);
  v.label('水解後的小分子',[.48,.10,.24]);v.label('回到細胞質',[1.7,.49,.15]);
}
export const cells={dna,protein,mitosis,differentiate,atp,muscle,membrane,nerve,recycle};
