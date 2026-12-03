"use strict";
function drawSchedule(y,m,team,events) {
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const W=1560,margin=56,inner=W-2*margin;
  const columns=team===null?[145,174,145,155,310,519]:[145,190,165,365,583];
  const heads=team===null?['日期','北京时间','班级','直播人','直播主题','课程内容']:['日期','北京时间','直播人','直播主题','课程内容'];
  const face='"Microsoft YaHei","PingFang SC",system-ui,sans-serif';
  function font(size,weight=400){ctx.font=weight+' '+size+'px '+face}
  function label(str,x,y,size,color,weight=400){font(size,weight);ctx.fillStyle=color;ctx.fillText(str,x,y)}
  const rows=events.map(e=>{
    const d=Number(e.date.slice(-2)),date=m+'月'+d+'日';
    const weekday=WEEK[new Date(y,m-1,d,12).getDay()];
    const values=[date+'\n'+weekday,e.start+(e.end?'–'+e.end:'')];
    if(team===null)values.push(TEAMS[e.team]);
    values.push(hostName(state,e),e.title,e.description||'—');
    const lines=values.map((v,i)=>{font(22,i===values.length-2?650:400);return wrapText(ctx,v,columns[i]-26)});
    return {lines,height:Math.max(82,Math.max(...lines.map(l=>l.length))*33+30)};
  });
  const H=222+(rows.length?rows.reduce((n,r)=>n+r.height,0):130)+78;
  canvas.width=W;canvas.height=H;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  const g=ctx.createLinearGradient(0,0,W,0);g.addColorStop(0,'#fff3f7');g.addColorStop(1,'#f3d6e3');ctx.fillStyle=g;ctx.fillRect(0,0,W,145);
  label('Star-livestreaming',margin,40,20,'#a3345b',650);
  label(y+' 年 '+m+' 月 · '+(team===null?'直播排课总表':TEAMS[team]+'直播课表'),margin,105,44,'#402432',750);
  ctx.textAlign='right';label(events.length+' 节直播',W-margin,101,25,'#a3345b',650);ctx.textAlign='left';
  ctx.fillStyle='#963759';ctx.fillRect(margin,166,inner,56);
  let xx=margin;heads.forEach((h,i)=>{label(h,xx+13,202,22,'#fff',650);xx+=columns[i]});
  let yy=222;
  rows.forEach((r,i)=>{
    ctx.fillStyle=i%2?'#fbf6f8':'#fff';ctx.fillRect(margin,yy,inner,r.height);
    let x=margin;r.lines.forEach((lines,c)=>{lines.forEach((l,k)=>label(l,x+13,yy+36+k*33,22,c===r.lines.length-2?'#392531':'#54434c',c===r.lines.length-2?650:400));x+=columns[c]});
    yy+=r.height;ctx.fillStyle='#e8dce2';ctx.fillRect(margin,yy-1,inner,1);
  });
  if(!rows.length)label('本月暂无已确认排期',margin+13,yy+65,24,'#766871');
  label('直播时间均为北京时间',margin,H-29,18,'#766871');return canvas;
}
function canvasBlob(canvas){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('无法生成图片，请重试')),'image/png'))}
async function exportImage(kind,group,events,meta={}) {
  const y=year,m=month,which=group===null?'全部班级':TEAMS[group];
  const name=y+'年'+pad(m)+'月_'+which+'_'+(kind==='calendar'?'直播日历':'直播课表')+'.png';
  let handle=null;
  if(typeof window.showSaveFilePicker==='function'){
    try{handle=await window.showSaveFilePicker({suggestedName:name,id:'live-course-images',types:[{description:'PNG 图片',accept:{'image/png':['.png']}}]})}
    catch(err){if(err.name==='AbortError')return;if(!['SecurityError','NotAllowedError','TypeError','InvalidStateError'].includes(err.name)){toast('无法选择保存位置：'+err.message);return}}
  }
  try{
    if(kind==='calendar'&&group!==null){try{await artImage.decode()}catch{}}
    const canvas=kind==='calendar'?drawCalendar(y,m,meta.filteredGrid?null:group,events,meta).canvas:drawSchedule(y,m,group,events);
    const blob=await canvasBlob(canvas);
    if(handle){const stream=await handle.createWritable();await stream.write(blob);await stream.close();toast('PNG 图片已保存到所选位置');return}
    saveBlob(blob,name);
    const url=URL.createObjectURL(blob);
    dialog('保存课表图片','<p class="dialogdesc">已发起 PNG 下载，可在浏览器的下载记录中查看。也可以右键或长按下方图片，另存到本地文件夹。</p><img class="export-preview" src="'+url+'" alt="导出图片预览">','<button class="btn primary" type="button" data-close>完成</button>');
    document.getElementById('dialog').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
  }catch(err){toast('图片保存失败：'+err.message)}
}
