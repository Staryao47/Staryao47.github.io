const artImage=new Image();artImage.src='team-reference.jpg';
function wrapText(ctx,value,width){
 let lines=[],line='';for(const ch of String(value)){if(ch==='\n'||(line&&ctx.measureText(line+ch).width>width)){lines.push(line);line=''}if(ch!=='\n')line+=ch}
 lines.push(line);return lines;
}
function drawCalendar(y,m,team,events,meta={}){
 const individual=team!==null,W=individual?1800:1960,side=individual?295:0,left=42+side,gap=42,cw=(W-left-gap)/7;
 const {offset,days,rows}=layout(y,m);const top=155,head=50;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const face='"Microsoft YaHei","PingFang SC",system-ui,sans-serif';
 function font(size,weight=400){ctx.font=weight+' '+size+'px '+face}
 function round(x,y,w,h,r,color){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
 function label(t,x,y,size,color,weight=400){font(size,weight);ctx.fillStyle=color;ctx.fillText(t,x,y)}
 const list=Array.from({length:days},(_,i)=>events.filter(e=>Number(e.date.slice(-2))===i+1));
 function entry(e){
 const line1=e.start+(e.end?'–'+e.end:'')+(individual?'':' · '+TEAMS[e.team]);
 font(17,650);const intro=wrapText(ctx,line1,cw-25);font(18);
 const lines=wrapText(ctx,e.title+(e.hostId?'\n直播人 '+hostName(state,e):''),cw-25);return {intro,lines,h:intro.length*21+lines.length*23+16,e};
 }
 const grouped=list.map(day=>day.map(entry));const heights=Array.from({length:rows},(_,row)=>Math.max(individual?126:120,...grouped.slice(Math.max(0,row*7-offset),Math.max(0,(row+1)*7-offset)).map(es=>es.reduce((n,e)=>n+e.h+5,43))));
 const H=top+head+heights.reduce((a,b)=>a+b,0)+58;
 canvas.width=W;canvas.height=H;
 const grad=ctx.createLinearGradient(0,0,W,H);grad.addColorStop(0,individual?'#ffdeef':'#faf4f7');grad.addColorStop(.5,individual?'#fff4fa':'#fffafd');grad.addColorStop(1,individual?'#f9c8df':'#f4e1ea');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
 const accent=individual?'#cb3977':'#923a61';label('Star-livestreaming',42,42,16,accent,650);
 const title=individual?(meta.title||TEAMS[team]+'直播安排'):(meta.title||y+'年'+m+'月直播总日历');
 let titleSize=48;font(titleSize,800);while(titleSize>16&&ctx.measureText(title).width>W-350)font(--titleSize,800);
 const titleLines=wrapText(ctx,title,W-350);titleLines.forEach((line,i)=>label(line,42,105+i*(titleSize+2),titleSize,'#461d32',800));
 ctx.textAlign='right';label(y+' / '+pad(m),W-gap,98,39,accent,700);ctx.textAlign='left';
 if(individual){
 const x=30,ww=side-11;round(x,top,ww,H-top-57,20,'#fff8fc');
 if(artImage.complete&&artImage.naturalWidth){ctx.save();ctx.beginPath();ctx.roundRect(x+12,top+20,ww-24,196,12);ctx.clip();ctx.drawImage(artImage,30,189,370,277,x+12,top+20,ww-24,196);ctx.restore()}
 else label('LIVE',x+25,top+128,59,accent,800);
 label(m+'月线上直播',x+23,top+267,31,'#9a2e60',750);
 label(TEAMS[team],x+23,top+306,24,'#724057',620);
 let yy=top+356;const slots=[['直播场次',events.length+' 场'],['直播天数',new Set(events.map(e=>e.date)).size+' 天']];
 if(meta.homework!==''&&meta.homework!=null)slots.push(['本月作业',meta.homework+' 次']);
 for(const [k,v] of slots){round(x+16,yy,ww-32,48,10,'#faeaf2');label(k,x+28,yy+31,20,'#765264');ctx.textAlign='right';label(v,x+ww-30,yy+32,23,accent,700);ctx.textAlign='left';yy+=58}
 }
 round(left,top,cw*7,head+14,13,accent);ctx.textAlign='center';WEEK.forEach((w,i)=>label(w,left+cw*(i+.5),top+33,21,'#fff',650));ctx.textAlign='left';
 let yy=top+head;const hit=[];
 heights.forEach((rh,r)=>{for(let col=0;col<7;col++){
 const x=left+col*cw,d=r*7+col-offset+1;ctx.fillStyle=d<1||d>days?'#f9f5f7':'#fffdfd';ctx.fillRect(x,yy,cw,rh);ctx.strokeStyle='#ebd7e1';ctx.strokeRect(x,yy,cw,rh);
 if(d<1||d>days)continue;label(String(d),x+10,yy+28,20,'#64374c',700);hit.push({x,y:yy,w:cw,h:rh,day:d});
 let ey=yy+36;for(const {e,lines,intro,h} of grouped[d-1]){
 round(x+4,ey,cw-8,h,7,individual?'#fff0f6':PALETTE[e.team][1]);const color=individual?accent:PALETTE[e.team][0];intro.forEach((l,k)=>label(l,x+11,ey+21+21*k,17,color,650));lines.forEach((l,k)=>label(l,x+11,ey+21*intro.length+25+k*23,18,'#483842'));
 hit.push({x:x+4,y:ey,w:cw-8,h,event:e.id});ey+=h+5;
 }
 }yy+=rh});
 label(individual?TEAMS[team]:'直播工作室',42,H-21,15,'#815d6e',650);ctx.textAlign='right';label('直播时间均为北京时间',W-gap,H-21,15,'#815d6e');
 return {canvas,hit};
}
function saveBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)}
