import {C,along} from './render.js';
const pi=Math.PI, tau=pi*2;
function heart(v,k,t){
  const cut=k>0, systole=k===2||k===4, pulse=1-(cut&&systole?.09:.036)*Math.sin(pi*t)**2;
  v.surface([0,-.14,0],[1.36*pulse,1.54,.83*pulse],C.tissue,{cut,warp:(x,y,z)=>[x*(.88+.32*y)+.32*(1-y),y,z]});
  const vena=[[-.91,1.97,-.06],[-.91,1.27,.09],[-.87,.62,.14]];
  const aorta=[[.48,-.12,.17],[.34,.77,.05],[.48,1.55,-.05],[.94,1.72,-.18],[1.22,1.46,-.34],[1.27,.61,-.51]];
  const pulmonary=[[-.47,-.12,.24],[-.15,.56,.38],[-.19,1.12,.42],[-.69,1.44,.22],[-1.45,1.31,-.05]];
  const veins=[[1.7,.84,-.05],[1.29,.77,.01],[.68,.61,.15]];
  for(const [p,r,c] of [[vena,.21,C.vein],[aorta,.23,C.red],[pulmonary,.19,C.vein],[veins,.14,C.red]])v.tube(p,r,c);
  for(let i=0;i<3;i++)v.tube([[.57+i*.19,1.61,-.13],[.52+i*.27,1.96-i*.045,-.13]],.066,C.red);
  if(!cut){
    v.surface([-.82,.60,.35],[.49,.40,.40],C.tissue,{warp:(x,y,z)=>[x+.25*y,y+.18*x*x,z]});
    v.surface([.77,.66,.28],[.42,.29,.37],C.tissue);
    const coronary=[[-.16,.72,.77],[-.06,.42,.82],[.04,.06,.86],[.20,-.36,.78],[.29,-.73,.69],[.43,-1.08,.50]];
    v.tube(coronary,.046,C.dark);
    for(let i=0;i<3;i++){
      const a=coronary[i+1];v.tube([a,[a[0]-.24,a[1]-.07,a[2]],[a[0]-.46,a[1]-.28,a[2]-.04]],.027,C.dark);
      v.tube([a,[a[0]+.19,a[1]-.16,a[2]],[a[0]+.27,a[1]-.37,a[2]-.07]],.024,C.dark);
    }
    v.label('主動脈弓',aorta[3]);v.label('肺動脈',pulmonary[3]);return;
  }
  for(const [x,y,w,h,c] of [[-.68,.57,.42,.38,C.vein],[.64,.59,.43,.36,C.red],[-.52,-.45,.43,.68,C.vein],[.47,-.47,.49,.83,C.red]]){
    v.surface([x,y,.1],[w,h,.23],c,{cut:true,lat:9,lon:16});
  }
  for(const x of [-.6,.52]){
    const open=!systole;
    for(const sign of [-1,1])v.tube([[x+sign*.34,.17,.27],[x+sign*(open?.21:.04),open?-.08:.16,.29]],.044,C.bone);
  }
  const paths=[null,[...vena,[-.67,.37,.45],[-.6,.05,.48],[-.43,-.75,.4]],
    [[-.48,-.75,.42],...pulmonary], [...veins,[.59,.35,.47],[.55,.08,.47],[.53,-.91,.4]],[[.51,-.86,.46],...aorta]];
  const outlet=systole?(k===2?pulmonary:aorta):null;
  if(outlet){const p=outlet[1];for(const sign of [-1,1])v.line([p[0]+sign*.15,p[1]-.14,.47],[p[0]+sign*.12,p[1]+.08,.48],.033,C.bone);}
  v.flow(paths[k],t,C.gold,5);
  if(k===1||k===3){v.label(k===1?'右心房':'左心房',[k===1?-.71:.7,.62,.3]);v.label(k===1?'三尖瓣':'二尖瓣',[k===1?-.6:.52,.14,.3]);}
  else {v.label(k===2?'右心室':'左心室',[k===2?-.47:.5,-.64,.3]);v.label(k===2?'肺動脈瓣':'主動脈瓣',outlet[1]);}
}
function lung(v,k,t){
  if(k===0){
    for(const sign of [-1,1]){
      v.surface([sign*.81,-.16,-.14],[.73,1.42,.60],C.light,{warp:(x,y,z)=>[x*(1-.24*y)+sign*.17*(1-y),y,z]});
      v.tube([[0,1.33,.49],[0,.77,.47],[sign*.66,.36,.51],[sign*.93,-.35,.49],[sign*1.13,-1,.3]],.092,C.bone);
      for(let i=0;i<3;i++)v.tube([[sign*(.48+i*.18),.52-i*.39,.51],[sign*(.88+i*.16),.38-i*.38,.55],[sign*(1.16+i*.15),.49-i*.44,.34]],.055,C.bone);
    }
    v.tube([[0,1.93,.45],[0,.74,.47]],.15,C.bone);v.label('支氣管',[.69,.35,.5]);v.label('細支氣管末端',[-1.29,-.68,.38]);return;
  }
  v.surface([-.38,.16,0],[1.24,1.28,.91],C.light,{cut:true});
  v.tube([[-.67,1.91,-.1],[-.6,1.51,-.1],[-.48,1.28,-.1]],.21,C.light);
  const cap=[[-1.69,-.48,.12],[-1.27,-1.11,.12],[-.46,-1.4,.13],[.56,-1.04,.18],[1.04,-.23,.17],[1.08,.72,.16],[.72,1.22,.15]];
  v.tube(cap,.20,C.violet);
  for(let i=0;i<5;i++){const p=along(cap,(t*.4+i/5)%1);v.surface([p[0],p[1],p[2]+.14],[.13,.08,.075],C.red,{lat:5,lon:10});}
  const route=[[-.46,.12,.28],[.22,.04,.32],[.72,-.09,.30],[1,-.22,.33]];
  v.flow(k===1?route:[...route].reverse(),t,k===1?C.gold:C.teal,4,.085);
  v.label('肺泡腔',[-.55,.39,.12]);v.label('微血管',[1.04,-.27,.2]);v.label(k===1?'氧氣':'二氧化碳',route[1]);
}
function kidney(v,k,t){
  if(!k){
    v.surface([-.35,.03,0],[1.18,1.53,.73],C.tissue,{warp:(x,y,z)=>[x-.58*Math.max(0,x)*Math.exp(-10*y*y)+.18*y,y,z]});
    v.tube([[.18,.23,.19],[.72,.40,.16],[1.47,.46,.18]],.14,C.red);
    v.tube([[.2,.05,.19],[.77,.09,.18],[1.53,-.02,.18]],.14,C.vein);
    v.tube([[.19,-.13,.02],[.66,-.38,.03],[.75,-1.09,.12],[.96,-1.78,.04]],.13,C.bone);
    v.label('腎門',[.36,.14,.17]);v.label('輸尿管',[.76,-1.13,.12]);return;
  }
  v.surface([-.89,.5,0],[.88,.88,.67],C.light,{cut:true});
  const coil=Array.from({length:68},(_,i)=>{const a=i/67*tau*3.35;return [-.89+.49*Math.cos(a),.57+.43*Math.sin(a)*Math.cos(a*.53),.13+.33*Math.sin(a)*Math.sin(a*.53)];});
  v.tube(coil,.072,C.red,70);
  v.tube([[-2.43,1.04,-.1],[-1.77,1.02,.05],coil[0]],.12,C.red);
  const tubule=[[-.92,-.23,.04],[-.58,-.56,.05],[.04,-.42,.1],[.27,-.72,.13],[.19,-1.28,.07],[.61,-1.37,0],[.83,-.59,0],[1.37,-.35,.08],[1.67,-.75,.07],[1.68,-1.46,.06]];
  const vessel=[[-1.19,.83,-.12],[-.16,1.19,-.21],[.61,.63,-.18],[.78,.02,-.13],[1.36,.04,-.1],[2.06,-.48,.05],[2.07,-1.39,.03]];
  v.tube(tubule,.145,C.bone);v.tube(vessel,.12,C.red);
  const route=k===1?[[-.94,.52,.38],[-1.16,.27,.4],[-1.23,-.01,.32],tubule[0],tubule[1],tubule[2]]:[tubule[7],[1.35,-.23,.26],[1.36,-.06,.26],vessel[4],vessel[5],vessel[6]];
  v.flow(route,t,C.teal,4);v.label(k===1?'腎絲球':'小管周圍微血管',k===1?coil[15]:vessel[4]);v.label(k===1?'腎小囊':'腎小管',k===1?[-1.45,-.05,0]:tubule[5]);
}
function stomach(v,k,t){
  const outline=(x,y,z)=>{
    const constriction=k===1?1-.24*Math.exp(-((y-(.5-1.5*t))**2)/.033):1;
    return [x*(.86+.3*y)*constriction+.54*y*y-.48*y,y+.32*x*x-.16*x,z*constriction];
  };
  v.surface([-.43,-.11,0],[1.34,1.32,.76],C.tissue,{cut:k>0,warp:outline});
  const outlet=[[.05,-1.05,0],[.61,-1.11,0],[1.04,-.83,.05],[1.37,-.58,.05],[1.89,-.6,.01],[2.06,-.91,0]];
  v.tube(outlet,.21,C.light);v.tube([[-.02,1.98,-.1],[-.06,1.57,-.1],[-.04,1.06,-.09]],.19,C.light);
  if(!k){v.label('食道',[-.03,1.61,-.1]);v.label('幽門',outlet[3]);return;}
  const path=[[-.99,.55,.14],[-.93,-.21,.18],[-.55,-.72,.19],[-.12,-.94,.20],...outlet.slice(1).map(p=>[p[0],p[1],.23])];
  if(k===1){
    v.flow(path.slice(0,7),t,C.gold,6,.11);
    const [x,y]=along(path.slice(0,7),t);v.tube([[x-.22,y-.19,.13],[x-.02,y,.29],[x+.15,y+.22,.10]],.09,C.dark);
    v.label('收縮波',[x,y,.26]);
  }else{
    v.flow([outlet[3],[.85,-.71,.25],[.24,-.58,.3],[-.44,-.21,.19]],t,C.gold,6,.12);
    v.flow(outlet.slice(3),t,C.gold,1,.065);v.label('折返的食糜',[.17,-.53,.28]);
  }
  v.label('幽門',outlet[3]);
}
function intestine(v,k,t){
  if(!k){
    v.surface([0,-1.04,-.15],[2.17,.5,1.13],C.tissue);
    for(let j=0;j<3;j++)for(let i=0;i<6;i++){
      const x=(i-2.5)*.59+.08*(j%2),z=(j-1)*.56, h=.65+.18*Math.cos(i+j);
      v.surface([x,-.44+h*.48,z],[.23,h,.24],C.light,{lat:8,lon:12});
    }v.label('絨毛',[.92,.43,.51]);v.label('小腸內壁',[-1.55,-1.01,.57]);return;
  }
  v.surface([0,-.06,-.08],[1.03,1.64,.64],C.light,{cut:true,warp:(x,y,z)=>[x*(1-.2*y),y,z]});
  const blood=[[-.59,-1.69,.03],[-.64,-.49,.06],[-.51,.62,.06],[-.23,1.01,.08],[.33,.85,.1],[.57,.23,.09],[.61,-1.59,.04]];
  const lacteal=[[0, .60,.17],[.03,-.12,.19],[.04,-.8,.2],[.08,-1.69,.19]];
  v.tube(blood,.105,C.red);v.tube(lacteal,.135,C.teal);
  const route=k===1?[[-1.42,.56,.15],[-.87,.51,.24],[-.54,.48,.23],[-.62,-.39,.22],[-.63,-1.53,.19]]:[[1.29,.62,.25],[.78,.5,.25],[.39,.39,.29],[.05,.28,.34],...lacteal.slice(1).map(([x,y])=>[x,y,.34])];
  v.flow(route,t,C.gold,4,k===1?.066:.105);v.label('微血管',blood[2]);v.label('乳糜管',lacteal[2]);
}
function eye(v,k,t){
  v.surface([.12,0,0],[1.53,1.23,1.17],C.bone,{cut:k>0});v.tube([[1.49,0,-.18],[1.85,.01,-.24],[2.04,-.19,-.32]],.2,C.gold);
  if(!k){
    v.surface([-1.18,0,.02],[.4,.77,.76],C.mint);v.surface([-1.52,0,.04],[.12,.46,.46],C.teal);v.surface([-1.62,0,.04],[.055,.21,.21],C.ink);
    v.label('角膜',[-1.57,.24,.27]);v.label('視神經',[1.84,.02,-.23]);return;
  }
  const near=k===2,w=near?.36:.19;
  v.surface([-.74,0,.07],[w,.61,.34],C.teal);
  v.tube([[.23,1.12,0],[1.01,.82,0],[1.49,0,.02],[1.01,-.82,0],[.23,-1.12,0]],.066,C.red);
  for(const sign of [-1,1]){
    const y=sign*(near?.81:1.01);
    v.tube([[-.97,y,.12],[-.72,y,.13],[-.54,y,.12]],near?.105:.078,C.dark);
    v.tube([[-.72,y,.13],[-.76,sign*(near?.72:.76),.18],[-.74,sign*.58,.14]],.023,C.bone);
  }
  for(const y of [-.42,0,.42]){
    const pts=[[-2.72,near?y*.14:y*1.15,.40],[-1.38,y*1.15,.4],[-.74,y,.40],[1.46,0,.4]];
    for(let i=1;i<pts.length;i++)v.line(pts[i-1],pts[i],.019,C.gold);
    v.flow(pts,t,C.gold,2,.050);
  }
  v.label('水晶體',[-.76,.34,.32]);v.label('視網膜',[1.46,.03,.29]);v.label('睫狀肌',[-.73,-(near?.81:1.01),.13]);
}
export const organs={heart,lung,kidney,stomach,intestine,eye};
