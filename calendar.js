const TEAMS=['何不团队','慧佳团队','重庆红人班','深圳红人班','Hello团队','北京红人班','惯诚红人班','全国红人班','梦之队'];
const PALETTE=[
 ['#ae456d','#fff0f5','#f2cfdd','#d56a91'],['#8a6098','#f7f0fa','#e7d7ed','#ac81bd'],
 ['#ad6738','#fff3e9','#f2ddca','#dd9b65'],['#3f7493','#eff7fb','#cfdfed','#74a5c4'],
 ['#4b8163','#f0f8f1','#d5e8d9','#71a884'],['#5b69a1','#f1f3fc','#d9ddf1','#7f90c5'],
 ['#916e32','#fcf6e7','#eee0bb','#c9a354'],['#347e7b','#ecf8f7','#d0e7e5','#63a5a1'],
 ['#956268','#fff1ef','#efd6d3','#c18386']];
const WEEK=['周日','周一','周二','周三','周四','周五','周六'];
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const keyDate=(y,m,d)=>y+'-'+pad(m)+'-'+pad(d);
const actualToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function layout(y,m){
 const offset=new Date(y,m-1,1,12).getDay(),days=new Date(y,m,0,12).getDate();
 return {offset,days,rows:Math.ceil((offset+days)/7)};
}
function validDate(d){if(!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;const [y,m,day]=d.split('-').map(Number);return y>=1000&&y<=9999&&m>=1&&m<=12&&day>=1&&day<=layout(y,m).days}
const validTime=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const ordered=(a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start)||a.team-b.team;
const paths={grid:'<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M7 2v5m10-5v5M3 10h18m-14 4h2m3 0h2m3 0h1"/>',team:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a4 4 0 0 1 3 4v2"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',prev:'<path d="m14 6-6 6 6 6"/>',next:'<path d="m9 6 6 6-6 6"/>',chart:'<path d="M3 19h18M6 16v-5m6 5V5m6 11V8"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v1"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',backup:'<path d="M4 8h16v12H4zM3 4h18v4H3zm6 8h6"/>',edit:'<path d="m5 15-1 5 5-1L20 8l-4-4zM13 7l4 4"/>',eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>'};
const icon=k=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>';
Object.assign(paths,{
  book:'<path d="M3 5c3-1.5 6-1.5 9 1 3-2.5 6-2.5 9-1v14c-3-1.5-6-1.5-9 1-3-2.5-6-2.5-9-1zM12 6v14"/>',
  list:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  check:'<path d="m5 12 4 4L19 6"/>',time:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  history:'<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7m3-4v5l3 2"/>',
  layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  film:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 10h18M7 6l3 4m3-4 3 4"/>',
  shield:'<path d="m12 3 8 3v5c0 5-4 8-8 10-4-2-8-5-8-10V6z"/><path d="m8 11 3 3 5-6"/>',
  mic:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-3 0h6"/>',
  down:'<path d="m6 9 6 6 6-6"/>',folder:'<path d="M3 6h6l2 3h10v10H3z"/>',trash:'<path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/>'
});
