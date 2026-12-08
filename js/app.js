import { api, news, equal, ids, mediaURL, onlineURL } from './api.js';
import { templates } from './templates.js';
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const page = document.body.dataset.page, params = new URLSearchParams(location.search);
const slug = document.body.dataset.slug || params.get('slug') || '';
const originalCats = ['actualidad','politica','sociedad','deportes','cultura','turismo','economia','tecnologia'];
const originalGeo = ['pisco','ica','peru'];
const fallbackImage = 'img/logo2.png';
const categoryURL = s => originalCats.includes(s) ? s+'.html' : 'categoria.html?slug='+encodeURIComponent(s);
const localityURL = s => originalGeo.includes(s) ? s+'.html' : 'localidad.html?slug='+encodeURIComponent(s);
const articleURL = s => 'noticia.html?slug='+encodeURIComponent(s);
const make = (tag, text, cls) => { const e=document.createElement(tag); if(text!=null)e.textContent=text;if(cls)e.className=cls;return e; };
const set = (root,sel,text) => {const e=$(sel,root);if(e)e.textContent=text??'';return e;};
const template = name => {const t=document.createElement('template');t.innerHTML=templates[name];return t.content.firstElementChild;}; // only trusted local static templates
const slot = k => $('[data-slot="'+k+'"]');
const upper = s => String(s??'').toLocaleUpperCase('es-PE');
const date = (s,short=false) => s && !isNaN(Date.parse(s)) ? new Intl.DateTimeFormat('es-PE',{day:'numeric',month:short?'short':'long',year:'numeric',timeZone:'America/Lima'}).format(new Date(s)) : '';
const label = (el,txt) => {if(!el)return;const icon=$('i',el);el.replaceChildren();if(icon)el.append(icon,' ');el.append(document.createTextNode(txt??''));};
function photo(img,url,alt='Punto Pisco') {
  if(!img)return;
  img.alt=alt || 'Punto Pisco';img.addEventListener('error',()=>{if(!img.src.endsWith(fallbackImage))img.src=fallbackImage;},{once:true});
  img.src=url || fallbackImage;
}
function status(root,msg,retry=false) {
  if(!root)return; const p=make('p',msg,'pp-status');p.setAttribute('role','status');
  if(retry){const b=make('button','Reintentar','btn btn-sm btn-link');b.onclick=()=>location.reload();p.append(' ',b);}
  root.replaceChildren(p);
}
async function safely(root,fn) {
  try {return await fn();} catch(e){console.warn('Punto Pisco:',e.message);status(root,'No se pudo cargar el contenido. Inténtalo nuevamente.',true);}
}
function card(type,n,index=0) {
  const el=template(type), href=articleURL(n.slug);
  for(const a of $$('a',el))a.href=href;
  if(el.matches('a'))el.href=href;
  photo($('img',el),mediaURL(n),n.portada_alt||n.titulo);
  const heading=$('h2,h3',el);if(heading){const a=$('a',heading);(a||heading).textContent=n.titulo;}
  for(const s of $$('.etiqueta-categoria,.categoria-tarjeta,.noticia-categoria,.categoria-geografica',el))s.textContent=upper(n.categoria);
  set(el,'.etiqueta-localidad',upper(n.localidad));
  set(el,'p:not(.noticia-fecha)',n.bajada||'');
  set(el,'.metadatos-reciente span:first-child',upper(n.categoria));
  set(el,'.metadatos-reciente span:last-child',upper(date(n.publicada_en,true)));
  const geoMeta=$$('.metadatos-geograficos span',el);if(geoMeta[1])label(geoMeta[1],type==='geoPrincipal'?upper(n.localidad):upper(date(n.publicada_en,true)));
  const datos=$$('.datos-noticia span,.datos-geograficos span',el);if(datos[0])label(datos[0],date(n.publicada_en));if(datos[1])label(datos[1],n.autor||'Redacción Punto Pisco');
  const time=$('time',el);if(time){time.dateTime=n.publicada_en;time.textContent=date(n.publicada_en);}
  set(el,'.numero-mas-leida',String(index+1).padStart(2,'0'));
  if(type==='leida')label($('.visitas-noticia',el),(Number(n.visitas_30_dias)||0).toLocaleString('es-PE')+' lecturas en 30 días');
  if(type==='destacada'){const wrapper=make('div',null,'col-12 col-md-6');wrapper.append(el);return wrapper;}
  return el;
}
function render(root,rows,type,message='Aún no hay noticias publicadas en esta sección.') {
  if(!rows.length){status(root,message);return;}
  root.replaceChildren(...rows.map((n,i)=>card(type,n,i)));
}
let cats=[],locs=[],cfg={},sections=[],selection=[];
const bySlug=(rows,s)=>rows.find(c=>c.slug===s);
function descendants(id) {
  const out=new Set([String(id)]);let changed=true;
  while(changed){changed=false;for(const l of locs)if(out.has(String(l.padre_id))&&!out.has(String(l.id))){out.add(String(l.id));changed=true;}}
  return [...out];
}
function categoryPicture(c) {return onlineURL(c.imagen_url)||(originalCats.includes(c.slug)?'img/inicio/'+c.slug+'.jpg':fallbackImage);}
function section(code){return sections.find(s=>s.codigo===code);}
function activeWindow(row){const now=Date.now();return (!row.activo_desde||Date.parse(row.activo_desde)<=now)&&(!row.activo_hasta||Date.parse(row.activo_hasta)>now);}
function unique(rows){return [...new Map(rows.map(n=>[n.id,n])).values()];}
function limit(s, fallback){return Math.max(1,Math.min(100,Number(s?.limite)||fallback));}
function filters(s,extra={}) {
  const f=s.filtro && typeof s.filtro==='object'?s.filtro:{};
  const p={...extra};
  if(f.categoria_id && /^\d+$/.test(String(f.categoria_id)))p.categoria_id=equal(f.categoria_id);
  else if(typeof f.categoria_slug==='string'&&bySlug(cats,f.categoria_slug))p.categoria_id=equal(bySlug(cats,f.categoria_slug).id);
  if(f.localidad_id && /^\d+$/.test(String(f.localidad_id)))p.localidad_id=ids(descendants(f.localidad_id));
  else if(typeof f.localidad_slug==='string'&&bySlug(locs,f.localidad_slug))p.localidad_id=ids(descendants(bySlug(locs,f.localidad_slug).id));
  if(typeof f.destacada==='boolean')p.destacada=equal(f.destacada);
  return p;
}
async function manual(s) {
  const selected=selection.filter(x=>String(x.seccion_id)===String(s.id)&&activeWindow(x)).sort((a,b)=>a.posicion-b.posicion||a.id-b.id);
  const keys=[...new Set(selected.map(x=>x.noticia_id))].slice(0,100);
  if(!keys.length)return [];
  const found=await news({id:ids(keys),limit:keys.length});return keys.map(id=>found.find(n=>n.id===id)).filter(Boolean);
}
async function sectionNews(code,extra={},defaultLimit=4) {
  const s=section(code);if(!s)return [];
  const max=limit(s,defaultLimit);
  const selected=s.tipo==='automatico'?[]:await manual(s);
  if(s.tipo==='manual')return selected.slice(0,max);
  if(code==='ultima_hora' && s.tipo==='mixto' && !Object.keys(s.filtro||{}).length)return selected.slice(0,max);
  let more;
  if(code==='mas_leidas'){
    const rank=await api('v_mas_leidas_30_dias',{select:'noticia_id,visitas_30_dias',visitas_30_dias:'gt.0',order:'visitas_30_dias.desc,noticia_id.asc',limit:max});
    if(!rank.length)more=[];
    else {const found=await news({id:ids(rank.map(r=>r.noticia_id)),...filters(s,extra),limit:max});more=rank.map(r=>{const n=found.find(n=>n.id===r.noticia_id);return n?{...n,visitas_30_dias:r.visitas_30_dias}:null;}).filter(Boolean);}
  }else {
    const base=code==='destacadas'?{destacada:'eq.true'}:{};
    more=await news({...base,...filters(s,extra),limit:max});
  }
  return unique([...selected,...more]).slice(0,max);
}
function navLinks() {
  const nav=$('.menu-punto .navbar-nav'), footer=$('.footer-enlaces');
  if(nav){
    const anchor=$('.dropdown',nav);
    for(const li of [...nav.children])if(li!==anchor&&!$('a[href="index.html"]',li))li.remove();
    for(const c of cats){const li=make('li',null,'nav-item'), a=make('a',upper(c.nombre),'nav-link');a.href=categoryURL(c.slug);if(page==='categoria'&&slug===c.slug){a.classList.add('active');a.setAttribute('aria-current','page');}li.append(a);nav.insertBefore(li,anchor);}
  }
  if(footer){footer.replaceChildren(...cats.map(c=>{const li=make('li'),a=make('a',c.nombre);a.href=categoryURL(c.slug);li.append(a);return li;}));}
}
function configuration() {
  if(typeof cfg.nombre_sitio==='string'&&cfg.nombre_sitio.trim()){set(document,'.cabecera-punto h1',cfg.nombre_sitio);set(document,'.footer-logo',cfg.nombre_sitio);}
  if(typeof cfg.descripcion_sitio==='string'&&cfg.descripcion_sitio.trim())set(document,'.footer-descripcion',cfg.descripcion_sitio);
  const logo=onlineURL(cfg.logo_url);if(logo)photo($('.logo-enlace img'),logo,'Logo de '+(cfg.nombre_sitio||'Punto Pisco'));
  for(const area of $$('.cabecera-redes,.footer-redes')){
    for(const a of $$('a',area)){
      const type=a.getAttribute('aria-label')?.toLowerCase();
      const link=onlineURL(cfg.redes_sociales?.[type]);
      if(link)a.href=link;else {a.removeAttribute('href');a.setAttribute('aria-disabled','true');a.title='Red social pendiente de configurar';}
    }
    const youtube=onlineURL(cfg.redes_sociales?.youtube);
    if(youtube){const a=make('a');a.href=youtube;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','YouTube');a.append(make('i',null,'bi bi-youtube'));area.append(a);}
  }
  if(page==='institucional'&&slug==='contacto'){
    const c=cfg.contacto_publico||{}, el=$('.contacto-informacion');
    const vals=[c.correo,c.telefono,c.direccion].filter(x=>typeof x==='string'&&x.trim());
    if(vals.length){const div=make('div',null,'pp-contacto-datos');div.append(...vals.map(x=>make('p',x)));el?.append(div);}
  }
}
async function ads() {
  const targets=$$('[data-ad]');if(!targets.length)return;
  const [spaces,ads]=await Promise.all([
    api('espacios_publicitarios',{select:'id,codigo,activo',activo:'eq.true'}),
    api('anuncios',{select:'id,espacio_id,titulo,url_destino,multimedia_id,prioridad,activo_desde,activo_hasta,estado',estado:'eq.activo',order:'prioridad.desc,id.desc',limit:100})
  ]);
  const mediaIds=[...new Set(ads.map(a=>a.multimedia_id).filter(Boolean))];
  const media=mediaIds.length?await api('multimedia',{select:'id,ruta_storage,url_externa,tipo,texto_alternativo',id:ids(mediaIds),limit:100}):[];
  for(const root of targets){
    const sp=spaces.find(s=>s.codigo===root.dataset.ad);
    const picked=sp&&ads.filter(a=>String(a.espacio_id)===String(sp.id)&&activeWindow(a)).map(a=>({a,m:media.find(m=>m.id===a.multimedia_id)})).find(x=>x.m?.tipo==='imagen'&&mediaURL(x.m));
    if(!picked){if(root.dataset.ad!=='categoria_superior'){for(const x of $$('[data-pp-status]',root))x.remove();const a=make('a','Espacio disponible · Contacto','pp-ad-empty');a.href='contacto.html';root.append(a);}continue;}
    const {a,m}=picked,img=make('img',null,'pp-ad-img');photo(img,mediaURL(m),m.texto_alternativo||a.titulo||'Publicidad');img.loading='lazy';
    const link=onlineURL(a.url_destino);
    if(root.dataset.ad==='categoria_superior'){
      root.replaceChildren(make('span','PUBLICIDAD','publicidad-superior'),img);
      if(link){root.href=link;root.target='_blank';root.rel='sponsored noopener noreferrer';}else{root.removeAttribute('href');}
    }else{
      for(const x of $$('[data-pp-status]',root))x.remove();
      if(link){const linkEl=make('a',null,'pp-ad-link');linkEl.href=link;linkEl.target='_blank';linkEl.rel='sponsored noopener noreferrer';linkEl.append(img);root.append(linkEl);}else root.append(img);
    }
  }
}
async function home(){
  [sections,selection]=await Promise.all([
    api('secciones_portada',{select:'id,codigo,titulo,tipo,filtro,limite,orden,activa',activa:'eq.true',order:'orden.asc'}),
    api('elementos_portada',{select:'id,seccion_id,noticia_id,posicion,activo_desde,activo_hasta',order:'posicion.asc',limit:1000})
  ]);
  const sectionBlocks={principal:'.bloque-principal',destacadas:'.seccion-destacadas',recientes:'.seccion-recientes',mas_leidas:'.seccion-mas-leidas',carrusel_categorias:'.seccion-categorias',subcategorias:'.seccion-subcategorias',ultima_hora:'.franja-ultima-hora'};
  for(const [k,selector] of Object.entries(sectionBlocks))if(!section(k))$(selector).hidden=true;
  // Los títulos iniciales del catálogo no reemplazan la redacción aprobada.
  // Si GEPPI modifica un título, el portal sí utiliza el nuevo valor.
  const originals={principal:'Noticia principal',destacadas:'Destacadas',recientes:'Noticias recientes',mas_leidas:'Más leídas',carrusel_categorias:'Categorías',ultima_hora:'Última hora'};
  const headings={principal:'.titulo-bloque span',destacadas:'.seccion-destacadas h2',recientes:'.seccion-recientes h2',mas_leidas:'.seccion-mas-leidas h2',carrusel_categorias:'.seccion-categorias h2'};
  for(const [code,selector] of Object.entries(headings)){const title=section(code)?.titulo;if(title&&title!==originals[code])set(document,selector,title);}
  if(section('ultima_hora')?.titulo&&section('ultima_hora').titulo!==originals.ultima_hora)label($('.etiqueta-ultima-hora'),upper(section('ultima_hora').titulo));
  // Conservamos la ubicación original del carrusel aunque su orden semilla
  // sea anterior. Si el gestor cambia el orden, se reordenan los bloques.
  const baseOrder={ultima_hora:1,principal:2,destacadas:3,recientes:4,carrusel_categorias:5,geografia_pisco:6,geografia_ica:7,geografia_peru:8,mas_leidas:9,subcategorias:10};
  if(sections.some(s=>baseOrder[s.codigo]!=null&&Number(s.orden)!==baseOrder[s.codigo])){
    const column=$('.contenido-editorial'), ad=$('.publicidad-adicional');
    const items=Object.entries(sectionBlocks).filter(([c])=>c!=='ultima_hora').map(([c,sel])=>({el:$(sel),order:section(c)?.orden??1000}));
    const geo=sections.filter(s=>s.codigo.startsWith('geografia_'));
    items.push({el:$('.seccion-geografica'),order:geo.length?Math.min(...geo.map(s=>s.orden)):1000});
    for(const item of items.sort((a,b)=>a.order-b.order))column.append(item.el);
    if(ad)$('.seccion-mas-leidas').after(ad);
  }
  await Promise.all([
    ...[['principal','principal'],['destacadas','destacada'],['recientes','reciente'],['mas_leidas','leida']].map(([code,type])=>safely(slot(code),async()=>{
      if(!section(code))return;
      const rows=await sectionNews(code);
      render(slot(code),code==='principal'?rows.slice(0,1):rows,type,code==='mas_leidas'?'Todavía no hay lecturas registradas.':undefined);
    })),
    safely($('.franja-ultima-hora'),async()=>{
      if(!section('ultima_hora'))return;
      const rows=await sectionNews('ultima_hora');
      const a=$('.texto-ultima-hora'), indicator=$('.indicador-ultima-hora');
      if(!rows.length){a.textContent='Sin alertas de última hora.';a.removeAttribute('href');indicator.hidden=true;return;}
      let i=0;const show=()=>{a.textContent=rows[i].titulo;a.href=articleURL(rows[i].slug);};
      show();if(rows.length>1)setInterval(()=>{if(document.hidden||a.matches(':focus,:hover'))return;i=(i+1)%rows.length;show();},8000);
    }),
    safely(slot('geografia'),async()=>{
      const enabled=originalGeo.filter(s=>section('geografia_'+s)&&bySlug(locs,s)).sort((a,b)=>section('geografia_'+a).orden-section('geografia_'+b).orden);
      if(!enabled.length){$('.seccion-geografica').hidden=true;return;}
      slot('geografia').replaceChildren(...enabled.map(s=>{
        const l=bySlug(locs,s), e=template('geo');e.href=localityURL(s);
        photo($('img',e),'img/geografia/'+s+'.jpg','Paisaje de '+l.nombre);
        set(e,'.capa-geografica > span:first-child',upper(l.tipo));set(e,'h3',upper(l.nombre));
        set(e,'p',s==='pisco'?'Noticias de nuestra tierra':s==='ica'?'Información regional':'Actualidad nacional');return e;
      }));
    }),
    safely(slot('carrusel_categorias'),async()=>{
      const s=section('carrusel_categorias');if(!s)return;
      const rows=cats.slice(0,limit(s,8));if(!rows.length){status(slot('carrusel_categorias'),'No hay categorías activas.');return;}
      slot('carrusel_categorias').replaceChildren(...rows.map(c=>{const e=template('categoria');e.href=categoryURL(c.slug);photo($('img',e),categoryPicture(c),c.nombre);set(e,'span',upper(c.nombre));return e;}));
    }),
    safely(slot('subcategorias'),async()=>{
      const s=section('subcategorias');if(!s)return; let remaining=limit(s,24);
      const rows=await Promise.all(cats.map(c=>news({categoria_id:equal(c.id),limit:3})));
      const blocks=[];for(let i=0;i<cats.length;i++){
        if(remaining<=0)break;const c=cats[i],e=template('bloque');set(e,'h2',upper(c.nombre));$('.subcategoria-encabezado a',e).href=categoryURL(c.slug);
        const list=rows[i].slice(0,remaining);render($('.subcategoria-grid',e),list,'mini');remaining-=list.length;blocks.push(e);
      }
      if(blocks.length)slot('subcategorias').replaceChildren(...blocks);else status(slot('subcategorias'),'No hay categorías activas.');
    })
  ]);
}
async function listing(){
  const isCat=page==='categoria', row=bySlug(isCat?cats:locs,slug), root=slot('lista');
  if(!row){status(root,'Esta sección no está disponible.');if(!isCat){$('.noticia-destacada-geografica').hidden=true;$('.banner-geografico').hidden=true;}if(isCat)set(document,'.categoria-titulo','SECCIÓN NO DISPONIBLE');return;}
  if(isCat){set(document,'.categoria-titulo',upper(row.nombre));if(row.descripcion)set(document,'.categoria-descripcion',row.descripcion);}
  else{
    set(document,'.encabezado-geografico h2','Noticias de '+row.nombre);set(document,'.noticias-recientes-geograficas h2','Últimas noticias de '+row.nombre);
    if(!originalGeo.includes(slug))$('.banner-geografico').hidden=true;
    if(!originalGeo.includes(slug))set(document,'.encabezado-geografico p','Información y actualidad de '+row.nombre+'.');
  }
  document.title=(isCat?row.nombre:'Noticias de '+row.nombre)+' | Punto Pisco';
  const filter=isCat?{categoria_id:equal(row.id)}:{localidad_id:ids(descendants(row.id))};
  let primary=null;
  if(!isCat){const code='geografia_'+slug;[sections,selection]=await Promise.all([api('secciones_portada',{select:'id,codigo,titulo,tipo,filtro,limite,activa',activa:'eq.true'}),api('elementos_portada',{select:'id,seccion_id,noticia_id,posicion,activo_desde,activo_hasta',limit:1000})]);
    const s=section(code);
    let candidates=s?await sectionNews(code,filter,5):await news({...filter,limit:1});
    candidates=candidates.filter(n=>descendants(row.id).includes(String(n.localidad_id)));
    primary=candidates[0]||null;
    if(primary)render(slot('geoPrincipal'),[primary],'geoPrincipal');else status(slot('geoPrincipal'),'Todavía no hay noticias de esta localidad.');
  }
  const size=12;let current=0;
  const controls=make('div',null,'pp-paginacion'), prev=make('button','Anterior'), next=make('button','Siguiente'), counter=make('span');prev.type=next.type='button';controls.append(prev,counter,next);root.after(controls);controls.hidden=true;
  async function load(i){
    prev.disabled=next.disabled=true;
    await safely(root,async()=>{
      const rows=await news({...filter,...(primary?{id:'neq.'+primary.id}:{}),limit:size+1,offset:i*size});
      current=i;render(root,rows.slice(0,size),isCat?'item':'geoItem');
      prev.disabled=i===0;next.disabled=rows.length<=size;counter.textContent='Página '+(i+1);controls.hidden=i===0&&rows.length<=size;
    });
  }
  prev.onclick=()=>load(Math.max(0,current-1));next.onclick=()=>load(current+1);await load(0);
}
function createMedia(m,caption='',main=false){
  const url=mediaURL(m);if(!url)return null;
  if(m.tipo==='video'){
    const u=new URL(url),valid=['www.youtube.com','youtube.com','youtu.be','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname);
    if(valid){const id=u.hostname==='youtu.be'?u.pathname.split('/')[1]:u.searchParams.get('v')||u.pathname.split('/')[2];if(id&&/^[A-Za-z0-9_-]{11}$/.test(id)){const div=make('div',null,'video-noticia'),frame=make('iframe');frame.src='https://www.youtube-nocookie.com/embed/'+id;frame.title=caption||m.titulo||'Video de la noticia';frame.loading='lazy';frame.allowFullscreen=true;frame.referrerPolicy='strict-origin-when-cross-origin';div.append(frame);return div;}}
    const video=make('video',null,'pp-article-video');video.src=url;video.controls=true;video.preload='metadata';return video;
  }
  if(m.tipo!=='imagen')return null;
  const fig=make('figure',null,main?'imagen-principal-noticia':'imagen-adicional-noticia'),img=make('img');photo(img,url,m.texto_alternativo||caption||'Imagen de la noticia');if(!main)img.loading='lazy';
  fig.append(img);const text=[caption||m.descripcion,m.creditos].filter(Boolean).join(' · ');if(text)fig.append(make('figcaption',text));return fig;
}
async function record(id){
  try{
    if(navigator.doNotTrack==='1'||navigator.globalPrivacyControl===true)return;
    let visitor=localStorage.getItem('pp_visitante_v1');
    if(!visitor||!/^[0-9a-f-]{36}$/i.test(visitor)){visitor=crypto.randomUUID();localStorage.setItem('pp_visitante_v1',visitor);}
    await api('rpc/pp_lectura',{}, {p_noticia_id:id,p_visitante:visitor});
  }catch(e){console.warn('No se registró la lectura:',e.message);}
}
async function article(){
  const root=slot('articulo'), key=params.get('slug');
  if(!key||key.length>250){status(root,'Selecciona una noticia desde la portada.');return;}
  // quoted exact match avoids PostgREST filter operators in user-controlled URL
  const rows=await news({slug:equal(key),limit:1},true), n=rows[0];
  if(!n||n.slug!==key){status(root,'Esta noticia no está disponible o todavía no ha sido publicada.');document.title='Noticia no disponible | Punto Pisco';return;}
  const a=template('articulo'), crumbs=$('.ruta-noticia');
  const start=make('a','Inicio');start.href='index.html';const cat=make('a',n.categoria);cat.href=categoryURL(n.categoria_slug);
  const ending=make('span',n.titulo);ending.setAttribute('aria-current','page');crumbs.replaceChildren(start,make('span','/'),cat,make('span','/'),ending);
  set(a,'.noticia-categoria',upper(n.categoria));set(a,'h1',n.titulo);set(a,'.bajada-noticia',n.bajada||'');
  const info=$$('.datos-noticia span',a);label(info[0],n.autor||'Redacción Punto Pisco');
  const time=$('time',info[1]);time.dateTime=n.publicada_en;time.textContent=date(n.publicada_en);
  if(n.localidad)label(info[2],n.localidad);else info[2].hidden=true;
  const occurred=$('.fecha-acontecimiento',a);if(n.fecha_hechos){const t=$('time',occurred);t.dateTime=n.fecha_hechos;t.textContent=date(n.fecha_hechos);}else occurred.hidden=true;
  const cover=$('.imagen-principal-noticia',a);const coverMedia=createMedia({tipo:'imagen',portada_storage:n.portada_storage,portada_url:n.portada_url,texto_alternativo:n.portada_alt,descripcion:n.portada_descripcion,creditos:n.portada_creditos},'',true);
  if(coverMedia)cover.replaceWith(coverMedia);else cover.remove();
  const [relations,sources,tags]=await Promise.all([
    api('noticias_multimedia',{select:'multimedia_id,posicion,uso,pie',noticia_id:equal(n.id),order:'posicion.asc'}),
    api('noticias_fuentes',{select:'url_referencia,fuentes(nombre,sitio_web)',noticia_id:equal(n.id)}),
    api('noticias_etiquetas',{select:'etiquetas(nombre)',noticia_id:equal(n.id)})
  ]);
  const blocks=Array.isArray(n.cuerpo)?n.cuerpo:[], mids=[...new Set([...relations.map(r=>r.multimedia_id),...blocks.map(b=>b?.multimedia_id)].filter(Boolean))];
  const media=mids.length?await api('multimedia',{select:'id,tipo,ruta_storage,url_externa,titulo,descripcion,texto_alternativo,creditos',id:ids(mids),limit:Math.min(1000,mids.length)}):[];
  const used=new Set([n.imagen_portada_id]);const body=$('.cuerpo-noticia',a);
  for(const b of blocks){
    const t=typeof b==='string'?'parrafo':b?.tipo||b?.type||'parrafo',txt=typeof b==='string'?b:String(b?.texto??b?.text??b?.contenido??'');
    if(t==='imagen'||t==='video'){
      const m=media.find(x=>x.id===b.multimedia_id);const el=m&&createMedia(m,txt);if(el){body.append(el);used.add(m.id);}else if(txt)body.append(make('p',txt));
    }else if(txt)body.append(make(t==='subtitulo'?'h2':t==='cita'?'blockquote':'p',txt));
  }
  for(const r of relations){if(used.has(r.multimedia_id))continue;const m=media.find(x=>x.id===r.multimedia_id),el=m&&createMedia(m,r.pie);if(el){body.append(el);used.add(m.id);}}
  const sourceSection=$('.fuentes-noticia',a),ul=$('ul',sourceSection);
  for(const s of sources){if(!s.fuentes)continue;const li=make('li'),url=onlineURL(s.url_referencia)||onlineURL(s.fuentes.sitio_web);if(url){const link=make('a',s.fuentes.nombre);link.href=url;link.target='_blank';link.rel='noopener noreferrer';li.append(link);}else li.textContent=s.fuentes.nombre;ul.append(li);}
  sourceSection.hidden=!ul.children.length;
  const labels=tags.map(t=>t.etiquetas?.nombre).filter(Boolean);if(labels.length){const box=make('div',null,'pp-tags');box.append(...labels.map(t=>make('span',t)));body.after(box);}
  const canonical=new URL(articleURL(n.slug),location.href).href;
  $('#compartirFacebook',a).href='https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(canonical);
  $('#compartirWhatsApp',a).href='https://wa.me/?text='+encodeURIComponent(n.titulo+' '+canonical);
  document.title=(n.meta_titulo||n.titulo)+' | Punto Pisco';const desc=$('meta[name="description"]');if(desc)desc.content=n.meta_descripcion||n.bajada||n.titulo;
  root.replaceChildren(a);void record(n.id);
}
async function init(){
  try{
    const [categories,localities,config]=await Promise.all([
      api('categorias',{select:'id,nombre,slug,descripcion,imagen_url,orden',activa:'eq.true',order:'orden.asc,id.asc'}),
      api('localidades',{select:'id,nombre,slug,tipo,padre_id',activa:'eq.true',order:'id.asc'}),
      api('configuracion_portal',{select:'clave,valor',clave:'in.(nombre_sitio,descripcion_sitio,redes_sociales,logo_url,contacto_publico)'})
    ]);
    cats=categories;locs=localities;cfg=Object.fromEntries(config.map(x=>[x.clave,x.valor]));navLinks();configuration();
    await Promise.all([
      ads().catch(e=>{console.warn(e.message);for(const root of $$('[data-ad]'))if(root.dataset.ad!=='categoria_superior'){for(const x of $$('[data-pp-status]',root))x.textContent='Publicidad no disponible.';}}),
      page==='inicio'?home():page==='categoria'||page==='localidad'?listing():page==='noticia'?article():Promise.resolve()
    ]);
  }catch(e){console.warn('Punto Pisco:',e.message);for(const root of $$('[data-slot]'))status(root,'No se pudo cargar el contenido. Comprueba tu conexión.',true);for(const x of $$('[data-pp-status="publicidad"]'))x.textContent='Publicidad no disponible.';const ticker=$('.texto-ultima-hora');if(ticker)ticker.textContent='Información no disponible.';}
}
void init();
