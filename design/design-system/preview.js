const $=s=>document.querySelector(s);
let timer;
function toast(msg){
  $('#toast').textContent=msg;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').textContent='',2000);
}
function palette(dark){
  document.documentElement.classList.toggle('de-dark',dark);
  $('.switch').innerHTML=glyphs[dark?'sun':'moon'];
  $('.switch').setAttribute('aria-pressed',String(dark));
  for(const key of ['symbol','horizontal']){
    $(key==='symbol'?'#symbol':'#logo').src='../brand/logo/'+key+'/doever-'+key+'-'+(dark?'reverse':'color')+'.svg';
  }
  const colors=spec.colors[dark?'dark':'light'];
  function blocks(target,rows){
    $(target).replaceChildren();
    for(const [k,title,fg] of rows){
      const b=document.createElement('button');
      b.className='swatch';
      b.style.background=colors[k];
      b.style.color=colors[fg];
      b.title='--de-'+k;
      b.innerHTML=title+'<span>'+colors[k]+'</span>';
      b.onclick=async()=>{
        try{await navigator.clipboard.writeText(colors[k]);toast('已复制 '+colors[k])}
        catch{prompt('复制色值',colors[k])}
      };
      $(target).append(b);
    }
  }
  blocks('#brand',[['ink','曜石黑','paper'],['brand','活力橙','ink'],['paper','纯白','ink']]);
  blocks('#semantic',[['text','正文','surface'],['secondary','次要文字','surface'],['canvas','页面背景','text'],['accent','强调文字','surface'],...['success','warning','danger','info'].map((k,i)=>[k,['成功','警告','错误','信息'][i],'surface'])]);
}
palette(false);
$('.switch').onclick=()=>palette(!document.documentElement.classList.contains('de-dark'));
Object.entries(spec.type).forEach(([key,[s,h,w]],i)=>{
  const label=['让想法成为行动','今天的计划','最近使用','常用服务','随时随地，记录每一个想法。','管理我的收藏','上次更新于今天上午','DoEver.  ·  10:24'][i];
  $('#samples').insertAdjacentHTML('beforeend','<div class="line"><code>'+key+'</code><span style="font-size:'+s+'px;line-height:'+h+'px;font-weight:'+w+'">'+label+'</span><small>'+s+' / '+h+' · '+w+'</small></div>');
});
for(const v of Object.values(spec.space).slice(1)) $('.ruler').insertAdjacentHTML('beforeend','<code><i style="height:'+v+'px"></i>'+v+'</code>');
for(const v of Object.values(spec.radius).slice(1)) $('#radii').insertAdjacentHTML('beforeend','<code><i style="background:var(--de-subtle);border:1px solid var(--de-border);width:clamp(34px,10vw,56px);height:56px;border-radius:'+v+'px"></i>'+(v===999?'pill':v)+'</code>');
for(const [key,svg] of Object.entries(glyphs)) $('.icons').insertAdjacentHTML('beforeend','<a class="tile" href="icons/'+key+'.svg" download>'+svg+'<code>'+key+'</code></a>');
const input=$('#name'),feedback=$('#feedback');
function validate(){
  const n=Array.from(input.value.trim()).length,valid=n>=2&&n<=20;
  input.setAttribute('aria-invalid',String(!valid));
  feedback.style.color=valid?'var(--de-success)':'var(--de-danger)';
  feedback.textContent=valid?'名称可用':'请输入 2 至 20 个字符';
  return valid;
}
input.oninput=validate;
$('#save').onclick=()=>{
  if(!validate()){input.focus();return}
  const btn=$('#save');
  btn.disabled=true;btn.textContent='保存中…';
  setTimeout(()=>{btn.disabled=false;btn.textContent='保存';toast('示例已保存，仅本页有效')},650);
};
$('form').onsubmit=e=>{e.preventDefault();$('#save').click()};
$('#reset').onclick=()=>{input.value='';input.removeAttribute('aria-invalid');feedback.style.color='';feedback.textContent='试试输入一个字符，再点击保存。'};
$('#help').onclick=()=>$('#tip').textContent='输入名称后点击保存，或按回车。重置会清空示例内容。';
function highlight(){
  const section=Array.from(document.querySelectorAll('section')).filter(el=>el.getBoundingClientRect().top<160).pop();
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+section?.id));
}
addEventListener('scroll',highlight);highlight();
