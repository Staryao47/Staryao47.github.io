"use strict";
const FEED_KEY='star.personal-calendar.v1',ACK_KEY='star.reminders.read.v1';
let ownerAccess=false,identityStatus='checking',feedMessage='',lastSync='',identityPoll=null,revokeBusy=false;
/* ===== 静态托管版改造：ICS 生成（移植自 server/calendar.mjs）===== */
const icsStamp=ms=>new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');
const icsText=s=>String(s??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g,' ');
function icsFold(line){
  const encoder=new TextEncoder();let count=0,result='';
  for(const ch of line){const width=encoder.encode(ch).length;if(count+width>75){result+='\r\n ';count=1}result+=ch;count+=width}
  return result;
}
function buildICS(rows,updated){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Star-livestreaming//Schedule//ZH-CN','CALSCALE:GREGORIAN','X-WR-CALNAME:Star-livestreaming'];
  for(const e of rows){
    const start=Date.parse(e.date+'T'+e.start+':00+08:00');
    lines.push('BEGIN:VEVENT','UID:'+icsText(encodeURIComponent(e.id))+'@star-livestreaming','DTSTAMP:'+icsStamp(updated),'LAST-MODIFIED:'+icsStamp(updated),'SEQUENCE:'+Math.floor(updated/1000),'DTSTART:'+icsStamp(start));
    if(e.end)lines.push('DTEND:'+icsStamp(Date.parse(e.date+'T'+e.end+':00+08:00')));
    lines.push('SUMMARY:'+icsText(e.team+' · '+e.title),'DESCRIPTION:'+icsText('直播人：'+e.host+'\n'+e.description),'CLASS:PRIVATE');
    for(const minutes of e.minutes)lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:'+(minutes?'-PT'+minutes+'M':'PT0M'),'DESCRIPTION:'+icsText(e.team+' · '+e.title+' · '+e.host),'END:VALARM');
    lines.push('END:VEVENT');
  }
  return [...lines,'END:VCALENDAR'].map(icsFold).join('\r\n')+'\r\n';
}
const startTime=e=>Date.parse(e.date+'T'+e.start+':00+08:00');
const clock=ms=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(ms);
const getToken=()=>localStorage.getItem(FEED_KEY);
const feedUrl=token=>location.origin+'/calendar/'+token+'.ics';
function upcoming(data,now){
  return data.events.filter(e=>e.status==='planned'&&sessionOperator(data,e)==='owner'&&startTime(e)+60000>now).sort(ordered);
}
function remindersAt(data,now){
  const result=[];
  for(const e of upcoming(data,now)){
    const start=startTime(e);
    for(const minute of effectiveMinutes(data,e)){
      const at=start-minute*60000;
      if(at<=now)result.push({e,at,key:JSON.stringify([e.id,e.date,e.start,minute]),minute});
    }
  }
  return result.sort((a,b)=>a.at-b.at);
}
function ackMap(){try{return JSON.parse(localStorage.getItem(ACK_KEY)||'{}')||{}}catch{return {}}}
function tick(){
  const banner=$('reminderBanner');if(!banner)return;
  const read=ackMap(),due=ownerAccess?remindersAt(state,Date.now()).filter(r=>!read[r.key]):[];
  banner.hidden=!due.length;
  if(!due.length){banner.replaceChildren();return}
  const dueEvents=[...new Map(due.map(r=>[r.e.id,r.e])).values()];
  banner.innerHTML='<div><strong>开课提醒</strong>'+dueEvents.map(e=>'<p>'+esc(TEAMS[e.team]+' · '+e.title+'　'+clock(startTime(e))+'　直播人 '+hostName(state,e))+'</p>').join('')+'</div><button class="btn" type="button">我知道了</button>';
  banner.querySelector('button').onclick=()=>{
    const seen=ackMap(),now=Date.now();
    for(const key of Object.keys(seen))if(seen[key]<now-60000)delete seen[key];
    due.forEach(r=>seen[r.key]=startTime(r.e));localStorage.setItem(ACK_KEY,JSON.stringify(seen));tick();
  };
}
function feedRows(data){
  return data.events.filter(e=>e.status==='planned'&&sessionOperator(data,e)==='owner').sort(ordered).map(e=>({id:e.id,date:e.date,start:e.start,end:e.end,team:TEAMS[e.team],title:e.title,description:e.description,host:hostName(data,e),minutes:effectiveMinutes(data,e)}));
}
function refreshPanel(){
  if(page==='people'&&!$('dialog').open)renderPeople();
  tick();
}
async function checkOwner(){
  if(identityPoll)return identityPoll;
  identityPoll=(async()=>{
    const before=identityStatus;
    /* 静态托管版：没有后端身份验证，默认按本机开发者模式运行 */
    ownerAccess=true;identityStatus='local';
    try{
      if(!state.december2026Imported&&typeof DECEMBER_SCHEDULE!=='undefined'){
        if(await commit(data=>importDecemberSchedule(data,DECEMBER_SCHEDULE)))render();
      }
    }catch(err){}
    const login=$('scheduleLogin');
    if(login)login.hidden=true;
    if(before!==identityStatus)refreshPanel();
  })().finally(()=>{identityPoll=null});
  return identityPoll;
}
let queue=Promise.resolve();
function serial(fn){
  const execute=()=>navigator.locks?navigator.locks.request(FEED_KEY,fn):fn();
  const result=queue.then(execute,execute);queue=result.catch(()=>{});return result;
}
async function feedRequest(body){
  const response=await fetch('/api/feed',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const result=await response.json();
  if(!response.ok||!result.ok)throw Error(result.error||'请重试');
}
function syncCalendar(force=false){
  return serial(async()=>{
    if(!ownerAccess||!getToken()||revokeBusy)return;
    try{
      const token=getToken(),rows=feedRows(readData()),fingerprint=JSON.stringify([token,rows]);
      if(!force&&fingerprint===lastSync)return;
      await feedRequest({action:'sync',token,rows});
      lastSync=fingerprint;feedMessage='课表已同步，日历应用将在下次刷新时读取。';
    }catch(err){lastSync='';feedMessage='日历同步失败：'+err.message;throw err}
    finally{if(page==='people')refreshPanel()}
  });
}
function reminderDataChanged(){
  queueMicrotask(()=>{tick()});
}
function reminderPanel(){
  if(!ownerAccess){
    const explain=identityStatus==='offline'?'暂时无法验证登录状态，请稍后重试。':identityStatus==='checking'?'正在核对账号…':'课程提醒仅向本站开发者开放。';
    return '<section class="panel fullpanel"><div class="panelhead"><h2>我的课程提醒</h2></div><p>'+explain+'</p><button class="btn" data-rem="retry">重新检查</button></section>';
  }
  const next=upcoming(state,Date.now());
  const subscription='<p>当前为离线版：排课数据保存在本机浏览器。下载日历文件后用手机或电脑日历打开即可导入；排期有变化时需要重新下载一次。</p><div class="remtools"><button class="btn" data-rem="download">'+icon('download')+'下载日历文件（.ics）</button></div>';
  return '<section class="panel fullpanel"><div class="panelhead"><div><h2>我的课程提醒</h2><p>接收人：开发者本人 · 北京时间</p></div><button class="btn" data-rem="settings">设置提醒时间</button></div><div class="remcolumns"><div><h3>工作台内提醒</h3><p>保持工作台打开，到时会在页面顶部提示。默认提前 '+esc(state.reminderMinutes.join('、'))+' 分钟，也可在单节排课中修改。</p></div><div><h3>手机 / 电脑日历</h3>'+subscription+'</div></div><h3>待开直播</h3>'+(next.map(e=>'<div class="reminderItem"><b>'+esc(e.title)+'</b><span>'+esc(e.date+' '+e.start+' · '+TEAMS[e.team]+' · 直播人 '+hostName(state,e))+'</span><span>提醒时间（北京）　'+effectiveMinutes(state,e).map(n=>clock(startTime(e)-n*60000)).join('、')+'</span><button class="textbtn" data-event="'+esc(e.id)+'">编辑排课与提醒</button></div>').join('')||'<p class="emptyline">还没有待开直播。确认排课后会在这里显示提醒时间。</p>')+'</section>';
}
/* 静态托管版：用浏览器下载 .ics 代替服务器订阅 */
function downloadICS(){
  const rows=feedRows(readData());
  if(!rows.length){toast('还没有可导出的直播安排');return}
  const text=buildICS(rows,Date.now());
  const blob=new Blob([text],{type:'text/calendar;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='Star-livestreaming-'+new Date().toISOString().slice(0,10)+'.ics';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
  toast('日历文件已下载，用手机或电脑日历打开即可导入');
}
$('content').addEventListener('click',async ev=>{
  const action=ev.target.closest('[data-rem]')?.dataset.rem;
  if(!action)return;
  if(action==='retry'){await checkOwner();return}
  if(!ownerAccess)return;
  try{
    if(action==='settings')dialog('默认提醒时间','<div class="fields"><label>提前多少分钟提醒<input name="minutes" required value="'+esc(state.reminderMinutes.join(', '))+'"></label><p class="inlinehelp">可设 0 至 43200 分钟。例：1440, 30 表示提前一天和半小时；0 表示开课时。设置同时用于工作台和个人日历。</p></div>',cancel+primary('保存'),async fd=>{
      if(await commit(s=>{s.reminderMinutes=parseMinutes(String(fd.get('minutes')))}))finish('已更新默认提醒时间');
    });
    if(action==='download'){downloadICS()}
  }catch(err){toast(err.message)}
});
setInterval(()=>{tick();if(page==='people'&&!$('dialog').open&&!document.activeElement?.closest('#content'))renderPeople()},15000);
setInterval(checkOwner,60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();checkOwner()}});
window.addEventListener('storage',e=>{if(e.key===ACK_KEY||e.key===FEED_KEY)refreshPanel()});
window.addEventListener('online',checkOwner);
checkOwner();
