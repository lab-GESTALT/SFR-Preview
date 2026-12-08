'use strict';
const data = window.ATLAS;
const byId = id => document.getElementById(id);
const $ = (tag, props={}, kids=[]) => Object.assign(document.createElement(tag), props);
const append = (node,...kids) => (node.append(...kids),node);
const family = {'Nature':'Nature 系列','Cell':'Cell 系列','Science':'Science 系列','CS':'计算机顶会'};
const labels = {c:'Skill 复刻图（左）｜原刊图（右）',r:'Skill 复刻图',o:'原刊图',t:'独立数据迁移（zero-shot）'};
const n3 = n => String(n).padStart(3,'0');
let filter = '*', limit = 24, found = [], current, trigger, zoomTrigger;
const detail=byId('detail'), zoom=byId('zoom'), cards=byId('cards');
const normalize = s => s.normalize('NFKC').toLowerCase();
const order = (a,b)=>b.n-a.n;
const img = (f,alt,loading='lazy')=>$( 'img',{src:f.src,alt,loading,decoding:'async',width:f.w,height:f.h});
const link = (href, str) => $('a',{href,textContent:str,target:'_blank',rel:'noopener noreferrer'});
function urlFor(row){return '#case-'+n3(row.n);}
function renderFilters(){
  byId('filters').replaceChildren(...['*',...Object.keys(family)].map(key=>{
    let count=key==='*'?data.length:data.filter(x=>x.family===key).length;
    const b=$('button',{type:'button',textContent:(family[key]??'全部')+' '+count});
    b.setAttribute('aria-pressed',String(filter===key));
    b.onclick=()=>{filter=key;limit=24;renderFilters();render();const target=[...byId('filters').children].find(x=>x.getAttribute('aria-pressed')==='true');target.focus();};
    return b;
  }));
}
function figureText(row){
 const [where,num]=row.figure.split(':');return (where==='main'?'图 ':where.toLowerCase().includes('ext')?'扩展数据图 ':'补充／附录图 ') + (num || row.figure);
}
function render(){
 const tokens=normalize(byId('search').value.trim()).split(/\s+/).filter(Boolean);
 found=data.filter(r=>(filter==='*'||r.family===filter) && tokens.every(t=>normalize([r.title,r.transfer,r.id,r.paper,r.figure,r.n,n3(r.n),family[r.family]].join(' ')).includes(t))).sort(order);
 byId('results').textContent=found.length?'显示 '+Math.min(limit,found.length)+' / '+found.length+' 组案例':'没有符合条件的案例';
 cards.replaceChildren(...found.slice(0,limit).map(row=>{
  const pic=row.media.r??row.media.c??row.media.t;
  const alt=row.media.r?'Skill 复刻图':row.media.c?'复刻与原刊对照':'独立迁移';
  const b=$('button',{className:'card',type:'button'});
  b.onclick=()=>openCase(row,b);
  return append(b,append($('div',{className:'art'}),img(pic,alt+'：'+row.title)),append($('div',{className:'cardcopy'}),$('span',{className:'tag',textContent:family[row.family]+' · '+figureText(row)}),$('strong',{textContent:row.title}),$('small',{textContent:row.withheld?'查看独立迁移与出处':'查看复刻与独立迁移'})));
 }));
 if(!found.length) cards.append($('p',{className:'empty',textContent:'试试作者名、刊会名、DOI 或更短的关键词。'}));
 byId('more').hidden=limit>=found.length;
}
function zoomIn(f, title, btn){
 zoomTrigger=btn;byId('zoomtitle').textContent=title;
 const image=img(f,title,'eager');const hit=$('button',{type:'button',className:'zoom-hit'});
 hit.setAttribute('aria-label','切换图像放大倍率');
 hit.onclick=()=>image.classList.toggle('big'); hit.append(image);
 byId('zoomframe').replaceChildren(hit);zoom.showModal();byId('zoomclose').focus();
}
function pane(key,row){
 const name=labels[key],f=row.media[key];
 const btn=$('button',{type:'button',textContent:'放大查看'});
 btn.onclick=()=>zoomIn(f,name,btn);
 const title=append($('figcaption'),$('span',{textContent:name}),btn);
 const cap=key==='t'?row.transfer:'';return append($('figure',{className:'panel panel-'+key}),title,img(f,name+'：'+row.title,'eager'),...(cap?[$('p',{className:'caption',textContent:cap})]:[]));
}
function openCase(r,source,writeHash=true){
 if(source)trigger=source;current=r;
 if(writeHash)history.replaceState(null,'',urlFor(r));
 const seg=[r.media.c?'c':'r',...(r.media.c?[]:['o']),'t'];
 const group=append($('div',{className:'detail-grid'+(r.media.c?' paired':' triptych')}),...seg.filter(k=>r.media[k]).map(k=>pane(k,r)));
 const evidence=$('div',{className:'evidence'});
 if(r.links.original) evidence.append(link(r.links.original,'正式论文 / 原刊出处'));
 r.links.transfer.forEach((u,i)=>evidence.append(link(u,'迁移来源 '+(i+1))));
 if(!r.withheld)evidence.append(link('https://creativecommons.org/licenses/by/4.0/','原刊许可 CC BY 4.0'));
 if(r.rights.includes('CC BY-SA')) evidence.append(link('https://creativecommons.org/licenses/by-sa/4.0/','相关素材许可 CC BY-SA 4.0'));
 const rights=r.rights||'',note=rights + (rights?'\n':'')+'图像为网页展示版，等比缩放，不把独立迁移冒充原刊实验。';
 byId('exhibit').replaceChildren($('p',{className:'overline',textContent:family[r.family]+' / '+figureText(r)}),$('h2',{textContent:r.title}),$('p',{className:'paperid',textContent:r.paper}),group,evidence,$('p',{className:'note',textContent:note}));
 const sequence=found.some(z=>z.n===r.n)?found:[...data].sort(order), at=sequence.indexOf(r);
 for(const [name,pos] of [['prev',at-1],['next',at+1]]){const b=byId(name),dest=sequence[pos];b.disabled=!dest;b.onclick=()=>dest&&openCase(dest);}
 if(!detail.open){detail.showModal();byId('close').focus();} detail.scrollTop=0;
}
byId('close').onclick=()=>detail.close();
byId('zoomclose').onclick=()=>zoom.close();
zoom.addEventListener('close',()=>zoomTrigger?.focus());
detail.addEventListener('close',()=>{history.replaceState(null,'','#collection');trigger?.focus();});
byId('search').oninput=()=>{limit=24;render();};
byId('more').onclick=()=>{const old=limit;limit+=24;render();cards.children[old]?.focus();};
function viaHash(){const m=location.hash.match(/^#case-(\d{3})$/);if(m){const row=data.find(x=>x.n===Number(m[1]));if(row)openCase(row,null,false);}}
window.addEventListener('hashchange',viaHash);
renderFilters();render();viaHash();
const hero=data.find(x=>x.n===100)??data.at(-1);const cover=$('button',{type:'button'});
cover.setAttribute('aria-label','打开精选案例 '+hero.title);
cover.onclick=()=>openCase(hero,cover);
cover.append(img(hero.media.t,'精选案例独立迁移图','eager'));
byId('cover').append(cover,$('p',{textContent:'精选迁移 · 北京三站温度与 PM₂.₅ 观测'}));
