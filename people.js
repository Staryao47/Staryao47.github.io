"use strict";
function saveHost(data,raw,old=null){
  const name=raw.trim();
  if(!isText(name,60,true))throw Error('请填写 1 至 60 字的直播人姓名');
  const match=data.hosts.find(h=>h.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase()&&h.id!==old?.id);
  if(match){
    if(old)throw Error('名单里已有同名直播人');
    match.active=true;
    return match;
  }
  if(old){const h=data.hosts.find(h=>h.id===old.id);stale(old,h);h.name=name;return h}
  const h={id:crypto.randomUUID(),name,operatorId:'owner',active:true};
  data.hosts.push(h);
  return h;
}
function editHost(id){
  const old=id?state.hosts.find(h=>h.id===id):null;
  if(id&&!old)return;
  const body='<div class="fields"><label>直播人姓名<input required maxlength="60" name="name" value="'+esc(old?.name||'')+'" placeholder="姓名或常用称呼"></label><label>提醒负责人<input value="开发者本人" readonly></label></div>';
  dialog(old?'编辑直播人':'添加直播人',body,(old?'<button type="button" class="danger" id="archiveHost">'+(old.active?'停用':'恢复使用')+'</button>':'')+cancel+primary('保存'),async fd=>{
    if(await commit(s=>saveHost(s,String(fd.get('name')),old)))finish('直播人已保存');
  });
  if(old)$('archiveHost').onclick=async()=>{
    if(await commit(s=>{const h=s.hosts.find(h=>h.id===id);stale(old,h);h.active=!h.active}))finish(old.active?'已停用，已有排期保留直播人':'已恢复使用');
  };
}
function roster(){
  return '<section class="panel fullpanel"><div class="panelhead"><div><h2>直播人名单</h2><p>每场直播可指定一位直播人，当前由开发者统一接收提醒。</p></div><button class="btn primary" data-act="addHost">'+icon('plus')+'添加直播人</button></div>'+
    (state.hosts.length?'<div class="tablewrap"><table><thead><tr><th>直播人</th><th>提醒负责人</th><th>状态</th><th>操作</th></tr></thead><tbody>'+state.hosts.map(h=>'<tr><td>'+esc(h.name)+'</td><td>开发者本人</td><td>'+(h.active?'使用中':'已停用')+'</td><td><button class="textbtn" data-edithost="'+esc(h.id)+'">编辑</button></td></tr>').join('')+'</tbody></table></div>':'<div class="emptybox"><p>还没有直播人。可以在这里添加，也可以在排课时直接新建。</p></div>')+'</section>';
}
function renderPeople(){
  $('content').innerHTML='<div class="peopleSections">'+roster()+reminderPanel()+'</div>';
}
