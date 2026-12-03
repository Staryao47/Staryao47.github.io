"use strict";
const cancel='<button class="btn" type="button" data-close>取消</button>';
const primary=label=>'<button class="btn primary" type="submit">'+label+'</button>';
const closeDialog=()=>$('dialog').close();
function dialog(title,body,foot,submit) {
  $('form').innerHTML='<div class="dlghead"><h2 id="dlgtitle">'+esc(title)+'</h2><button type="button" class="iconbtn" data-close aria-label="关闭">'+icon('close')+'</button></div>'+body+'<div id="feedback" class="feedback" role="alert"></div><div class="dlgfoot">'+foot+'</div>';
  $('form').querySelectorAll('[data-close]').forEach(el=>el.onclick=closeDialog);
  $('form').onsubmit=e=>{e.preventDefault();submit?.(new FormData($('form')))};
  $('dialog').setAttribute('aria-labelledby','dlgtitle');
  if(!$('dialog').open)$('dialog').showModal();
  $('dialog').scrollTop=0;
}
function finish(msg){closeDialog();render();toast(msg)}
function defaultDate(){const now=actualToday();return now.slice(0,7)===prefix()?now:prefix()+'-01'}
function editSession(opts={}){
  const old=opts.id?state.events.find(e=>e.id===opts.id):null;
  if(opts.id&&!old)return;
  const initialTeam=old?.team??opts.team??team;
  const initialCourse=old?.courseId??opts.courseId??'';
  const picked=courseById(state,initialCourse);
  const values=old||{team:initialTeam,date:opts.date||defaultDate(),start:'20:00',end:'',title:picked?.title||'',description:picked?.description||'',status:opts.status||'planned'};
  let use=old?(old.courseId||'custom'):initialCourse;
  const body='<div class="fields"><div class="pair"><label>直播班级<select name="team">'+optionTeams(initialTeam)+'</select></label><label>直播日期<input type="date" name="date" required min="1000-01-01" max="9999-12-31" value="'+values.date+'"></label></div><div class="pair"><label>开始时间<input type="time" name="start" required value="'+values.start+'"></label><label>结束时间（选填）<input type="time" name="end" value="'+values.end+'"></label></div><label>直播人<select name="hostId"><option value="">待定</option>'+state.hosts.filter(h=>h.active||h.id===old?.hostId).map(h=>'<option value="'+esc(h.id)+'" '+(h.id===old?.hostId?'selected':'')+'>'+esc(h.name)+'</option>').join('')+'<option value="@new">＋ 新建直播人</option></select></label><label id="inlineHost" hidden>新直播人姓名<input name="hostName" maxlength="60" placeholder="输入姓名或常用称呼"></label><label>选择课程<select name="course" required></select></label><label>直播主题<input type="text" name="title" required maxlength="160" value="'+esc(values.title)+'" placeholder="填写直播主题"></label><label>课程内容<textarea name="description" maxlength="2500" rows="3" placeholder="填写本次直播的学习重点">'+esc(values.description)+'</textarea></label><label>提前提醒（分钟）<input name="lead" value="'+esc(old?.reminderMinutes?.join(', ')||'')+'" placeholder="跟随默认：'+esc(state.reminderMinutes.join(', '))+'"><small>留空跟随默认；多个时间用逗号分隔，例如 1440, 30。</small></label><label>上课状态<select name="status"><option value="planned">已排待上</option><option value="done" '+(values.status==='done'?'selected':'')+'>已上课程</option></select></label><div class="inlinehelp" id="slotHint"></div></div>';
  dialog(old?'编辑直播':opts.status==='done'?'按日期补录已上课程':'安排直播课程',body,(old?'<button type="button" class="danger" id="delEvent">删除排期</button>':'')+cancel+primary(old?'保存修改':opts.status==='done'?'确认补录':'确认排课'),async fd=>{
    const group=Number(fd.get('team')),selected=String(fd.get('course'));
    const e={id:old?.id||crypto.randomUUID(),team:group,date:String(fd.get('date')),start:String(fd.get('start')),end:String(fd.get('end')),title:String(fd.get('title')).trim(),description:String(fd.get('description')).trim(),status:String(fd.get('status')),courseId:selected==='custom'?null:selected};
    if(!e.title)return toast('请填写直播主题');
    if(e.end&&e.end<=e.start)return toast('结束时间须晚于开始时间');
    if(e.status==='done'&&e.date>actualToday())return toast('已上课程的日期不能晚于今天');
    if(!await commit(s=>{
      if(old)stale(old,s.events.find(x=>x.id===old.id));
      const lead=String(fd.get('lead')||'').trim();
      e.reminderMinutes=lead?parseMinutes(lead):null;
      const hostChoice=String(fd.get('hostId')||'');
      if(hostChoice==='@new')e.hostId=saveHost(s,String(fd.get('hostName')||'')).id;
      else {
        e.hostId=hostChoice||null;
        if(e.hostId&&e.hostId!==old?.hostId&&!s.hosts.some(h=>h.id===e.hostId&&h.active))throw Error('直播人已变更，请重新选择');
      }
      if(!e.courseId){const match=s.courses.find(c=>c.active&&cleanName(c.title)===cleanName(e.title));if(match)e.courseId=match.id}
      checkSlot(s,e,old);
      if(old)s.events[s.events.findIndex(x=>x.id===old.id)]=e;else s.events.push(e);
    }))return;
    [year,month]=e.date.split('-').map(Number);team=group;
    if(page==='master'&&masterFilter>=0)masterFilter=group;
    if(page==='calendar'&&calendarMode==='all'&&calendarFilter>=0)calendarFilter=group;
    finish('已保存，班级课表、总表和日历已同步');
  });
  const fields=$('form').elements;
  fields.hostId.onchange=()=>{const add=fields.hostId.value==='@new';$('inlineHost').hidden=!add;fields.hostName.required=add;if(add)fields.hostName.focus()};
  function applySelection(){
    const c=courseById(state,fields.course.value);
    if(c){fields.title.value=c.title;fields.description.value=c.description}
    else{fields.title.value='';fields.description.value=''}
  }
  function fillOptions(selected){
    const t=Number(fields.team.value),list=availableCourses(state,t,old?.id);
    if(old?.courseId&&old.team===t&&!list.some(c=>c.id===old.courseId))list.unshift(courseById(state,old.courseId));
    fields.course.innerHTML='<option value="" disabled>请选择本班可排课程</option>'+list.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.title)+'</option>').join('')+'<option value="custom">自定义主题</option>';
    fields.course.value=selected;
    if(fields.course.selectedIndex===-1)fields.course.value='';
  }
  function hint(){
    const t=Number(fields.team.value),m=fields.date.value.slice(0,7),n=monthList(state,m,t).length;
    $('slotHint').textContent=monthGoal(t)===null?'本班按需排课，本月已排 '+n+' 节。':'本班每月 2 节，所选月份已排 '+n+' 节。';
  }
  fillOptions(use);hint();fields.team.onchange=()=>{const prev=fields.course.value;fillOptions(prev);if(prev!==fields.course.value)applySelection();hint()};
  fields.date.onchange=hint;fields.course.onchange=applySelection;
  if(old)$('delEvent').onclick=()=>dialog('删除这场直播？','<p class="dialogdesc">'+esc(old.date+' '+timeText(old)+' · '+TEAMS[old.team])+'<br><strong>'+esc(old.title)+'</strong><br>将从班级课表、排课总表和日历中同步移除。</p>',cancel+primary('确认删除'),async ()=>{
    if(await commit(s=>{stale(old,s.events.find(x=>x.id===old.id));s.events=s.events.filter(x=>x.id!==old.id)}))finish('已删除排期');
  });
}
function courseDetails(id){
  const c=courseById(state,id);if(!c)return;
  dialog('课程详情','<div class="detailbody">'+tag(c)+'<h3>'+esc(c.title)+'</h3><p>'+esc(c.description||'暂未填写课程内容')+'</p></div>','<button class="btn" type="button" data-close>关闭</button><button class="btn primary" type="button" id="detailAction">'+(page==='planner'?'安排这门课':'编辑课程')+'</button>');
  $('detailAction').onclick=()=>page==='planner'?editSession({courseId:id,team}):editCourse(id);
}
function editCourse(id){
  const old=id?courseById(state,id):null;if(id&&!old)return;
  dialog(old?'编辑课程':'添加课程','<div class="fields"><label>课程名称<input maxlength="160" name="title" required value="'+esc(old?.title||'')+'"></label><label>课程分类<select name="category">'+categories.map(c=>'<option '+(c===old?.category?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>课程内容<textarea rows="5" name="description" maxlength="2500" placeholder="填写直播简介或课程重点">'+esc(old?.description||'')+'</textarea></label>'+(old?'<p class="inlinehelp">修改用于今后选课。已确认排期保留当时的主题和内容，可在排课总表中单独调整。</p>':'')+'</div>',(old?'<button class="danger" type="button" id="delCourse">删除课程</button>':'')+cancel+primary('保存课程'),async fd=>{
    const title=String(fd.get('title')).trim(),category=String(fd.get('category')),description=String(fd.get('description')).trim();
    if(!title)return toast('请填写课程名称');
    if(await commit(s=>{
      if(old)stale(old,courseById(s,id));
      const duplicate=s.courses.find(c=>c.id!==id&&cleanName(c.title)===cleanName(title));
      if(duplicate?.active)throw Error('课程库中已有同名课程');
      const dest=old?courseById(s,id):duplicate;
      if(dest)Object.assign(dest,{title,category,description,active:true});
      else s.courses.push({id:crypto.randomUUID(),title,category,description,active:true});
    }))finish('课程已保存');
  });
  if(old)$('delCourse').onclick=()=>dialog('从课程库删除这门课？','<p class="dialogdesc"><strong>'+esc(old.title)+'</strong><br>删除后将从各班可排课程中移除。已经排好的场次和已上记录会保留。</p>',cancel+primary('确认删除'),async ()=>{
    if(await commit(s=>{const c=courseById(s,id);stale(old,c);c.active=false}))finish('课程已从课程库移除');
  });
}
function recordHistory(){
  const t=team,eligible=availableCourses(state,t);
  const list=eligible.map(c=>'<label class="checkrow"><input type="checkbox" name="courses" value="'+esc(c.id)+'"><span>'+esc(c.title)+'</span></label>').join('');
  dialog(TEAMS[t]+' · 录入已上课程','<div class="historyintro"><p>只记得课名时，可一次勾选多门。记录会立即用于本班推荐。</p><button type="button" class="textbtn" id="dated">有上课时间？按日期补录</button></div><details class="pastebox"><summary>粘贴已有课名</summary><textarea id="paste" rows="3" placeholder="每行一个课名，可输入课程名中的独特关键词"></textarea><button type="button" class="btn" id="match">匹配并勾选</button><p id="matchHint" aria-live="polite"></p></details><div class="checklist">'+(list||'<p class="emptyline">当前课程均已上或已排。可在班级记录中更新已有排期。</p>')+'</div><p class="inlinehelp">无日期的记录只计入累计已上。已排的直播请在「班级记录」内标记为已上。</p>',cancel+primary('确认录入'),async fd=>{
    const selections=fd.getAll('courses');
    if(!selections.length)return toast('请至少勾选一门课程');
    if(await commit(s=>{
      for(const id of selections){const c=courseById(s,id);if(!c?.active||courseUsed(s,t,id))throw Error('课程可用状态已变化，请重新打开记录窗口');s.history.push({id:crypto.randomUUID(),courseId:id,team:t,date:'',title:c.title,description:c.description})}
    })){sub='history';finish('已录入 '+selections.length+' 门课程，本班推荐已更新')}
  });
  $('dated').onclick=()=>editSession({team:t,status:'done',date:actualToday()});
  $('match').onclick=()=>{
    const keys=[...new Set($('paste').value.split(/\r?\n/).map(v=>v.trim().replace(/^\s*\d+[.、)）]\s*/,'' )).filter(Boolean))];
    const misses=[];let n=0;
    for(const v of keys){
      const k=cleanName(v),all=state.courses.filter(c=>c.active);
      let found=all.filter(c=>cleanName(c.title)===k);
      if(!found.length&&k.length>=2)found=all.filter(c=>cleanName(c.title).includes(k));
      if(found.length===1&&eligible.some(c=>c.id===found[0].id)){const box=Array.from($('form').querySelectorAll('[name="courses"]')).find(x=>x.value===found[0].id);box.checked=true;n++}
      else misses.push(v+(found.length>1?'（匹配多门）':found.length?'（已上或已排）':'（未匹配）'));
    }
    $('matchHint').textContent='已匹配 '+n+' 项。'+(misses.length?'请核对：'+misses.join('、'):'');
  };
}
function removeHistory(id){
  const old=state.history.find(e=>e.id===id);if(!old)return;
  dialog('移除已上记录？','<p class="dialogdesc">'+esc(TEAMS[old.team]+' · '+old.title)+'<br>课程仍在库且没有其他排期时，会重新进入本班可排课程。</p>',cancel+primary('确认移除'),async ()=>{
    if(await commit(s=>{stale(old,s.history.find(e=>e.id===id));s.history=s.history.filter(e=>e.id!==id)}))finish('已移除记录');
  });
}
function editPoster(){
  const k=prefix()+'/'+team,old=state.posters[k],meta=old||{title:'',homework:''};
  dialog('编辑海报文字','<div class="fields"><label>海报标题<input name="title" maxlength="80" placeholder="'+TEAMS[team]+'直播安排" value="'+esc(meta.title)+'"></label><label>本月作业次数（选填）<input name="homework" type="number" min="0" max="999" value="'+esc(meta.homework)+'" placeholder="留空则隐藏"></label></div>',cancel+primary('保存'),async fd=>{
    if(await commit(s=>{stale(old,s.posters[k]);s.posters[k]={title:String(fd.get('title')).trim(),homework:String(fd.get('homework'))}}))finish('海报文字已保存');
  });
}
function restore(data){
  const legacy=data.version===1,d=importData(data);
  dialog('恢复排课备份？','<p class="dialogdesc">备份含 '+d.events.length+' 场直播、'+d.history.length+' 条无日期已上记录和 '+d.courses.filter(c=>c.active).length+' 门在库课程。确认后将替换当前工作台的数据。'+(legacy?'旧版直播会标为「已排待上」，可以逐场核对上课状态。':'')+'</p>',cancel+primary('确认恢复'),()=>{
    try{localStorage.setItem(STORAGE,JSON.stringify(d));state=d;storageOK=true;reminderDataChanged();finish('已恢复排课备份')}catch{toast('恢复失败，请检查浏览器存储空间')}
  });
}
$('backup').onclick=()=>{
  let hasOld=false;try{hasOld=!!localStorage.getItem(LEGACY)}catch{}
  dialog('排课数据备份','<p class="dialogdesc">课程库、各班记录、所有月份的排期和海报文字保存在当前浏览器。换电脑或浏览器前，可下载备份后导入恢复。</p>'+(hasOld?'<button type="button" class="textbtn" id="legacy">从本机旧版日历恢复排期</button>':''),'<button class="btn" type="button" id="restoreFile">导入备份</button><button class="btn primary" type="button" id="dump">下载备份</button>');
  $('dump').onclick=()=>{saveBlob(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),'直播排课备份-'+actualToday()+'.json');closeDialog()};
  $('restoreFile').onclick=()=>$('importfile').click();
  if(hasOld)$('legacy').onclick=()=>{try{restore(JSON.parse(localStorage.getItem(LEGACY)))}catch(err){toast(err.message)}};
};
$('importfile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{restore(JSON.parse(await file.text()))}catch(err){toast('读取失败：'+err.message)}
};
render();
