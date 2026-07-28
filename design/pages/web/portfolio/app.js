const $=s=>document.querySelector(s), dialog=$('dialog'), input=$('input'), offline=location.protocol==='file:';
let all=projects, category='全部', limit=12;
const num=i=>String(i+1).padStart(3,'0');
function render(){
 const q=input.value.trim().toLowerCase();
 const results=all.map((p,i)=>({...p,id:num(i)})).filter(p=>(category==='全部'||category===p.category)&&[p.title,p.category,p.path,p.id].join(' ').toLowerCase().includes(q));
 $('#cards').innerHTML=results.slice(0,limit).map(p=>`<a class="card" href="${offline?'#':''}${p.path}"><div class="cover"><img loading="lazy" src="assets/${p.cover}.svg" alt=""><b>/ ${p.id}</b></div><div class="copy"><h2><em>↗</em>${p.title}</h2><p>${p.description}</p></div></a>`).join('')||'<p>没有匹配的作品，请更换关键词或分类。</p>';
 $('#more').hidden=results.length<=limit;
 $('#more').textContent='加载更多 · '+Math.min(limit,results.length)+' / '+results.length;
 for(const b of $('#filters').children)b.setAttribute('aria-pressed',b.textContent===category);
}
for(const name of ['全部','效率','设计','生活','创意']){
 const b=document.createElement('button');b.textContent=name;b.onclick=()=>{category=name;limit=12;render()};$('#filters').append(b)
}
$('#view').onclick=e=>{
 const list=$('#cards').classList.toggle('list');
 e.currentTarget.textContent=list?'⊞':'☰';e.currentTarget.setAttribute('aria-label',list?'切换网格视图':'切换列表视图')
};
$('#search').onclick=()=>{$('#find').hidden=false;$('#works').scrollIntoView();input.focus()};
input.oninput=()=>{limit=12;render()};
$('#clear').onclick=()=>{input.value='';$('#find').hidden=true;limit=12;render();$('#search').focus({preventScroll:true})};
document.onkeydown=e=>{if(dialog.open)return;if(e.key==='/'&&e.target!==input){e.preventDefault();$('#search').click()}if(e.key==='Escape'&&!$('#find').hidden)$('#clear').click()};
$('#more').onclick=()=>{limit+=12;render()};
$('#stress').onclick=()=>{
 all=all===projects?Array.from({length:108},(_,i)=>i<12?projects[i]:{...projects[i%12],title:'想法 '+num(i),path:'/idea-'+num(i)+'/',description:'待实现的想法。'}):projects;
 $('#stress').textContent=all===projects?'预览 108 项':'恢复 12 项';category='全部';input.value='';limit=12;render();$('#works').scrollIntoView()
};
function route(){
 const path=offline?location.hash.slice(1):location.pathname;
 const p=all.find(x=>x.path===path);
 if(!p){dialog.close();return}
 $('article').innerHTML=`<small>DOEVER. / ${p.category}</small><img src="assets/${p.cover}.svg" alt=""><h2>${p.title}</h2><p>${p.description}</p><code>${p.path}</code><p>功能筹备中，敬请期待。</p>`;
 dialog.showModal();
}
$('#cards').onclick=e=>{
 const a=e.target.closest('a');if(!a||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();history.pushState({project:true},'',a.href);route()
};
$('#about').onclick=()=>{$('article').innerHTML='<small>ABOUT ME</small><h2>你好，这里是 DoEver.</h2><p>我想把生活里遇到的小问题，变成一个个能直接用的工具。这里记录着我从第一个想法走到第 100 个的过程。</p>';dialog.showModal()};
function closePanel(){if(history.state?.project)history.back();else{dialog.close();if(location.hash.startsWith('#/'))history.replaceState(null,'',location.pathname)}}
$('#close').onclick=closePanel;dialog.oncancel=e=>{e.preventDefault();closePanel()};dialog.onclick=e=>{if(e.target===dialog)closePanel()};
onpopstate=route;render();route();
