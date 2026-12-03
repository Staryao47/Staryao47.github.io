"use strict";
const STORAGE = 'studio-nine.course-planner.v2';
const LEGACY = 'bojiancalendar.v1';
const categories = ['内容创作','拍剪实操','账号运营','保险专题','合规培训'];
const initialCourses = [
  ['基于目标客户，创作个性化内容',0,'结合大家的【客户调研】作业，梳理目标客户群体的关注点，创作适合自己目标客户的个性化内容。'],
  ['《采访100系列》访谈视频全解析',1,'从选题策划到内容呈现，拆解访谈视频的内容结构、采访技巧和拍摄方法。通过真实、有温度的对话展现个人专业价值，让日常交流也能成为优质作品。'],
  ['《个养系列》私域直播实操技巧大放送',3,'找准客户真实养老需求，找到沟通切入点；吃透养老规划话题，提升客户经营谈单能力；学习私域直播落地方法，助力开门红。'],
  ['自媒体违规案例及合规建议',4,'结合自媒体违规案例，识别内容发布中的风险点，练习将原稿调整为适合发布的科普表达。'],
  ['作品数据复盘与账号起号逻辑',2,'如何查看作品数据，新手必看的数据复盘方法，以及如何用复盘结果调整账号起号阶段的内容。'],
  ['小红书图文美化与拍剪实战技巧',1,'小红书图文制作实操：利用平台自带工具美化内容，借助 AI 工具高效创作图文，练习 5 分钟从拍摄到剪辑，快速产出一条高质量短视频。'],
  ['《拓客类专题》从客户问题切入',3,'围绕开门红阶段适合拓客的险种与话题，从客户关心的问题切入，把专业知识写成通俗易懂、贴近需求的科普内容，打开沟通话题。'],
  ['我的个人故事',0,'拆解优秀的个人故事视频，学习怎么拍、怎么讲。通过案例提炼表达逻辑和拍摄技巧，制作可用于个人介绍、账号主页置顶或私发客户的视频名片。'],
  ['《保单检视》家庭保障梳理',3,'家庭保单盘点、保障缺口排查，借助保单检视深耕客户经营。'],
  ['AI短剧实战',1,'从角色设定、剧情编排到分镜设计，让保险科普场景更有趣味性。'],
  ['使用 WordBuddy 搭建自己的人设内容库',0,'使用 WordBuddy 整理个人经历、专业素材和常用表达，搭建可持续补充的人设内容库。'],
  ['《财富系列1》财富科普内容大解析',3,'拆解财富科普内容，学习如何围绕高净值客户关心的问题设计选题、吸引目标受众。'],
  ['《财富系列2》财富类硬核科普内容创作',3,'梳理财富类硬核科普的表达方式，探讨如何兼顾专业深度、受众反馈和内容转化。']
];
function seed() {
  return {version:2, courses:initialCourses.map(([title,cat,description],i)=>({id:'course-'+(i+1),title,category:categories[cat],description,active:true})),reminderMinutes:[30],hosts:[],events:[],history:[],posters:{}};
}
const monthGoal = team => team < 7 ? 2 : null;
const cleanName = value => value.toLowerCase().replace(/[\s《》【】“”‘’：:，,、。？！!?·﹣—\-]/g,'');
const courseById = (data,id) => data.courses.find(c=>c.id===id);
const courseUsed = (data,team,id,exceptId) => [...data.events,...data.history].some(e=>e.team===team && e.courseId===id && e.id!==exceptId);
const availableCourses = (data,team,exceptId) => data.courses.filter(c=>c.active&&!courseUsed(data,team,c.id,exceptId));
const monthList = (data,monthKey,team=null) => data.events.filter(e=>e.date.slice(0,7)===monthKey&&(team===null||e.team===team)).sort(ordered);
const completedList = (data,team) => [...data.events.filter(e=>e.team===team&&e.status==='done'),...data.history.filter(e=>e.team===team)].sort((a,b)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'zh-CN'));
const teamOK = team=>Number.isInteger(team)&&team>=0&&team<TEAMS.length;
const isText = (v,max,required=false)=>typeof v==='string'&&v.length<=max&&(!required||!!v.trim());
function validate(data) {
  if (!data||data.version!==2||!Array.isArray(data.courses)||!Array.isArray(data.events)||!Array.isArray(data.history)||!data.posters||typeof data.posters!=='object'||Array.isArray(data.posters)) throw Error('备份格式不正确');
  const ids=new Set(), checkId=o=>{if(!o||!isText(o.id,150,true)||ids.has(o.id))throw Error('记录编号缺失或重复');ids.add(o.id)};
  // Existing v2 backups predate hosts. Keep their schedules and leave assignments open.
  if(data.reminderMinutes===undefined)data.reminderMinutes=[30];
  if(!validMinutes(data.reminderMinutes))throw Error('默认提醒时间无效');
  if(data.hosts===undefined)data.hosts=[];
  if(!Array.isArray(data.hosts))throw Error('直播人名单格式不正确');
  for(const h of data.hosts){
    checkId(h);
    if(!isText(h.name,60,true)||typeof h.active!=='boolean'||h.operatorId!=='owner')throw Error('直播人或提醒负责人无效');
  }
  const hostIds=new Set(ids);
  for(const c of data.courses){checkId(c);if(!isText(c.title,160,true)||!isText(c.description,2500)||!categories.includes(c.category)||typeof c.active!=='boolean')throw Error('课程内容有误')}
  const courseIds=new Set(data.courses.map(c=>c.id));
  for(const e of [...data.events,...data.history]){
    checkId(e);
    if(!teamOK(e.team)||!(e.courseId===null||courseIds.has(e.courseId))||!isText(e.title,160,true)||!isText(e.description,2500))throw Error('班级课程记录有误');
  }
  for(const e of data.events){
    if(e.reminderMinutes!==undefined&&e.reminderMinutes!==null&&!validMinutes(e.reminderMinutes))throw Error('课程提醒时间无效');
    if(e.hostId===undefined)e.hostId=null;
    if(e.hostId!==null&&!hostIds.has(e.hostId))throw Error('直播人关联无效');
  }
  for(const e of data.history)if(e.date!==''&&!validDate(e.date))throw Error('上课记录日期有误');
  for(const e of data.events)if(!validDate(e.date)||!validTime(e.start)||(e.end!==''&&(!validTime(e.end)||e.end<=e.start))||!['planned','done'].includes(e.status))throw Error('直播日期、时间或状态有误');
  for(const [key,p] of Object.entries(data.posters))if(!/^\d{4}-(0[1-9]|1[0-2])\/[0-8]$/.test(key)||!p||!isText(p.title,80)||typeof p.homework!=='string'||!/^\d{0,3}$/.test(p.homework))throw Error('海报设置有误');
  return data;
}
function importData(raw){
  if(raw?.version!==1)return validate(raw);
  if(!Array.isArray(raw.events)||!raw.posters)throw Error('旧版备份内容有误');
  const d=seed();
  d.posters=raw.posters;
  d.events=raw.events.map(e=>{
    const course=d.courses.find(c=>cleanName(c.title)===cleanName(e.title));
    return {...e,courseId:course?.id||null,description:course?.description||'',status:'planned'};
  });
  return validate(d);
}
function readData(){const raw=localStorage.getItem(STORAGE);return raw===null?seed():validate(JSON.parse(raw))}
function checkSlot(data, e, old) {
  const key=e.date.slice(0,7);
  const others=monthList(data,key,e.team).filter(v=>v.id!==e.id);
  const sameMonth=old&&old.team===e.team&&old.date.slice(0,7)===key;
  if(!sameMonth&&monthGoal(e.team)!==null&&others.length>=monthGoal(e.team)) throw Error(TEAMS[e.team]+'这个月已排满 2 节，请调整月份或已有排期');
  const overlaps=other=>e.date===other.date && (e.start===other.start || (e.start<(other.end||other.start)&&other.start<(e.end||e.start)));
  if(others.some(overlaps))throw Error('本班这个时段已有直播，请调整时间');
  if(e.courseId&&(!old||old.team!==e.team||old.courseId!==e.courseId)){
    if(!courseById(data,e.courseId)?.active||courseUsed(data,e.team,e.courseId,e.id))throw Error('这门课已上、已排或已从课程库移除，请重新选择');
  }
}

function hostName(data, event) {
  return data.hosts.find(h=>h.id===event.hostId)?.name||'待定';
}
function sessionOperator(data,event){
  return data.hosts.find(h=>h.id===event.hostId)?.operatorId||'owner';
}

function validMinutes(values){
  return Array.isArray(values)&&values.length>=1&&values.length<=8&&values.every(v=>Number.isInteger(v)&&v>=0&&v<=43200)&&new Set(values).size===values.length;
}
function parseMinutes(text){
  const items=text.trim().split(/[，,、\s]+/);
  if(items.some(v=>!/^\d+$/.test(v)))throw Error('请填写提前分钟数，多个时间用逗号分隔');
  const values=[...new Set(items.map(Number))].sort((a,b)=>b-a);
  if(!validMinutes(values))throw Error('可设置 1 至 8 个提醒，每个为 0 至 43200 分钟');
  return values;
}
function effectiveMinutes(data,e){return e.reminderMinutes??data.reminderMinutes}

// Apply the owner's supplied calendar once per local planner, so subsequent edits persist.
function importDecemberSchedule(data,source){
  if(data.december2026Imported)return;
  const catalog=new Map();
  for(const raw of source.courses){
    let linked=data.courses.find(c=>c.id===raw.id)||data.courses.find(c=>cleanName(c.title)===cleanName(raw.title));
    if(!linked){linked={...raw,active:true};data.courses.push(linked)}
    catalog.set(raw.id,{linked,raw});
  }
  for(const item of source.events){
    const team=TEAMS.indexOf(item.team);
    if(team<0)throw Error('排期中的班级未知');
    const {linked,raw}=catalog.get(item.courseId);
    const title=item.title||raw.title;
    const sameCourse=e=>e.courseId===linked.id||[raw.title,title].some(t=>cleanName(e.title)===cleanName(t));
    const existing=data.events.find(e=>e.team===team&&e.date===item.date&&e.start===item.start&&sameCourse(e));
    const values={team,date:item.date,start:item.start,end:item.end,title,courseId:linked.id};
    if(existing){Object.assign(existing,values);if(!existing.description)existing.description=linked.description;continue}
    data.events.push({...values,id:'dec26-'+team+'-'+item.date.slice(-2)+'-'+item.courseId,status:'planned',description:linked.description,hostId:null,reminderMinutes:null});
  }
  data.december2026Imported=true;
}
