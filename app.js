"use strict";
const $=id=>document.getElementById(id);
let state=seed(),storageOK=true;
try{state=readData();if(localStorage.getItem(STORAGE)===null)localStorage.setItem(STORAGE,JSON.stringify(state))}catch{storageOK=false}
let [year,month]=actualToday().split('-').map(Number);
let page='planner',team=0,sub='recommend',calendarMode='all',calendarFilter=-1,masterFilter=-1,showAll=false,search='',category='',noticeTimer;
const prefix=()=>keyDate(year,month,1).slice(0,7);
const paint=t=>{const [fg,bg,bd,dot]=PALETTE[t];return '--fg:'+fg+';--bg:'+bg+';--bd:'+bd+';--dot:'+dot};
const optionTeams=(val,all=false)=>(all?'<option value="-1">全部班级</option>':'')+TEAMS.map((t,i)=>'<option value="'+i+'" '+(i===val?'selected':'')+'>'+t+'</option>').join('');
const btn=(id,k,label)=>$(id).innerHTML=icon(k)+label;
const timeText=e=>e.start+(e.end?'–'+e.end:'');
const dateText=d=>Number(d.slice(5,7))+'月'+Number(d.slice(8))+'日';
const classIcon=(i,large=false)=>'<span class="classicon '+(large?'large':'')+'" style="'+paint(i)+'">'+icon('team')+'</span>';
const groupClass=(i)=>['pink','violet','blue','amber','green'][i];
const courseIcons=['mic','film','chart','book','shield'];
const tabNames={planner:['team','班级排课'],master:['list','排课总表'],calendar:['grid','直播日历'],courses:['book','课程库'],people:['mic','直播人与提醒']};
const tag=(c)=>'<span class="cat '+groupClass(categories.indexOf(c.category))+'">'+esc(c.category)+'</span>';
function toast(msg){
  const inDialog=$('dialog').open,el=inDialog?$('feedback'):$('toast');
  if(!el)return;
  clearTimeout(noticeTimer);el.textContent=msg;el.classList.add('show');
  noticeTimer=setTimeout(()=>el.classList.remove('show'),4500);
}
async function commit(change){
  function persist(){
    const latest=readData();
    change(latest);
    validate(latest);
    localStorage.setItem(STORAGE,JSON.stringify(latest));
    state=latest;
    storageOK=true;
    reminderDataChanged();
  }
  try{
    if(navigator.locks)await navigator.locks.request(STORAGE,persist);
    else persist();
    return true;
  }catch(e){toast(e.message);return false}
}
function stale(old,latest){if(JSON.stringify(old)!==JSON.stringify(latest))throw Error('这条记录已被更新，请关闭后重试')}
function setTeam(t){team=t;showAll=false;sub='recommend'}
function render(){
  $('nav').innerHTML=Object.entries(tabNames).map(([k,[ic,title]])=>'<button type="button" data-page="'+k+'" '+(page===k?'class="sel" aria-current="page"':'')+'>'+icon(ic)+title+'</button>').join('');
  $('saved').innerHTML=storageOK?'<b></b> 本机已保存':'本机存储异常';
  $('monthnav').hidden=['courses','people'].includes(page);$('monthlabel').textContent=year+'年 '+month+'月';$('artmonth').textContent=pad(month)+' 月';
  if(page==='planner')renderPlanner();
  if(page==='master')renderMaster();
  if(page==='calendar')renderCalendar();
  if(page==='courses')renderLibrary();
  if(page==='people')renderPeople();
}
function sidebar(){
  const monthly=monthList(state,prefix());
  return '<aside class="panel sidebar"><div class="sidehead"><h2>我的班级</h2><span>9 个班</span></div><div class="teamrows">'+TEAMS.map((name,i)=>{
    const n=monthly.filter(e=>e.team===i).length,g=monthGoal(i);
    return '<button class="classrow '+(i===team?'current':'')+'" data-team="'+i+'" aria-pressed="'+(i===team)+'">'+classIcon(i)+'<span>'+name+'</span><small>'+n+(g===null?' 节':' / '+g)+'</small></button>';
  }).join('')+'</div><div class="sidefoot">'+icon('grid')+'本月已排 / 月度目标</div></aside>';
}
function scheduleRows(events,scope){
  if(!events.length)return '<div class="emptybox">'+icon('grid')+'<div><strong>本月还没有排课</strong><p>'+(scope==='class'?'从下方可排课程中选一门，确认后会同步到总表。':'在「班级排课」中选择课程并确认，即可在这里查看。')+'</p></div></div>';
  if(scope==='class')return '<div class="agendalist">'+events.map(e=>'<button class="sessionrow" data-event="'+esc(e.id)+'"><span class="datechip"><strong>'+Number(e.date.slice(8))+'</strong><small>'+Number(e.date.slice(5,7))+'月</small></span><span class="sessionmain"><b>'+esc(e.title)+'</b><small>'+icon('time')+timeText(e)+' · 直播人 '+esc(hostName(state,e))+'</small>'+(e.description?'<span class="sessiondesc">'+esc(e.description)+'</span>':'')+'</span><span class="status '+(e.status==='done'?'done':'')+'">'+(e.status==='done'?'已上':'已排')+'</span>'+icon('edit')+'</button>').join('')+'</div>';
  return '<div class="tablewrap"><table><thead><tr><th>日期 / 时间</th><th>班级 / 直播人</th><th>直播主题与课程内容</th><th>状态</th><th><span class="sr">编辑排期</span></th></tr></thead><tbody>'+events.map(e=>'<tr><td><b>'+dateText(e.date)+'</b><small>'+timeText(e)+'</small></td><td><span class="teamlabel" style="'+paint(e.team)+'">'+TEAMS[e.team]+'</span><small class="tablehost">'+esc(hostName(state,e))+'</small></td><td><button class="titletap" data-event="'+esc(e.id)+'">'+esc(e.title)+'</button><p>'+esc(e.description||'暂未填写课程内容')+'</p></td><td><span class="status '+(e.status==='done'?'done':'')+'">'+(e.status==='done'?'已上':'已排')+'</span></td><td><button class="iconbtn" aria-label="编辑直播" data-event="'+esc(e.id)+'">'+icon('edit')+'</button></td></tr>').join('')+'</tbody></table></div>';
}
function courseCard(c,library=false){
  const n=categories.indexOf(c.category);
  return '<article class="coursecard"><div class="cardtop"><div class="topicicon '+groupClass(n)+'">'+icon(courseIcons[n])+'</div>'+tag(c)+'</div><h3>'+esc(c.title)+'</h3><p>'+esc(c.description||'暂无课程介绍')+'</p><div class="cardfoot"><button class="detailbtn" data-detail="'+esc(c.id)+'">课程详情</button>'+(library?'<button class="pick" data-editcourse="'+esc(c.id)+'">'+icon('edit')+'编辑课程</button>':'<button class="pick" data-pick="'+esc(c.id)+'">'+icon('plus')+'安排课程</button>')+'</div></article>';
}
function historyPanel(){
  const done=completedList(state,team),planned=state.events.filter(e=>e.team===team&&e.status==='planned').sort(ordered);
  const records=(list,label)=>list.map(e=>'<div class="logrow"><span class="logicon">'+icon(label==='已上'?'check':'grid')+'</span><div><b>'+esc(e.title)+'</b><small>'+esc(e.date||'日期未记录')+(e.start?' · '+timeText(e):'')+' · '+label+'</small></div>'+(e.status?'<button class="textbtn" data-event="'+esc(e.id)+'">编辑</button>':'<button class="textbtn" data-unlog="'+esc(e.id)+'">移除记录</button>')+'</div>').join('');
  return '<div class="loggroup"><h3>已上课程 <span>'+done.length+'</span></h3>'+(records(done,'已上')||'<p class="emptyline">暂无已上记录。可点击「录入已上课程」补录。</p>')+'<h3>已排待上 <span>'+planned.length+'</span></h3>'+(records(planned,'已排')||'<p class="emptyline">暂无待上课程。</p>')+'</div>';
}
function renderPlanner(){
  const monthly=monthList(state,prefix(),team),done=completedList(state,team),avail=availableCourses(state,team),g=monthGoal(team);
  $('content').innerHTML='<div class="planlayout">'+sidebar()+'<div class="stack"><section class="panel classpanel"><div class="classhead"><div class="heading"><span class="colorbar" style="'+paint(team)+'"></span><div><h2>'+TEAMS[team]+'</h2><p>本月排课进度</p></div></div><button class="btn" data-act="exportTeam">'+icon('download')+'导出班级课表</button></div><div class="statrow"><div><span>本月已排</span><strong>'+monthly.length+'<em>'+(g===null?' 节 · 按需排课':' / '+g+' 节')+'</em></strong></div><div><span>累计已上</span><strong>'+done.length+'<em> 节</em></strong></div><div><span>可排课程</span><strong>'+avail.length+'<em> 门</em></strong></div></div><div class="subhead"><h3>本月直播安排</h3><button class="textbtn" data-act="new">'+icon('plus')+'新增直播</button></div>'+scheduleRows(monthly,'class')+'</section><section class="panel recpanel"><div class="recbar"><div class="subtabs"><button data-sub="recommend" class="'+(sub==='recommend'?'active':'')+'">可排课程 <small>'+avail.length+'</small></button><button data-sub="history" class="'+(sub==='history'?'active':'')+'">班级记录</button></div><button class="btn recordbtn" data-act="history">'+icon('history')+'录入已上课程</button></div>'+(sub==='recommend'?'<p class="sectionhelp">已自动排除本班上过和已排期的课程。</p>'+(avail.length?'<div class="cardgrid">'+(showAll?avail:avail.slice(0,4)).map(c=>courseCard(c)).join('')+'</div>'+(avail.length>4?'<button class="more" data-act="more">'+(showAll?'收起课程':'查看全部 '+avail.length+' 门可排课程')+icon('down')+'</button>':''):'<div class="emptybox">'+icon('check')+'本班已学过或已安排全部在库课程。可在课程库中添加新课。</div>'):historyPanel())+'</section></div></div>';
}
function renderMaster(){
  const all=monthList(state,prefix()),items=all.filter(e=>masterFilter<0||e.team===masterFilter);
  $('content').innerHTML='<section class="panel fullpanel"><div class="panelhead"><div><h2>月度排课总表</h2><p>已确认 '+all.length+' 节直播，覆盖 '+new Set(all.map(e=>e.team)).size+' 个班级</p></div><button class="btn primary" data-act="exportMaster">'+icon('download')+'导出完整总表</button></div><div class="toolbar"><label>筛选班级 <select id="masterFilter">'+optionTeams(masterFilter,true)+'</select></label><span>北京时间 · 按日期排序</span></div>'+scheduleRows(items,'all')+'</section>';
}
function grid(items){
  const {offset,days,rows}=layout(year,month),today=actualToday();let html=WEEK.map((w,i)=>'<div class="weekday '+([0,6].includes(i)?'weekend':'')+'">'+w+'</div>').join('');
  for(let i=0;i<rows*7;i++){
    const d=i-offset+1;if(d<1||d>days){html+='<div class="cell off"></div>';continue}
    const date=keyDate(year,month,d);html+='<div class="cell" data-date="'+date+'" tabindex="0" aria-label="'+date+' 新增直播"><span class="day '+(date===today?'current':'')+'">'+d+'</span><span class="addmark">＋</span>';
    for(const e of items.filter(v=>v.date===date))html+='<button class="ev" style="'+paint(e.team)+'" data-event="'+esc(e.id)+'" title="'+esc(timeText(e)+' '+TEAMS[e.team]+' '+e.title+' · 直播人 '+hostName(state,e))+'"><span class="evtop"><i></i><time>'+e.start+'</time>'+TEAMS[e.team]+'</span><span class="subject">'+esc(e.title)+'</span>'+(e.hostId?'<span class="subject">直播人 '+esc(hostName(state,e))+'</span>':'')+'</button>';
    html+='</div>';
  }
  return '<div class="gridscroll"><div class="grid">'+html+'</div></div>';
}
function renderCalendar(){
  const individual=calendarMode==='team',group=individual?team:calendarFilter,all=monthList(state,prefix()),items=all.filter(e=>group<0||e.team===group);
  const {offset,rows}=layout(year,month),weeks=Array(rows).fill(0);all.forEach(e=>weeks[Math.floor((offset+Number(e.date.slice(-2))-1)/7)]++);
  const peak=Math.max(1,...weeks);
  $('content').innerHTML='<div class="workspace"><section class="panel calpanel"><div class="panelhead"><div><h2>直播日历</h2><p>点击日期新增直播，点击场次编辑排期。</p></div><button class="btn" data-act="exportCalendar">'+icon('download')+'导出日历图片</button></div><div class="toolbar"><div class="segments"><button data-cal="all" class="'+(!individual?'active':'')+'">整体日历</button><button data-cal="team" class="'+(individual?'active':'')+'">团队海报</button></div><select id="calfilter" aria-label="选择日历班级">'+optionTeams(group,!individual)+'</select></div>'+(individual?'<div class="teamtools"><h3>'+TEAMS[team]+' · 日历海报</h3><button class="textbtn" data-act="editPoster">编辑海报文字</button></div><div class="posterWrap" id="posterwrap"></div><div class="agenda">'+scheduleRows(items,'class')+'</div>':grid(items))+'<div class="footnote">'+icon('time')+'直播时间均为北京时间</div></section><aside><section class="panel summary"><div class="sectiontitle"><h2>本月概览</h2>'+icon('chart')+'</div><div class="metrics"><div><strong>'+all.length+'</strong><span>直播场次</span></div><div><strong>'+new Set(all.map(e=>e.date)).size+'</strong><span>直播天数</span></div></div><div class="barchart">'+weeks.map((n,i)=>'<div class="bar '+(n===peak?'peak':'')+'" style="height:'+Math.max(2,n/peak*29)+'px" title="第'+(i+1)+'周 · '+n+'场"></div>').join('')+'</div></section>'+sidebar()+'</aside></div>';
  if(individual){
    const {canvas,hit}=drawCalendar(year,month,team,items,state.posters[prefix()+'/'+team]||{});canvas.className='poster';canvas.setAttribute('aria-label',TEAMS[team]+'月度直播海报');$('posterwrap').append(canvas);
    canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*canvas.width/r.width,y=(e.clientY-r.top)*canvas.height/r.height;const target=hit.slice().reverse().find(v=>x>=v.x&&x<v.x+v.w&&y>=v.y&&y<v.y+v.h);if(target?.event)editSession({id:target.event});else if(target?.day)editSession({date:keyDate(year,month,target.day),team})};
  }
}
function libraryResults(){
  const query=search.trim().toLowerCase();
  const list=state.courses.filter(c=>c.active&&(!category||c.category===category)&&(!query||(c.title+' '+c.description).toLowerCase().includes(query)));
  $('libresults').innerHTML=list.length?list.map(c=>courseCard(c,true)).join(''):'<div class="emptyline">没有符合条件的课程。</div>';
  $('resultcount').textContent=list.length+' 门课程';
}
function renderLibrary(){
  $('content').innerHTML='<section class="panel fullpanel library"><div class="panelhead"><div><h2>直播课程库</h2><p>统一维护直播主题和课程内容，供 9 个班独立选课。</p></div><button class="btn primary" data-act="addCourse">'+icon('plus')+'添加课程</button></div><div class="toolbar"><div class="filters"><label class="search">'+icon('search')+'<input id="search" placeholder="搜索课程名称或内容" aria-label="搜索课程" value="'+esc(search)+'"></label><select id="category" aria-label="课程分类"><option value="">全部分类</option>'+categories.map(cat=>'<option '+(cat===category?'selected':'')+'>'+cat+'</option>').join('')+'</select></div><span id="resultcount"></span></div><div class="cardgrid libgrid" id="libresults"></div></section>';libraryResults();
}
function shift(n){const d=new Date(year,month-1+n,1,12);if(d.getFullYear()<1000||d.getFullYear()>9999)return;year=d.getFullYear();month=d.getMonth()+1;render()}
btn('prev','prev','');btn('next','next','');btn('backup','backup','数据备份');
$('prev').onclick=()=>shift(-1);$('next').onclick=()=>shift(1);
$('thismonth').onclick=()=>{[year,month]=actualToday().split('-').map(Number);render()};
$('monthlabel').onclick=()=>dialog('选择月份','<div class="fields"><label>排课月份<input name="month" type="month" min="1000-01" max="9999-12" required value="'+prefix()+'"></label></div>',cancel+primary('查看月份'),fd=>{[year,month]=String(fd.get('month')).split('-').map(Number);closeDialog();render()});
$('nav').onclick=e=>{const el=e.target.closest('[data-page]');if(el){page=el.dataset.page;render()}};
$('content').onchange=e=>{
  if(e.target.id==='masterFilter'){masterFilter=Number(e.target.value);render()}
  if(e.target.id==='calfilter'){if(calendarMode==='team')setTeam(Number(e.target.value));else calendarFilter=Number(e.target.value);render()}
  if(e.target.id==='category'){category=e.target.value;libraryResults()}
};
$('content').oninput=e=>{if(e.target.id==='search'){search=e.target.value;libraryResults()}};
$('content').onkeydown=e=>{if(e.target.dataset.date&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}};
$('content').onclick=e=>{
  const el=e.target.closest('button,[data-date]');if(!el)return;const d=el.dataset;
  if(d.team!==undefined){setTeam(Number(d.team));if(page==='calendar')calendarMode='team';render()}
  else if(d.edithost)editHost(d.edithost);
  else if(d.act==='addHost')editHost();
  else if(d.event)editSession({id:d.event});
  else if(d.pick)editSession({courseId:d.pick,team});
  else if(d.date)editSession({date:d.date,team:calendarFilter<0?team:calendarFilter});
  else if(d.sub){sub=d.sub;render()}
  else if(d.cal){calendarMode=d.cal;if(d.cal==='team'&&calendarFilter>=0)setTeam(calendarFilter);render()}
  else if(d.detail)courseDetails(d.detail);
  else if(d.editcourse)editCourse(d.editcourse);
  else if(d.unlog)removeHistory(d.unlog);
  else if(d.act==='more'){showAll=!showAll;render()}
  else if(d.act==='addCourse')editCourse();
  else if(d.act==='history')recordHistory();
  else if(d.act==='new')editSession({team});
  else if(d.act==='editPoster')editPoster();
  else if(d.act==='exportTeam')exportImage('table',team,monthList(state,prefix(),team));
  else if(d.act==='exportMaster')exportImage('table',null,monthList(state,prefix()));
  else if(d.act==='exportCalendar'){
    const individual=calendarMode==='team',group=individual?team:calendarFilter<0?null:calendarFilter;
    const meta=individual?(state.posters[prefix()+'/'+group]||{}):group===null?{}:{filteredGrid:true,title:year+'年'+month+'月 '+TEAMS[group]+'直播日历'};
    exportImage('calendar',group,monthList(state,prefix(),group),meta);
  }
};
window.addEventListener('storage',e=>{if(e.key===STORAGE||e.key===null){try{state=readData();reminderDataChanged();render()}catch{toast('本机数据读取失败')}}});
artImage.addEventListener('load',()=>{if(page==='calendar'&&calendarMode==='team')render()});
