/* ======================================================================
   GUÍA LOTO · módulo integrado (visor de máquinas, cuadro y procedimiento)
   guiaMount(root, {data, code, onSelect}) -> {select, importXlsx, busy, ready, destroy}
   ====================================================================== */
function guiaMount(root, opts) {
  opts = opts || {};
  const claude = opts.data;
  let deepDone = false, resolveReady; const readyP = new Promise(r => { resolveReady = r; });
  const L = [], on = (t, ev, fn, c) => { t.addEventListener(ev, fn, c); L.push(() => t.removeEventListener(ev, fn, c)); };
  root.innerHTML = "<div class=\"bar\"><div class=\"wrap\">\n  <div class=\"lt\"><button class=\"tbtn\" id=\"treeBtn\" type=\"button\" aria-controls=\"treePane\" aria-expanded=\"true\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 6h16M4 12h10M4 18h16\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg><span>Ocultar \u00e1rbol</span></button></div>\n  <div class=\"st\" id=\"status\">Cargando el \u00e1rbol de m\u00e1quinas\u2026</div>\n</div></div>\n\n<div class=\"wrap grid\" id=\"grid\">\n  <aside class=\"card tree\" id=\"treePane\" aria-label=\"\u00c1rbol de m\u00e1quinas\">\n    <div class=\"tree-h\">\n      <label class=\"search\" for=\"q\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"10.5\" cy=\"10.5\" r=\"6.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"/><path d=\"M15.5 15.5 21 21\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg><input id=\"q\" placeholder=\"Buscar: S3212, tricotadora\u2026\" autocomplete=\"off\"></label>\n      <div class=\"row2\" id=\"treeTools\"></div>\n      <div id=\"importBox\"></div>\n    </div>\n    <div class=\"tree-body\" id=\"tree\"><div class=\"skel\">Cargando\u2026</div></div>\n  </aside>\n  <section class=\"center\">\n    <div class=\"card\" id=\"main\"><div class=\"empty\"><h3>Elige una m\u00e1quina en el \u00e1rbol</h3><p>Ver\u00e1s su cuadro, sus motores y c\u00f3mo consignar cada uno.</p></div></div>\n  </section>\n  <aside class=\"card right\" id=\"side\" aria-live=\"polite\">\n    <span class=\"kind\">CONSIGNACI\u00d3N</span>\n    <h3>Sin m\u00e1quina seleccionada</h3>\n    <p class=\"pend\" style=\"margin:0\">Elige una m\u00e1quina del \u00e1rbol para ver su procedimiento.</p>\n  </aside>\n</div>\n<div class=\"toast\" id=\"toast\" role=\"status\"></div>\n<input type=\"file\" id=\"xls\" accept=\".xlsx,.xls\" hidden>\n<input type=\"file\" id=\"vimg\" accept=\"image/png,image/jpeg,image/webp\" hidden>\n<input type=\"file\" id=\"slotimg\" accept=\"image/png,image/jpeg,image/webp\" hidden>\n<input type=\"file\" id=\"lotoxls\" accept=\".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\" hidden>\n\n";
const $=s=>root.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=Number(v);return isFinite(n)?n:0;};
const col=v=>/^#[0-9a-fA-F]{6}$/.test(String(v))?v:'#9AA4AA';
const PEND='por confirmar';
const pend=s=>esc(s).replace(PEND,`<span class="pend">${PEND}</span>`);
const TIPO={planta:'Planta',zona:'Zona',grupo:'Grupo',maquina:'Máquina'};
const CHILD={planta:'zona',zona:'grupo',grupo:'maquina'};
const ETIPO={origen:'ORIGEN',cuadro:'CUADRO ELÉCTRICO',interruptor:'SECCIONADOR',fuente:'FUENTE',control:'CONTROL',servo:'SERVOACCIONAMIENTO',variador:'VARIADOR',motor:'MOTOR'};
const EAB={origen:'CG',cuadro:'CE',interruptor:'Q',fuente:'24',control:'C',servo:'U',variador:'U',motor:'M'};
const IC={
  chev:'<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  down:'<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  edit:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  up:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dn:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  move:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10l-3-3M20 17H10l3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  del:'<svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};

const S={nodes:{},kids:{},sel:null,open:new Set(['SAGUNTO']),q:'',edit:false,canEdit:false,form:null,ficha:null,fichaId:null,view:'bloques',el:null,checks:{},confirmImport:false};
let db=null, dl=null, unFicha=null;

function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2800);}
function index(){S.kids={};Object.values(S.nodes).forEach(n=>{if(n.padre&&S.nodes[n.padre])(S.kids[n.padre]||=[]).push(n.id);});Object.values(S.kids).forEach(a=>a.sort((x,y)=>num(S.nodes[x].orden)-num(S.nodes[y].orden)));}
const kidsOf=id=>S.kids[id]||[];
function path(id){const o=[];let n=S.nodes[id];const seen=new Set();while(n&&!seen.has(n.id)){seen.add(n.id);o.unshift(n);n=S.nodes[n.padre];}return o;}
function desc(id){const o=[];const st=[...kidsOf(id)];while(st.length){const k=st.pop();o.push(k);st.push(...kidsOf(k));}return o;}
const roots=()=>Object.values(S.nodes).filter(n=>!n.padre||!S.nodes[n.padre]).sort((a,b)=>num(a.orden)-num(b.orden));
const isMachine=n=>n&&(n.tipo==='maquina'||(n.tipo==='grupo'&&!kidsOf(n.id).length));
const countMachines=id=>desc(id).filter(k=>isMachine(S.nodes[k])).length;

/* ================= TREE ================= */
function matches(n){if(!S.q)return true;const q=S.q.toLowerCase();return (String(n.codigo)+' '+String(n.nombre)).toLowerCase().includes(q);}
function visible(id){const n=S.nodes[id];return matches(n)||kidsOf(id).some(visible);}
function rowHTML(n){
  const ks=kidsOf(n.id), open=S.q||S.open.has(n.id);
  const cnt=n.tipo==='planta'||n.tipo==='zona'?countMachines(n.id):ks.length;
  const ed=S.edit&&S.canEdit;
  let tools='';
  if(ed){tools='<span class="tools">'+(CHILD[n.tipo]?`<button class="ib" data-a="add" data-id="${esc(n.id)}" aria-label="Añadir dentro de ${esc(n.nombre)}" title="Añadir dentro">${IC.plus}</button>`:'')+
    `<button class="ib" data-a="ren" data-id="${esc(n.id)}" aria-label="Renombrar ${esc(n.nombre)}" title="Renombrar">${IC.edit}</button>`+
    (n.tipo!=='planta'?`<button class="ib" data-a="mov" data-id="${esc(n.id)}" aria-label="Ordenar o mover ${esc(n.nombre)}" title="Ordenar o mover">${IC.move}</button><button class="ib del" data-a="del" data-id="${esc(n.id)}" aria-label="Borrar ${esc(n.nombre)}" title="Borrar">${IC.del}</button>`:'')+'</span>';}
  let h=`<div class="row t-${esc(n.tipo)} ${S.sel===n.id?'on':''}" data-sel="${esc(n.id)}" tabindex="0" role="treeitem" aria-expanded="${ks.length?!!open:''}" aria-selected="${S.sel===n.id}">`+
    (ks.length?`<button class="chev" data-a="tog" data-id="${esc(n.id)}" aria-label="${open?'Plegar':'Desplegar'}">${open?IC.down:IC.chev}</button>`:'<span class="chev"></span>')+
    (n.tipo!=='planta'&&n.tipo!=='zona'?`<span class="code">${esc(n.codigo)}</span>`:'')+
    `<span class="nm">${esc(n.nombre)}</span>`+(n.ficha?'<span class="dot" title="Tiene ficha de consignación"></span>':'')+
    (cnt?`<span class="ct">${cnt}</span>`:'')+tools+'</div>';
  if(S.form&&S.form.id===n.id) h+=formHTML(n);
  if(ks.length&&open){const vis=ks.filter(visible);if(vis.length)h+='<div class="kids" role="group">'+vis.map(k=>rowHTML(S.nodes[k])).join('')+'</div>';}
  return h;
}
function formHTML(n){
  const f=S.form, err=f.err?`<span class="err">${esc(f.err)}</span>`:'';
  if(f.mode==='ren') return `<form class="form" data-f="ren"><b>Renombrar</b><label for="f-cod">Código<input id="f-cod" value="${esc(n.codigo)}"></label><label for="f-nom">Nombre<input id="f-nom" value="${esc(n.nombre)}"></label>${err}<div class="row2"><button class="btn primary sm" type="submit">Guardar</button><button class="btn sm" type="button" data-a="cancel">Cancelar</button></div></form>`;
  if(f.mode==='add'){const t=CHILD[n.tipo];return `<form class="form" data-f="add"><b>Añadir ${esc(TIPO[t].toLowerCase())} en ${esc(n.nombre)}</b><label for="f-cod">Código<input id="f-cod" placeholder="${t==='zona'?'L5':'S3230'}"></label><label for="f-nom">Nombre<input id="f-nom" placeholder="${t==='zona'?'Línea 5':'Nombre de la máquina'}"></label>${err}<div class="row2"><button class="btn primary sm" type="submit">Añadir</button><button class="btn sm" type="button" data-a="cancel">Cancelar</button></div></form>`;}
  if(f.mode==='mov'){const pt=Object.keys(CHILD).find(k=>CHILD[k]===n.tipo);const ban=new Set([n.id,...desc(n.id)]);
    const opts=Object.values(S.nodes).filter(x=>x.tipo===pt&&!ban.has(x.id)).sort((a,b)=>num(a.orden)-num(b.orden)).map(x=>`<option value="${esc(x.id)}" ${x.id===n.padre?'selected':''}>${esc((x.tipo==='grupo'?x.codigo+' · ':'')+x.nombre)}</option>`).join('');
    return `<form class="form" data-f="mov"><b>Ordenar o mover ${esc(n.nombre)}</b><div class="row2"><button class="btn sm" type="button" data-a="up" data-id="${esc(n.id)}">${IC.up} Subir</button><button class="btn sm" type="button" data-a="dn" data-id="${esc(n.id)}">${IC.dn} Bajar</button></div><label for="f-dest">O llevarlo dentro de<select id="f-dest">${opts}</select></label>${err}<div class="row2"><button class="btn primary sm" type="submit">Mover</button><button class="btn sm" type="button" data-a="cancel">Cancelar</button></div></form>`;}
  if(f.mode==='del'){const d=desc(n.id).length;const fi=[n.id,...desc(n.id)].filter(k=>S.nodes[k].ficha).length;
    return `<form class="form" data-f="del"><b>¿Borrar ${esc(n.nombre)}?</b><span style="font-size:12.5px">${d?`También se borrarán los ${d} elementos que tiene dentro.`:'No tiene nada dentro.'}${fi?` Hay ${fi} ficha(s) de consignación que dejarán de verse.`:''}</span>${err}<div class="row2"><button class="btn danger sm" type="submit">Sí, borrar</button><button class="btn sm" type="button" data-a="cancel">Cancelar</button></div></form>`;}
  return '';
}
function renderTree(){
  if(!$('#tree'))return;
  const rs=roots().filter(n=>visible(n.id));
  $('#tree').classList.toggle('editing',S.edit&&S.canEdit);$('#tree').innerHTML=rs.length?'<div role="tree">'+rs.map(rowHTML).join('')+'</div>':`<div class="skel">${S.q?'Ninguna máquina coincide con la búsqueda.':'El árbol está vacío.'}</div>`;
  const f=$('#tree form'); if(f){const i=f.querySelector('input,select');if(i&&!renderTree.keep)i.focus();}
  renderTree.keep=false;
  renderTreeTools();
}
function renderTreeTools(){
  let h='';
  if(S.canEdit) h+=`<button class="sw" type="button" id="editSw" aria-pressed="${S.edit}"><i></i>Editar árbol</button>`;
  if(S.edit&&S.canEdit) h+=`<button class="btn sm" type="button" data-a="imp">Importar Excel</button>`;
  h+=`<button class="btn sm" type="button" data-a="exp">Exportar Excel</button>`;
  $('#treeTools').innerHTML=h;
  $('#importBox').innerHTML=S.confirmImport?`<div class="form" style="margin:0"><b>¿Sustituir el árbol por el del Excel?</b><span style="font-size:12.5px">${S.confirmImport.n} elementos leídos. Las fichas de consignación se conservan en las máquinas que mantengan su código.</span><div class="row2"><button class="btn danger sm" type="button" data-a="impok">Sustituir árbol</button><button class="btn sm" type="button" data-a="impno">Cancelar</button></div></div>`:'';
}
$('#q').addEventListener('input',e=>{S.q=e.target.value.trim();renderTree();});
on(document,'click',e=>{
  const t=e.target.closest('[data-a],[data-sel],#editSw'); if(!t) return;
  if(t.id==='editSw'){S.edit=!S.edit;S.form=null;renderTree();toast(S.edit?'Modo edición: usa los botones de cada fila':'Modo edición desactivado');return;}
  const a=t.dataset.a, id=t.dataset.id;
  if(a){e.stopPropagation();
    if(a==='tog'){S.open.has(id)?S.open.delete(id):S.open.add(id);renderTree();return;}
    if(a==='cancel'){S.form=null;renderTree();return;}
    if(['add','ren','mov','del'].includes(a)){S.form={mode:a,id};if(a==='add')S.open.add(id);renderTree();return;}
    if(a==='up'||a==='dn'){reorder(id,a==='up'?-1:1);return;}
    if(a==='imp'){$('#xls').click();return;}
    if(a==='impok'){doImport();return;}
    if(a==='impno'){S.confirmImport=false;renderTreeTools();return;}
    if(a==='exp'){doExport();return;}
    if(a==='view'){S.view=t.dataset.v;renderMain();renderSide();return;}
    if(a==='open'){selectNode(id);return;}
    if(a==='el'){S.el=t.dataset.el;S.pt=null;S.cap=null;renderMain();renderSide();return;}
    if(a==='rst'){S.checks[S.fichaId]={};renderMain();renderSide();return;}
    return;
  }
  if(t.dataset.sel&&!e.target.closest('.tools')) selectNode(t.dataset.sel);
});
on(document,'keydown',e=>{const r=e.target.closest&&e.target.closest('.row[data-sel]');if(!r||e.target!==r)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();selectNode(r.dataset.sel);}
  if(e.key==='ArrowRight'){S.open.add(r.dataset.sel);renderTree();}
  if(e.key==='ArrowLeft'){S.open.delete(r.dataset.sel);renderTree();}});
on(document,'submit',async e=>{const f=e.target.closest('form[data-f]');if(!f)return;e.preventDefault();
  const n=S.nodes[S.form.id];const m=f.dataset.f;
  try{
    if(m==='ren'){const c=$('#f-cod').value.trim(),nm=$('#f-nom').value.trim();if(!nm)return formErr('Escribe un nombre.');
      const old={codigo:n.codigo,nombre:n.nombre};await db.doc('nodos/'+n.id).update({codigo:c||n.codigo,nombre:nm});toast('Guardado');
      if(opts.onTree)try{await opts.onTree('ren',{id:n.id,tipo:n.tipo,codigo:c||n.codigo,nombre:nm,old},{...S.nodes});}catch(x){}}
    if(m==='add'){const c=$('#f-cod').value.trim(),nm=$('#f-nom').value.trim();if(!c||!nm)return formErr('Escribe el código y el nombre.');
      const t=CHILD[n.tipo];let id=(t==='zona'?'Z-':'')+c.replace(/[^A-Za-z0-9_\-.]/g,'-');if(!id||id==='.'||id==='..')id='N';let b=id,i=2;while(S.nodes[id]){id=b+'-'+i;i++;}
      const sib=kidsOf(n.id);const ord=sib.length?Math.max(...sib.map(k=>num(S.nodes[k].orden)))+1:num(n.orden)+0.5;
      await db.doc('nodos/'+id).set({codigo:c,nombre:nm,tipo:t,padre:n.id,orden:ord});S.open.add(n.id);toast(TIPO[t]+' añadida');
      if(opts.onTree)try{await opts.onTree('add',{id,tipo:t,codigo:c,nombre:nm,padre:n.id},{...S.nodes,[id]:{codigo:c,nombre:nm,tipo:t,padre:n.id}});}catch(x){}}
    if(m==='mov'){const d=$('#f-dest').value;if(!d)return formErr('Elige dónde moverlo.');const sib=kidsOf(d);const ord=sib.length?Math.max(...sib.map(k=>num(S.nodes[k].orden)))+1:0;
      await db.doc('nodos/'+n.id).update({padre:d,orden:ord});S.open.add(d);toast('Movido a '+S.nodes[d].nombre);
      if(opts.onTree)try{await opts.onTree('mov',{id:n.id,tipo:n.tipo},{...S.nodes,[n.id]:{...S.nodes[n.id],padre:d}});}catch(x){}}
    if(m==='del'){const all=[...desc(n.id),n.id];const snap=all.map(k=>({id:k,...S.nodes[k]}));for(const k of all) await db.doc('nodos/'+k).delete();
      if(opts.onTree)try{await opts.onTree('del',{list:snap},{...S.nodes});}catch(x){}if(all.includes(S.sel)){S.sel=null;renderMain();renderSide();}toast('Borrado');}
    S.form=null;renderTree();
  }catch(err){formErr(err&&err.code==='invalid_argument'?'No tienes permiso para editar el árbol.':'No se pudo guardar. Inténtalo de nuevo.');}
});
function formErr(m){S.form.err=m;renderTree.keep=true;renderTree();}
async function reorder(id,dir){const n=S.nodes[id];const sib=kidsOf(n.padre);const i=sib.indexOf(id),j=i+dir;if(j<0||j>=sib.length)return;
  const o=S.nodes[sib[j]];try{const a=num(n.orden),b=num(o.orden);await db.doc('nodos/'+n.id).update({orden:b===a?a+dir:b});await db.doc('nodos/'+o.id).update({orden:a});renderTree.keep=true;}catch(e){toast('No se pudo mover');}}

/* ================= EXCEL ================= */
$('#xls').onchange=ev=>{const f=ev.target.files[0];ev.target.value='';if(!f)return;if(!window.XLSX){toast('No se pudo cargar el lector de Excel');return;}
  const rd=new FileReader();rd.onload=()=>{try{
    const wb=XLSX.read(rd.result,{type:'array'});const rows=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,defval:''});
    const norm=s=>String(s).trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
    const hi=rows.findIndex(r=>r.some(c=>norm(c)==='zona'));if(hi<0)throw new Error('No encuentro la columna ZONA.');
    const H=rows[hi].map(norm);const cZ=H.indexOf('zona'),cG=H.indexOf('id maquina'),cS=H.indexOf('sub. id maquina');
    const descs=H.map((h,i)=>h==='descripcion maquina'?i:-1).filter(i=>i>=0);if(cG<0||cS<0||descs.length<2)throw new Error('Faltan columnas de máquina.');
    const root=roots()[0]||{id:'SAGUNTO',codigo:'SAGUNTO',nombre:'Planta Sagunto'};
    const out=[{id:root.id,codigo:root.codigo,nombre:root.nombre,tipo:'planta',padre:null,orden:0}];const seen=new Set([root.id]);let zona=null,g=null,o=1;const zones={};
    const nid=c=>{let s=String(c).trim().replace(/[^A-Za-z0-9_\-.]/g,'-')||'N';if(s==='.'||s==='..')s='N';let b=s,i=2;while(seen.has(s)){s=b+'-'+i;i++;}seen.add(s);return s;};
    rows.slice(hi+1).forEach(r=>{const z=String(r[cZ]).trim(),gi=String(r[cG]).trim(),si=String(r[cS]).trim();
      if(z&&z!==zona){zona=z;if(!zones[z]){zones[z]=nid('Z-'+z);out.push({id:zones[z],codigo:z,nombre:(S.nodes[zones[z]]||{}).nombre||z,tipo:'zona',padre:root.id,orden:o++});}}
      if(!zona)return;
      if(gi){g=nid(gi);out.push({id:g,codigo:gi,nombre:String(r[descs[0]]).replace(/\s+/g,' ').trim(),tipo:'grupo',padre:zones[zona],orden:o++});}
      else if(si){const m=nid(si);out.push({id:m,codigo:si,nombre:String(r[descs[1]]).replace(/\s+/g,' ').trim(),tipo:'maquina',padre:g||zones[zona],orden:o++});}});
    out.forEach(n=>{if(S.nodes[n.id]&&S.nodes[n.id].ficha)n.ficha=true;});
    S.confirmImport={n:out.length,data:out};renderTreeTools();
  }catch(err){toast('No se pudo leer el Excel: '+err.message);}};rd.readAsArrayBuffer(f);};
async function doImport(){const data=S.confirmImport.data;S.confirmImport=false;renderTreeTools();toast('Importando…');
  try{const keep=new Set(data.map(n=>n.id));for(const id of Object.keys(S.nodes)) if(!keep.has(id)) await db.doc('nodos/'+id).delete();
    for(const n of data){const {id,...d}=n;await db.doc('nodos/'+id).set(d);}toast(`Árbol importado: ${data.length} elementos`);}catch(e){toast('La importación se cortó. Vuelve a intentarlo.');}}
async function doExport(){if(!window.XLSX){toast('No se pudo preparar el Excel');return;}
  const aoa=[['ZONA','Id Máquina','Descripción Máquina','Sub. Id Máquina','Descripción Máquina']];
  roots().forEach(p=>kidsOf(p.id).forEach(z=>{const Z=S.nodes[z];kidsOf(z).forEach(g=>{const G=S.nodes[g];aoa.push([Z.codigo,G.codigo,G.nombre,'','']);kidsOf(g).forEach(m=>{const M=S.nodes[m];aoa.push([Z.codigo,'','',M.codigo,M.nombre]);});});}));
  const ws=XLSX.utils.aoa_to_sheet(aoa);ws['!cols']=[{wch:12},{wch:12},{wch:40},{wch:14},{wch:50}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Árbol');
  const buf=XLSX.write(wb,{type:'array',bookType:'xlsx'});
  if(!dl){toast('Exportar no está disponible en esta vista');return;}
  try{await dl.save({filename:'Arbol_maquinas_Sagunto.xlsx',data:new Uint8Array(buf)});}catch(e){if(e&&e.code!=='declined')toast('No se pudo guardar el archivo');}}

/* ================= MACHINE ================= */
function selectNode(id){if(!S.nodes[id])return;S.sel=id;try{if(opts.onSelect)opts.onSelect(S.nodes[id].codigo,id);}catch(e){}S.el=null;S.draft=null;S.dDel=null;S.confirmApprove=false;S.pt=null;S.cap=null;S.ptEdit=false;S.vdraft=null;S.vi=0;S.vErr='';path(id).forEach(n=>S.open.add(n.id));renderTree();
  const n=S.nodes[id];
  if(unFicha){unFicha();unFicha=null;}
  S.ficha=null;S.fichaId=null;
  if(isMachine(n)&&n.ficha&&db){S.fichaId=id;unFicha=db.doc('fichas/'+id).onSnapshot(s=>{S.ficha=s.exists?s.data():null;renderMain();renderSide();},()=>{S.ficha=null;renderMain();});}
  renderMain();renderSide();
  if(innerWidth<=760) $('#main').scrollIntoView({behavior:'smooth',block:'start'});
}
const els=()=>(S.ficha&&Array.isArray(S.ficha.elementos)?S.ficha.elementos:[]);
const elById=id=>els().find(e=>e.id===id);
function eUps(id){const o=[];let e=elById(id);const seen=new Set();while(e&&e.padre&&elById(e.padre)&&!seen.has(e.id)){seen.add(e.id);o.push(e.padre);e=elById(e.padre);}return o;}
function eDowns(id){const o=[];const st=els().filter(e=>e.padre===id).map(e=>e.id);while(st.length){const k=st.pop();if(o.includes(k))continue;o.push(k);st.push(...els().filter(e=>e.padre===k).map(e=>e.id));}return o;}
function chainSets(){const s=S.el;return s?{sel:s,up:new Set(eUps(s)),down:new Set(eDowns(s))}:{sel:null,up:new Set(),down:new Set()};}
const isLocked=e=>{const st=e&&e.pasos||[];const ck=S.checks[S.fichaId]||{};const lk=e&&e.lock;if(!lk)return false;return els().some(x=>x.lock===lk&&(x.pasos||[]).length&&(x.pasos||[]).every((_,i)=>(ck[x.id]||{})[i]));};

function renderMain(){
  const m=$('#main');if(!m)return;const n=S.nodes[S.sel];
  if(!n){m.innerHTML='<div class="empty"><h3>Elige una máquina en el árbol</h3><p>Verás su cuadro, sus motores y cómo consignar cada uno.</p></div>';return;}
  const crumb=path(n.id).slice(0,-1).map(p=>`<button type="button" data-a="open" data-id="${esc(p.id)}">${esc(p.nombre)}</button>`).join(' <span aria-hidden="true">›</span> ');
  let h=`<div class="mhead"><nav class="crumb" aria-label="Ruta">${crumb}</nav><div class="mtitle">${n.tipo==='grupo'||n.tipo==='maquina'?`<span class="code">${esc(n.codigo)}</span>`:''}<h2>${esc(n.nombre)}</h2><span class="pill">${esc(TIPO[n.tipo]||'')}</span>${S.ficha?estadoPill():''}</div>`;
  if(!isMachine(n)){
    const ks=kidsOf(n.id);
    h+=`</div><div class="cards">${ks.map(k=>{const c=S.nodes[k];const cm=isMachine(c)?'':`${countMachines(k)} máquinas`;return `<button class="mc" type="button" data-a="open" data-id="${esc(k)}"><span class="code">${esc(c.tipo==='zona'?'Zona':c.codigo)}</span><b>${esc(c.nombre)}</b><span class="meta">${c.ficha?'Con ficha de consignación':cm||'Sin ficha todavía'}</span></button>`;}).join('')||'<p class="pend" style="padding:0 0 8px">No tiene nada dentro todavía.</p>'}</div>`;
    m.innerHTML=h;return;
  }
  if(n.ficha&&!S.ficha){m.innerHTML=h+'</div><div class="skel">Cargando la ficha…</div>';return;}
  if(S.draft){m.innerHTML=h+`<span class="pill warn" style="align-self:flex-start">${S.isNew?'Creando ficha':'Editando ficha'}</span></div>`+editorHTML();return;}
  if(!S.ficha){m.innerHTML=h+`${fichaActions()}${imagesHTML()}</div><div class="empty"><h3>Esta máquina aún no tiene ficha</h3><p>${S.canEdit?'Empieza subiendo los dibujos de la máquina y del cuadro en «Imágenes de la máquina». Después podrás marcar los peligros y dar de alta los pasos de consignación.':'Todavía no se ha dado de alta su cuadro ni sus pasos de consignación.'}</p></div>`;return;}
  const has3d=!!S.ficha.vista3d, hasModel=Array.isArray(S.ficha.modelo)&&S.ficha.modelo.length;
  const V=[['dibujo','Máquina',true],['cuadro','Cuadro',true],['loto','Consignación',true]];
  if(!V.find(v=>v[0]===S.view&&v[2])) S.view='dibujo';
  if(S.view!=='dibujo'&&S.ptEdit){S.ptEdit=false;S.vdraft=null;}
  h+=fichaActions();
  h+=imagesHTML();
  h+=`<div class="seg" role="group" aria-label="Vista">${V.map(([k,l,ok])=>`<button type="button" data-a="view" data-v="${k}" aria-pressed="${S.view===k}" ${ok?'':'disabled title="Esta máquina aún no tiene modelo para esta vista"'}>${l}</button>`).join('')}</div></div>`;
  let svg='';
  if(S.view==='dibujo') svg=viewDibujo();
  if(S.view==='cuadro') svg=viewCuadro();
  if(S.view==='loto') svg=viewLoto();
  if(S.view==='bloques') svg=viewBloques();
  if(S.view==='plano') svg=viewPlano();
  if(S.view==='iso') svg=viewIso();
  if(S.view==='3d') svg=`<div class="empty"><h3>Vista 3D navegable</h3><p>El modelo 3D de esta máquina se abre en su propia página, con la misma información de consignación. Gira con el ratón y pulsa un motor.</p>${/^https:\/\//.test(S.ficha.vista3d)?`<a class="btn primary" href="${esc(S.ficha.vista3d)}" target="_blank" rel="noopener">Abrir la vista 3D ↗</a>`:''}</div>`;
  h+=S.view==='3d'||S.view==='dibujo'||S.view==='cuadro'||S.view==='loto'?svg:`<div class="stage">${svg}</div><p class="hint3">Pulsa un motor o un aparato del cuadro para ver su recorrido y su consignación.</p>`;
  h+=historialHTML();
  m.innerHTML=h;fillNames();if(S.view==='loto')fitXv();
}
/* ---- Bloques ---- */
function viewBloques(){
  const E=els();const ids=new Set(E.map(e=>e.id));const kids={};E.forEach(e=>{if(e.padre&&ids.has(e.padre))(kids[e.padre]||=[]).push(e.id);});
  const rts=E.filter(e=>!e.padre||!ids.has(e.padre));const pos={};let row=0,maxD=0;
  const place=(id,d,seen)=>{if(seen.has(id))return;seen.add(id);maxD=Math.max(maxD,d);const ch=kids[id]||[];if(!ch.length){pos[id]={d,y:row++};return;}ch.forEach(c=>place(c,d+1,seen));const ys=ch.filter(c=>pos[c]).map(c=>pos[c].y);pos[id]={d,y:ys.length?(Math.min(...ys)+Math.max(...ys))/2:row++};};
  rts.forEach(r=>place(r.id,0,new Set()));
  const NW=156,NH=50,CW=180,RH=60,PX=16,PY=16;const W=PX*2+maxD*CW+NW,H=PY*2+row*RH;
  const X=d=>PX+d*CW,Y=y=>PY+y*RH;const c=chainSets();
  let s=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;min-width:${Math.min(W,600)}px" role="img" aria-label="Diagrama de bloques de la alimentación">`;
  E.forEach(e=>{const p=pos[e.id],q=pos[e.padre];if(!p||!q)return;const x1=X(q.d)+NW,y1=Y(q.y)+NH/2,x2=X(p.d),y2=Y(p.y)+NH/2,mx=x1+(x2-x1)/2;
    const on=c.sel&&((e.id===c.sel||c.up.has(e.id))&&c.up.has(e.padre)||c.down.has(e.id));
    s+=`<path d="M${x1},${y1} H${mx} V${y2} H${x2}" fill="none" stroke="${on?'#298FC2':'var(--line)'}" stroke-width="${on?4:2}" stroke-linejoin="round"/>`;});
  E.forEach(e=>{const p=pos[e.id];if(!p)return;const x=X(p.d),y=Y(p.y);const st=e.id===c.sel?'sel':c.up.has(e.id)?'up':c.down.has(e.id)?'down':(c.sel?'dim':'');
    const stroke=st==='sel'?'#298FC2':st==='up'?'#298FC2':st==='down'?'#A3D4EC':'var(--line)';const sw=st==='sel'?3:st?2:1;
    const bar={motor:'#298FC2',servo:'#01405C',variador:'#01405C',interruptor:'#01405C',cuadro:'#696158',origen:'#696158',fuente:'#696158',control:'#696158'}[e.tipo]||'#298FC2';
    const nm=String(e.nombre||e.id);const short=nm.length>21?nm.slice(0,20)+'…':nm;
    s+=`<g class="el" data-a="el" data-el="${esc(e.id)}" opacity="${st==='dim'?.4:1}" tabindex="0" role="button" aria-label="${esc(nm)}"><rect x="${x}" y="${y}" width="${NW}" height="${NH}" rx="12" fill="var(--surface)" stroke="${stroke}" stroke-width="${sw}"/><rect x="${x}" y="${y}" width="6" height="${NH}" rx="3" fill="${bar}"/><text x="${x+16}" y="${y+21}" font-family="Arial" font-size="12.5" font-weight="700" fill="var(--fg)">${esc(e.id)}${isLocked(e)?' 🔒':''}</text><text x="${x+16}" y="${y+38}" font-family="Arial" font-size="11.5" fill="var(--muted)">${esc(short)}</text></g>`;});
  return s+'</svg>';
}
/* ---- shared box styling ---- */
function boxStyle(b,c){let fill=col(b.c),op=b.op!=null?num(b.op):1,stroke='none',da='',late=false;
  if(c.sel&&b.el){if(b.el===c.sel||c.up.has(b.el)&&b.el!=='CE'){fill='#298FC2';stroke='#01405C';late=true;}else if(c.down.has(b.el)){fill='#A3D4EC';late=true;}else if(b.el!=='CE'||!c.up.has('CE')&&c.sel!=='CE')op*=.35;}
  if(c.sel==='CE'&&b.el==='CE'){stroke='#298FC2';}
  if(b.xray&&c.sel&&(b.xray===c.sel||c.up.has(b.xray)||c.down.has(b.xray))){op=.22;da='5 4';stroke='#8A7A55';}
  return {fill,op,stroke,da,late};}
function shade(hex,k){const n=parseInt(hex.slice(1),16);const f=v=>Math.max(0,Math.min(255,Math.round(k>=0?v+(255-v)*k:v*(1+k))));return '#'+[n>>16,(n>>8)&255,n&255].map(v=>f(v).toString(16).padStart(2,'0')).join('');}
function chainPair(){const c=chainSets();if(!c.sel)return null;const all=[c.sel,...c.up,...c.down];const mot=all.map(elById).find(e=>e&&e.tipo==='motor');const drv=mot&&elById(mot.padre);return mot&&drv?{m:mot.id,d:drv.id}:null;}
/* ---- Plano (alzado frontal: máquina arriba, cuadro y exterior debajo) ---- */
function viewPlano(){
  const M=(S.ficha.modelo||[]).filter(b=>!b.muro);const c=chainSets();
  const ROWS=[['maquina'],['cuadro','exterior']].map(r=>r.filter(z=>M.some(b=>b.zona===z))).filter(r=>r.length);
  const GAP=2,LBL=0.9;const zone={};let rowW=[],rowY=[],y0=0;
  ROWS.forEach((r,ri)=>{let off=0,hmax=0;r.forEach(z=>{const bs=M.filter(b=>b.zona===z);const mn=Math.min(...bs.map(b=>num(b.x))),mx=Math.max(...bs.map(b=>num(b.x)+num(b.w)));const h=Math.max(...bs.map(b=>num(b.y)+num(b.h)));zone[z]={mn,mx,off,row:ri};off+=(mx-mn)+GAP;hmax=Math.max(hmax,h);});rowW.push(off-GAP);rowY.push({top:y0,base:y0+hmax});y0+=hmax+LBL+0.5;});
  const totW=Math.max(...rowW),totH=y0;const W=900,PAD=24;const Sx=(W-2*PAD)/totW;const H=Math.round(totH*Sx+PAD*2);
  const X=(b,x)=>PAD+(x-zone[b.zona].mn+zone[b.zona].off)*Sx;const Yt=(b,y)=>PAD+(rowY[zone[b.zona].row].base-y)*Sx;
  const order=M.map((b,i)=>({b,i,st:boxStyle(b,c)})).sort((p,q)=>(p.st.late-q.st.late)||(num(p.b.z)-num(q.b.z))||p.i-q.i);
  let s=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;min-width:560px" role="img" aria-label="Plano frontal de la máquina y del cuadro">`;
  Object.entries(zone).forEach(([z,zz])=>{const x0=PAD+zz.off*Sx,x1=x0+(zz.mx-zz.mn)*Sx,by=PAD+rowY[zz.row].base*Sx;s+=`<line x1="${x0-6}" y1="${by}" x2="${x1+6}" y2="${by}" stroke="${z==='exterior'?'#9A9F99':'#3F8F5E'}" stroke-width="4" stroke-linecap="round"/><text x="${x0}" y="${by+20}" font-family="Arial" font-size="12" font-weight="700" letter-spacing=".08em" fill="var(--muted)">${{cuadro:'CUADRO · PLACA',maquina:'MÁQUINA · VISTA FRONTAL',exterior:'EXTERIOR DE LA NAVE'}[z]}</text>`;});
  order.forEach(({b,st})=>{const x=X(b,num(b.x)),w=num(b.w)*Sx,y=Yt(b,num(b.y)+num(b.h)),h=num(b.h)*Sx;const attrs=b.el?` class="el" data-a="el" data-el="${esc(b.el)}"`:'';
    if(b.forma==='bobina'){const r=Math.min(w,h)/2;s+=`<g${attrs} opacity="${st.op}"><circle cx="${x+w/2}" cy="${y+h/2}" r="${r}" fill="${st.fill}" stroke="#2B5FA8" stroke-width="3"/><circle cx="${x+w/2}" cy="${y+h/2}" r="${r*.2}" fill="#5D646B"/></g>`;return;}
    s+=`<rect${attrs} x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(2,w).toFixed(1)}" height="${Math.max(2,h).toFixed(1)}" rx="${Math.min(3,w/4).toFixed(1)}" fill="${st.fill}" fill-opacity="${st.op}" stroke="${st.stroke}" stroke-width="${st.stroke==='none'?0:1.5}" stroke-dasharray="${st.da}"/>`;});
  const cp=chainPair();
  if(cp){const db_=M.find(b=>b.el===cp.d),mb=M.find(b=>b.el===cp.m);if(db_&&mb){const ax=X(db_,num(db_.x)+num(db_.w)/2),ay=Yt(db_,num(db_.y)+num(db_.h)),bx=X(mb,num(mb.x)+num(mb.w)/2),by=Yt(mb,num(mb.y));
    const mid=zone[db_.zona].row===zone[mb.zona].row?PAD+rowY[zone[mb.zona].row].base*Sx+34:PAD+(rowY[zone[mb.zona].row].base+LBL*.75)*Sx;
    s+=`<path d="M${ax},${ay} V${mid} H${bx} V${by}" fill="none" stroke="#298FC2" stroke-width="3" stroke-dasharray="8 5" stroke-linejoin="round"/><circle cx="${bx}" cy="${by}" r="4" fill="#298FC2"/><circle cx="${ax}" cy="${ay}" r="4" fill="#298FC2"/>`;}}
  return s+'</svg>';
}
/* ---- Isométrico ---- */
function viewIso(){
  const M=S.ficha.modelo||[];const c=chainSets();const pr=(x,y,z)=>[(x-z)*.866,(x+z)*.5-y];const raw=[];
  M.forEach((b,i)=>{const x=num(b.x),y=num(b.y),z=num(b.z),w=num(b.w),h=num(b.h),d=num(b.d);const st=boxStyle(b,c);
    let dep=b.first?-1e4:(x+w/2)+(z+d/2)+y*.02;if(st.late)dep+=1e4;const base={dep,el:b.el,op:st.op,s:st.stroke,da:st.da,i};
    if(b.forma==='bobina'){const r=Math.min(w,h)/2,cx=x+w/2,cy=y+h/2,disc=(zz,rr)=>{const a=[];for(let k=0;k<20;k++){const t=k/20*Math.PI*2;a.push([cx+Math.cos(t)*rr,cy+Math.sin(t)*rr,zz]);}return a;},p=(t,zz)=>[cx+Math.cos(t)*r,cy+Math.sin(t)*r,zz];
      raw.push({...base,o:0,pts:disc(z,r),f:shade(st.fill,-.2)});raw.push({...base,o:1,pts:[p(-Math.PI/4,z),p(Math.PI*.75,z),p(Math.PI*.75,z+d),p(-Math.PI/4,z+d)],f:shade(st.fill,-.08)});raw.push({...base,o:2,pts:disc(z+d,r),f:st.fill,s:'#2B5FA8'});raw.push({...base,o:3,pts:disc(z+d+.001,r*.2),f:'#5D646B'});return;}
    raw.push({...base,o:0,pts:[[x,y+h,z],[x+w,y+h,z],[x+w,y+h,z+d],[x,y+h,z+d]],f:shade(st.fill,.22)});
    raw.push({...base,o:1,pts:[[x,y,z+d],[x+w,y,z+d],[x+w,y+h,z+d],[x,y+h,z+d]],f:shade(st.fill,-.04)});
    raw.push({...base,o:2,pts:[[x+w,y,z],[x+w,y,z+d],[x+w,y+h,z+d],[x+w,y+h,z]],f:shade(st.fill,-.28)});});
  raw.sort((a,b)=>a.dep-b.dep||a.i-b.i||a.o-b.o);
  const all=[];raw.forEach(f=>f.pts.forEach(q=>all.push(pr(...q))));if(!all.length)return '';
  const xs=all.map(a=>a[0]),ys=all.map(a=>a[1]);const mnX=Math.min(...xs),mxX=Math.max(...xs),mnY=Math.min(...ys),mxY=Math.max(...ys);
  const W=Math.max(640,Math.min(980,(mxX-mnX)*58)),Sc=(W-48)/(mxX-mnX),H=Math.round((mxY-mnY)*Sc+48);
  const to=q=>{const a=pr(...q);return [(a[0]-mnX)*Sc+24,(a[1]-mnY)*Sc+24];};const str=pts=>pts.map(q=>to(q).map(v=>v.toFixed(1)).join(',')).join(' ');
  let s=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;min-width:560px" role="img" aria-label="Vista isométrica de la instalación">`;
  const cp=chainPair();let cable='';
  if(cp){const db_=M.find(b=>b.el===cp.d),mb=M.find(b=>b.el===cp.m);if(db_&&mb){const ax=num(db_.x)+num(db_.w)/2,az=num(db_.z)+num(db_.d),bx=num(mb.x)+num(mb.w)/2,bz=num(mb.z)+num(mb.d)/2;
    cable=str([[ax,num(db_.y),az],[ax,0,az+.35],[bx,0,az+.35],[bx,0,bz],[bx,num(mb.y),bz]]);}}
  if(cable)s+=`<polyline points="${cable}" fill="none" stroke="#298FC2" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
  raw.forEach(f=>{s+=`<polygon${f.el?` class="el" data-a="el" data-el="${esc(f.el)}"`:''} points="${str(f.pts)}" fill="${f.f}" fill-opacity="${f.op}" stroke="${f.s==='none'?'var(--line)':f.s}" stroke-opacity="${f.s==='none'?.6:.9}" stroke-width="1" stroke-dasharray="${f.da}" stroke-linejoin="round"/>`;});
  if(cable)s+=`<polyline points="${cable}" fill="none" stroke="#298FC2" stroke-width="2" stroke-dasharray="6 6" stroke-opacity=".6" pointer-events="none"/>`;
  return s+'</svg>';
}

/* ================= FICHA: ESTADO, HISTORIAL Y EDITOR ================= */
const ETYPES=[['origen','Origen (cuadro general, acometida)'],['cuadro','Cuadro eléctrico'],['interruptor','Seccionador o magnetotérmico'],['fuente','Fuente de alimentación'],['control','PLC o control'],['servo','Servo'],['variador','Variador'],['motor','Motor'],['neumatica','Neumática'],['otra','Otra energía']];
EAB.neumatica='N';EAB.otra='E';ETIPO.neumatica='NEUMÁTICA';ETIPO.otra='OTRA ENERGÍA';
S.draft=null;S.dOpen=new Set();S.dErr='';S.confirmApprove=false;S.names={};
let USER=null;
const fdate=t=>{try{return new Date(t).toLocaleString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}catch(e){return '';}};
const uname=id=>`<span data-uid="${esc(id||'')}">${esc(S.names[id]||'')||'Alguien'}</span>`;
async function fillNames(){if(!USER)return;const ids=[...root.querySelectorAll('[data-uid]')].map(x=>x.dataset.uid).filter(Boolean);if(!ids.length)return;
  try{const ps=await USER.profiles([...new Set(ids)]);root.querySelectorAll('[data-uid]').forEach(x=>{const p=ps[x.dataset.uid];if(p){S.names[x.dataset.uid]=p.name;x.textContent=p.name||'Alguien';}});}catch(e){}}
const isApproved=f=>f&&f.estado==='aprobada';
function estadoPillOld(){const f=S.ficha;if(!f)return '';
  return isApproved(f)?`<span class="pill ok">Aprobada · ${uname(f.aprobadaPor)} · ${esc(fdate(f.aprobadaEn))}</span>`:'<span class="pill warn">Borrador sin aprobar</span>';}
function fichaActionsOld(){if(!S.canEdit||S.draft)return '';
  if(!S.ficha)return `<div class="row2"><button class="btn primary sm" type="button" data-a="fnew">Crear ficha</button></div>`;
  let h=`<div class="row2"><button class="btn sm" type="button" data-a="fedit">Editar ficha</button>${!isApproved(S.ficha)?`<button class="btn sm" type="button" data-a="fappr">Aprobar ficha</button>`:''}</div>`;
  if(S.confirmApprove)h+=`<div class="form" style="margin:0"><b>¿Aprobar esta ficha?</b><span style="font-size:12.5px">Confirma que has revisado la cadena de alimentación y todos los pasos de consignación. Quedará registrado con tu nombre y la fecha. Si alguien la edita después, vuelve a borrador.</span><div class="row2"><button class="btn primary sm" type="button" data-a="fapprok">Sí, aprobar</button><button class="btn sm" type="button" data-a="fapprno">Cancelar</button></div></div>`;
  return h;}
function historialHTML(){const hs=(S.ficha&&Array.isArray(S.ficha.historial)?S.ficha.historial:[]).slice(-15).reverse();if(!hs.length)return '';
  return `<details class="hist"><summary>Historial de cambios (${(S.ficha.historial||[]).length})</summary><ul>${hs.map(x=>`<li><span>${esc(fdate(x.t))}</span> · ${uname(x.u)}: ${esc(x.a)}</li>`).join('')}</ul></details>`;}

/* ---- editor ---- */
const D=()=>S.draft.elementos;
const dDesc=id=>{const o=[];const st=D().filter(e=>e.padre===id).map(e=>e.id);while(st.length){const k=st.pop();if(o.includes(k))continue;o.push(k);st.push(...D().filter(e=>e.padre===k).map(e=>e.id));}return o;};
function startEdit(isNew){const n=S.nodes[S.sel];
  S.draft=isNew?{maquina:n.id,titulo:n.nombre,estado:'borrador',elementos:[{id:'CGBT',tipo:'origen',nombre:'Cuadro general BT',corte:'Salida por confirmar'},{id:'CE',tipo:'cuadro',nombre:'Cuadro de la máquina',padre:'CGBT',corte:'Seccionador general',lock:'CE',pasos:[]}],modelo:[],historial:[]}:JSON.parse(JSON.stringify(S.ficha));
  if(!Array.isArray(S.draft.elementos))S.draft.elementos=[];S.draft.elementos.forEach(e=>{if(!Array.isArray(e.pasos))e.pasos=[];});
  S._orig=isNew?null:JSON.stringify(S.ficha.elementos||[]);S.dOpen=new Set();S.dErr='';S.isNew=!!isNew;renderMain();renderSide();}
function opt(v,l,cur){return `<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(l)}</option>`;}
function editorHTML(){
  const E=D();
  const body=E.map((e,i)=>{const ban=new Set([e.id,...dDesc(e.id)]);
    const padres=opt('','— Ninguno (es el origen) —',e.padre||'')+E.filter(x=>!ban.has(x.id)).map(x=>opt(x.id,x.id+' · '+x.nombre,e.padre)).join('');
    const locks=opt('','— Sin candado propio —',e.lock||'')+E.filter(x=>['interruptor','cuadro','origen','neumatica','otra'].includes(x.tipo)).map(x=>opt(x.id,x.id+' · '+x.nombre,e.lock)).join('');
    const ps=e.pasos.map((p,j)=>`<div class="pstep"><span class="n">PASO ${j+1}</span><textarea data-i="${i}" data-p="${j}" data-pk="0" rows="2" aria-label="Acción del paso ${j+1}" placeholder="Qué hay que hacer">${esc(p[0])}</textarea>
      <div class="pgrid"><input data-i="${i}" data-p="${j}" data-pk="1" value="${esc(p[1])}" placeholder="Dónde (punto de corte)" aria-label="Dónde"><input data-i="${i}" data-p="${j}" data-pk="2" value="${esc(p[2])}" placeholder="Dispositivo (candado, guantes…)" aria-label="Dispositivo"><input data-i="${i}" data-p="${j}" data-pk="3" value="${esc(p[3])}" placeholder="Cómo se comprueba" aria-label="Comprobación"></div>
      <div class="row2"><button class="btn sm" type="button" data-a="pup" data-i="${i}" data-p="${j}" aria-label="Subir paso ${j+1}">${IC.up}</button><button class="btn sm" type="button" data-a="pdn" data-i="${i}" data-p="${j}" aria-label="Bajar paso ${j+1}">${IC.dn}</button><button class="btn sm" type="button" data-a="pdel" data-i="${i}" data-p="${j}">Quitar paso</button></div></div>`).join('');
    return `<details class="ed" data-i="${i}" ${S.dOpen.has(i)?'open':''}><summary><span class="b">${esc(EAB[e.tipo]||'·')}</span><b>${esc(e.id||'(sin código)')}</b><span class="sn">${esc(e.nombre)}</span><span class="ct">${e.padre?'← '+esc(e.padre):'origen'}${e.pasos.length?' · '+e.pasos.length+' pasos':''}</span></summary>
      <div class="edgrid">
        <label>Código<input data-i="${i}" data-k="id" value="${esc(e.id)}" placeholder="U4, Q2, M-01"></label>
        <label>Tipo<select data-i="${i}" data-k="tipo">${ETYPES.map(([v,l])=>opt(v,l,e.tipo)).join('')}</select></label>
        <label class="w2">Nombre<input data-i="${i}" data-k="nombre" value="${esc(e.nombre)}" placeholder="Motor de la cinta de salida"></label>
        <label>Se alimenta desde<select data-i="${i}" data-k="padre">${padres}</select></label>
        <label>Candado en<select data-i="${i}" data-k="lock">${locks}</select></label>
        <label>Punto de corte<input data-i="${i}" data-k="corte" value="${esc(e.corte)}" placeholder="Cuadro · Q2 (16 A)"></label>
        <label>Ubicación<input data-i="${i}" data-k="ubic" value="${esc(e.ubic)}" placeholder="Bajo la máquina, lado operario"></label>
        <label>Tipo o potencia<input data-i="${i}" data-k="potencia" value="${esc(e.potencia)}" placeholder="Servomotor 1,5 kW"></label>
        <label class="w2">Energía residual<input data-i="${i}" data-k="residual" value="${esc(e.residual)}" placeholder="Condensadores, inercia, presión, calor…"></label>
        <label class="w2">Nota<input data-i="${i}" data-k="nota" value="${esc(e.nota)}"></label>
      </div>
      <div class="pbox"><span class="kind">PASOS DE CONSIGNACIÓN</span>${ps||'<p class="pend" style="margin:0">Sin pasos todavía.</p>'}
        <div class="row2"><button class="btn sm" type="button" data-a="padd" data-i="${i}">Añadir paso</button>${!e.pasos.length?`<button class="btn sm" type="button" data-a="ptpl" data-i="${i}">Rellenar pasos tipo</button>`:''}</div></div>
      ${S.dDel===i?`<div class="form" style="margin:8px 0 0"><b>¿Quitar ${esc(e.id)}?</b><span style="font-size:12.5px">${E.some(x=>x.padre===e.id)?`Lo que cuelga de él pasará a colgar de ${esc(e.padre||'nada')}.`:'No tiene nada colgando.'}</span><div class="row2"><button class="btn danger sm" type="button" data-a="fdelok" data-i="${i}">Sí, quitar</button><button class="btn sm" type="button" data-a="fdelno">Cancelar</button></div></div>`:`<div class="row2" style="margin-top:8px"><button class="btn sm" type="button" data-a="fdel" data-i="${i}">Quitar este aparato</button></div>`}
    </details>`;}).join('');
  return `<div class="edwrap"><div class="note">Estás editando la ficha. Los cambios no se ven hasta que pulsas Guardar, y al guardar la ficha vuelve a borrador hasta que un administrador la apruebe.</div>${body}
    <div class="row2"><button class="btn sm" type="button" data-a="fadd">Añadir aparato o motor</button></div>
    ${S.dErr?`<p class="err">${esc(S.dErr)}</p>`:''}
    <div class="row2 sticky"><button class="btn primary" type="button" data-a="fsave">Guardar cambios</button><button class="btn" type="button" data-a="fcancel">Descartar</button></div></div>`;
}
function tplSteps(e){const ups=[];let p=D().find(x=>x.id===e.padre);const seen=new Set();while(p&&!seen.has(p.id)){seen.add(p.id);ups.push(p);p=D().find(x=>x.id===p.padre);}
  const lk=D().find(x=>x.id===e.lock)||ups.find(x=>x.tipo==='interruptor')||ups.find(x=>x.tipo==='cuadro');const drv=[e,...ups].find(x=>x.tipo==='variador'||x.tipo==='servo');
  const st=[['Avisar al jefe de turno y parar la máquina desde el pupitre.','Pupitre','—','Máquina parada']];
  if(lk)st.push([`Abrir ${lk.id} y colocar candado y etiqueta.`,lk.corte||lk.nombre,'Candado personal + etiqueta','Maneta en 0']);
  if(drv)st.push([`Esperar a la descarga de ${drv.id} (tiempo indicado en su etiqueta).`,drv.nombre,'—','Display apagado']);
  if(e.residual)st.push([`Eliminar la energía residual: ${e.residual}.`,e.ubic||'','—','']);
  if(e.tipo==='motor')st.push([`Comprobar ausencia de tensión en bornes de ${e.id}.`,'Caja de bornes','Comprobador bipolar','0 V entre fases y a tierra'],['Prueba de arranque desde el pupitre en modo manual.','Pupitre','—','No arranca']);
  else st.push(['Comprobar ausencia de tensión aguas abajo.','Bornes de salida','Comprobador bipolar','0 V']);
  return st;}
on(document,'toggle',ev=>{const d=ev.target;if(d.classList&&d.classList.contains('ed')){const i=+d.dataset.i;d.open?S.dOpen.add(i):S.dOpen.delete(i);}},true);
on(document,'input',ev=>{const t=ev.target;if(!S.draft||!t.closest||!t.closest('#main'))return;const i=t.dataset.i;if(i==null)return;const e=D()[+i];if(!e)return;
  if(t.dataset.pk!=null){e.pasos[+t.dataset.p][+t.dataset.pk]=t.value;return;}
  const k=t.dataset.k;if(!k||k==='id')return;e[k]=t.value||undefined;if(k==='nombre'){const s=t.closest('details').querySelector('.sn');if(s)s.textContent=t.value;}});
on(document,'change',ev=>{const t=ev.target;if(!S.draft||!t.closest||!t.closest('#main'))return;const i=t.dataset.i;if(i==null||t.dataset.k==null)return;const e=D()[+i];
  if(t.dataset.k==='id'){const nv=t.value.trim(),ov=e.id;if(nv===ov)return;if(!nv){S.dErr='El código no puede quedar vacío.';t.value=ov;renderMain();return;}if(D().some(x=>x!==e&&x.id===nv)){S.dErr=`Ya hay un aparato con el código ${nv}.`;t.value=ov;renderMain();return;}
    e.id=nv;D().forEach(x=>{if(x.padre===ov)x.padre=nv;if(x.lock===ov)x.lock=nv;});(S.draft.modelo||[]).forEach(b=>{if(b.el===ov)b.el=nv;if(b.xray===ov)b.xray=nv;});S.dErr='';renderMain();return;}
  if(['tipo','padre','lock'].includes(t.dataset.k)){e[t.dataset.k]=t.value||undefined;renderMain();}});
on(document,'click',async ev=>{const t=ev.target.closest('[data-a]');if(!t)return;const a=t.dataset.a,i=t.dataset.i!=null?+t.dataset.i:null,j=t.dataset.p!=null?+t.dataset.p:null;
  const E=S.draft&&D();
  if(a==='fedit'){startEdit(false);return;} if(a==='fnew'){startEdit(true);return;}
  if(a==='fappr'){S.confirmApprove=true;renderMain();return;} if(a==='fapprno'){S.confirmApprove=false;renderMain();return;}
  if(a==='fapprok'){S.confirmApprove=false;try{const me=USER?await USER.id():null;const now=new Date().toISOString();const hist=[...(S.ficha.historial||[]),{u:me,t:now,a:'Aprobó la ficha'}].slice(-200);
      await db.doc('fichas/'+S.fichaId).update({estado:'aprobada',aprobadaPor:me,aprobadaEn:now,provisional:false,historial:hist});toast('Ficha aprobada');}catch(e){toast('No se pudo aprobar. Comprueba que tienes permiso de edición.');}return;}
  if(!E)return;
  if(a==='fcancel'){S.draft=null;S.dDel=null;renderMain();renderSide();return;}
  if(a==='fadd'){let k=1;while(E.some(x=>x.id==='NUEVO-'+k))k++;const ce=E.find(x=>x.tipo==='cuadro');E.push({id:'NUEVO-'+k,tipo:'motor',nombre:'',padre:ce?ce.id:undefined,pasos:[]});S.dOpen.add(E.length-1);renderMain();
    const last=[...root.querySelectorAll('details.ed')].pop();if(last){last.scrollIntoView({behavior:'smooth',block:'center'});const f=last.querySelector('input');if(f)f.focus();}return;}
  if(a==='fdel'){S.dDel=i;renderMain();return;} if(a==='fdelno'){S.dDel=null;renderMain();return;}
  if(a==='fdelok'){const e=E[i];E.forEach(x=>{if(x.padre===e.id)x.padre=e.padre;if(x.lock===e.id)x.lock=undefined;});E.splice(i,1);S.dDel=null;S.dOpen=new Set();renderMain();return;}
  if(a==='padd'){E[i].pasos.push(['','','','']);S.dOpen.add(i);renderMain();return;}
  if(a==='ptpl'){E[i].pasos=tplSteps(E[i]);S.dOpen.add(i);renderMain();return;}
  if(a==='pdel'){E[i].pasos.splice(j,1);renderMain();return;}
  if(a==='pup'&&j>0){const p=E[i].pasos;[p[j-1],p[j]]=[p[j],p[j-1]];renderMain();return;}
  if(a==='pdn'){const p=E[i].pasos;if(j<p.length-1){[p[j+1],p[j]]=[p[j],p[j+1]];renderMain();}return;}
  if(a==='fsave'){await saveDraft();return;}
});
async function saveDraft(){const E=D();
  if(E.some(e=>!String(e.id||'').trim())){S.dErr='Hay un aparato sin código.';renderMain();return;}
  if(new Set(E.map(e=>e.id)).size!==E.length){S.dErr='Hay códigos repetidos.';renderMain();return;}
  if(E.some(e=>!String(e.nombre||'').trim())){S.dErr='Hay un aparato sin nombre.';renderMain();return;}
  E.forEach(e=>{e.pasos=e.pasos.filter(p=>String(p[0]||'').trim()).map(p=>[0,1,2,3].map(k=>String(p[k]||'').trim()||'—'));Object.keys(e).forEach(k=>{if(e[k]===undefined||e[k]==='')delete e[k];});if(!e.pasos.length)delete e.pasos;});
  const before=S._orig?JSON.parse(S._orig):[];const bIds=new Set(before.map(e=>e.id)),aIds=new Set(E.map(e=>e.id));
  const add=E.filter(e=>!bIds.has(e.id)).map(e=>e.id),del=before.filter(e=>!aIds.has(e.id)).map(e=>e.id),mod=E.filter(e=>bIds.has(e.id)&&JSON.stringify(e)!==JSON.stringify(before.find(b=>b.id===e.id))).map(e=>e.id);
  const parts=[];if(S.isNew)parts.push('Creó la ficha');if(add.length&&!S.isNew)parts.push('añadió '+add.join(', '));if(del.length)parts.push('quitó '+del.join(', '));if(mod.length)parts.push('cambió '+mod.join(', '));
  if(!parts.length){S.draft=null;renderMain();renderSide();toast('No había cambios');return;}
  try{const me=USER?await USER.id():null;const id=S.sel;
    const doc={...S.draft,maquina:id,estado:'borrador',provisional:false,historial:[...(S.draft.historial||[]),{u:me,t:new Date().toISOString(),a:parts.join('; ')}].slice(-200)};delete doc.aprobadaPor;delete doc.aprobadaEn;
    await db.doc('fichas/'+id).set(doc);if(!S.nodes[id].ficha)await db.doc('nodos/'+id).update({ficha:true});
    S.draft=null;S.dDel=null;if(S.isNew){S.fichaId=id;if(unFicha)unFicha();unFicha=db.doc('fichas/'+id).onSnapshot(s=>{S.ficha=s.exists?s.data():null;renderMain();renderSide();});}
    toast('Ficha guardada como borrador');renderMain();renderSide();
  }catch(e){S.dErr='No se pudo guardar. Comprueba que tienes permiso de edición y vuelve a intentarlo.';renderMain();}}

/* ================= DIBUJO CON PUNTOS DE ENERGÍA ================= */
const EN={
  electrica:{n:'Eléctrica',c:'#E0A800',ink:'#2B2100',i:'<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" fill="currentColor"/>'},
  almacenada:{n:'Eléctrica almacenada',c:'#E0A800',ink:'#2B2100',i:'<path d="M10 4v16M14 4v16M3 12h7M14 12h7" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>'},
  neumatica:{n:'Neumática',c:'#298FC2',ink:'#fff',i:'<path d="M3 8h11v8H3zM14 12h7M18 9v6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'},
  hidraulica:{n:'Hidráulica',c:'#1D8A5B',ink:'#fff',i:'<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z" fill="currentColor"/>'},
  gravedad:{n:'Gravedad',c:'#6E59B8',ink:'#fff',i:'<path d="M12 3v15M6 12l6 6 6-6M5 21h14" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'},
  mecanica:{n:'Mecánica (inercia, muelle, atrapamiento)',c:'#E07B21',ink:'#fff',i:'<circle cx="12" cy="12" r="3.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'},
  termica:{n:'Térmica',c:'#D7263D',ink:'#fff',i:'<path d="M12 2c3 4 7 6.5 7 11a7 7 0 0 1-14 0c0-3 2-5 3-7 1 2 2 3 3 3 .5-2.5.5-4.5 1-7z" fill="currentColor"/>'},
  quimica:{n:'Química',c:'#7A5C3A',ink:'#fff',i:'<path d="M9 3h6M10 3v6l-5 11h14l-5-11V3" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/>'}
};
const LOCKI='<path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linejoin="round"/>';
S.view='dibujo';S.vi=0;S.pt=null;S.ptEdit=false;S.vdraft=null;S.vErr='';S.confirmVdel=false;
let ASSETS=null,AI=null;
const okImg=u=>/^\/_blob\/[A-Za-z0-9_\-.%]+$/.test(String(u||''))||/^https:\/\//.test(String(u||''));
function vistas(){return S.vdraft||(S.ficha&&Array.isArray(S.ficha.vistas)?S.ficha.vistas:[]);}
function allPts(){return vistas().flatMap(v=>(Array.isArray(v.puntos)?v.puntos:[]).map(p=>({...p,_v:v})));}
function ptById(id){for(const v of vistas())for(const p of (v.puntos||[]))if(p.id===id)return p;return null;}
const ptLabel=p=>p?(String(p.codigo||'')+(p.nombre?' · '+p.nombre:'')):'';
function ptIcon(p){return p.tipo==='aislamiento'?LOCKI:(EN[p.energia]||EN.electrica).i;}
function nextCode(tipo,en){const pre=tipo==='aislamiento'?'AIS':({electrica:'M',almacenada:'C',neumatica:'N',hidraulica:'H',gravedad:'G',mecanica:'K',termica:'T',quimica:'Q'}[en]||'P');let n=1;const used=new Set(allPts().map(p=>p.codigo));while(used.has(pre+n))n++;return pre+n;}
function relatedPtsOld(){const sel=S.pt?ptById(S.pt):null;const R=new Set();
  if(sel){R.add(sel.id);if(sel.aisla)R.add(sel.aisla);if(sel.el)allPts().forEach(p=>{if(p.el===sel.el)R.add(p.id);});if(sel.tipo==='aislamiento')allPts().forEach(p=>{if(p.aisla===sel.id)R.add(p.id);});}
  else if(S.el){const ch=new Set([S.el,...eUps(S.el),...eDowns(S.el)]);allPts().forEach(p=>{if(p.el&&ch.has(p.el)){R.add(p.id);if(p.aisla)R.add(p.aisla);}});}
  return R;}
function viewDibujo(){
  const V=vistas();if(S.vi>=V.length)S.vi=Math.max(0,V.length-1);const v=V[S.vi];const ed=S.ptEdit;
  let h=`<div class="dibbar">`;
  if(V.length>1||ed)h+=`<div class="seg" role="group" aria-label="Vistas de la máquina">${V.map((x,i)=>`<button type="button" data-a="vsel" data-i="${i}" aria-pressed="${i===S.vi}">${esc(x.titulo||'Vista '+(i+1))}</button>`).join('')}</div>`;
  if(S.canEdit){h+=ed?`<span class="row2"><button class="btn primary sm" type="button" data-a="vsave">Guardar puntos</button><button class="btn sm" type="button" data-a="vcancel">Descartar</button>${ASSETS?`<button class="btn sm" type="button" data-a="vadd">Añadir dibujo o foto</button>`:''}</span>`:
    `<button class="btn sm" type="button" data-a="vedit">${V.length?'Editar puntos':'Añadir dibujo o foto'}</button>`;}
  if(v&&!ed&&okImg(v.img))h+=`<button class="btn sm" type="button" data-zoomstage="dib"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Ampliar</button>`;
  h+='</div>';
  if(S.vErr)h+=`<p class="err" style="margin:0 18px 10px">${esc(S.vErr)}</p>`;
  if(!v){return h+`<div class="empty"><h3>Esta máquina aún no tiene dibujo</h3><p>${S.canEdit?'Pulsa «Añadir dibujo o foto» y sube una foto frontal de la máquina o un dibujo. Después tocas encima para marcar motores, cilindros y cualquier energía peligrosa.':'Un administrador tiene que subir el dibujo o la foto de la máquina.'}</p></div>`;}
  const R=relatedPts();const sel=S.pt?ptById(S.pt):null;const any=R.size>0;
  const pts=Array.isArray(v.puntos)?v.puntos:[];
  let lines='';pts.forEach(p=>{if(!p.aisla)return;const a=pts.find(q=>q.id===p.aisla);if(!a)return;const on=R.has(p.id)&&R.has(a.id);if(!on&&!ed)return;
    lines+=`<line x1="${num(p.x)*100}" y1="${num(p.y)*100}" x2="${num(a.x)*100}" y2="${num(a.y)*100}" stroke="${on?'#01405C':'#9AA4AA'}" stroke-width="${on?.6:.3}" stroke-dasharray="1.4 1" vector-effect="non-scaling-stroke" style="stroke-width:${on?3:1.5}px"/>`;});
  h+=`<div class="dib ${ed?'editing':''}" id="dib">${okImg(v.img)?`<img src="${esc(v.img)}" alt="${esc(v.titulo||'Dibujo de la máquina')}" draggable="false">`:'<div class="empty"><p>No se puede mostrar la imagen.</p></div>'}
    <svg class="dibl" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>`;
  pts.forEach(p=>{const iso=p.tipo==='aislamiento';const en=EN[p.energia]||EN.electrica;const col=iso?'#01405C':en.c,ink=iso?'#fff':en.ink;
    const cls=['pt',iso?'iso':'',p.critico&&!iso?'crit':'',S.pt===p.id?'sel':'',any&&!R.has(p.id)?'dim':''].join(' ');
    h+=`<button type="button" class="${cls}" data-pt="${esc(p.id)}" style="left:${(num(p.x)*100).toFixed(2)}%;top:${(num(p.y)*100).toFixed(2)}%;background:${col};color:${ink};--pc:${col}" aria-label="${esc((iso?'Punto de aislamiento ':'Peligro '+en.n+' ')+ptLabel(p))}"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">${ptIcon(p)}</svg><span class="cd">${esc(p.codigo||'')}</span></button>`;});
  h+='</div>';
  const used=[...new Set(pts.filter(p=>p.tipo!=='aislamiento').map(p=>p.energia))].filter(k=>EN[k]);
  h+=`<div class="legend">${pts.some(p=>p.tipo==='aislamiento')?`<span><i class="lg iso"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">${LOCKI}</svg></i>Punto de aislamiento (candado)</span>`:''}${used.map(k=>`<span><i class="lg" style="background:${EN[k].c};color:${EN[k].ink}"><svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">${EN[k].i}</svg></i>${esc(EN[k].n)}</span>`).join('')}${pts.some(p=>p.critico)?'<span><i class="lg pulse"></i>Energía que sigue ahí después de cortar</span>':''}</div>`;
  h+=`<p class="hint3">${ed?'Toca en el dibujo para añadir un punto. Arrastra un punto para moverlo. Pulsa uno para editarlo a la derecha.':'Pulsa un punto para ver sus características y su sitio en el cuadro.'}</p>`;
  return h;
}
function pointCardHTML(p){if(!p)return '';const iso=p.tipo==='aislamiento';const en=EN[p.energia]||EN.electrica;const ais=p.aisla?ptById(p.aisla):null;const elx=p.el?elById(p.el):null;
  const deps=iso?allPts().filter(q=>q.aisla===p.id):[];
  return `<div class="ptcard" style="--pc:${iso?'#01405C':en.c}"><span class="kind">${iso?'PUNTO DE AISLAMIENTO':'PELIGRO · ENERGÍA '+esc(en.n.toUpperCase())}</span><h3>${esc(p.codigo||'')} ${esc(p.nombre||'')}</h3>
    ${p.critico&&!iso?'<div class="warn"><b>Atención:</b> esta energía no desaparece al cortar la alimentación. Hay que eliminarla a mano y comprobarlo.</div>':''}
    <dl class="facts">${!iso?`<dt>Se aísla en</dt><dd>${ais?`<button class="lnk" type="button" data-pt="${esc(ais.id)}">${esc(ptLabel(ais))}</button>`:esc(p.aislaTxt||'—')}</dd>`:''}
    ${p.disipar?`<dt>${iso?'Cómo se bloquea':'Cómo eliminarla'}</dt><dd>${esc(p.disipar)}</dd>`:''}${p.comprobar?`<dt>Cómo comprobarlo</dt><dd>${esc(p.comprobar)}</dd>`:''}
    ${elx?`<dt>En la ficha</dt><dd>${esc(elx.nombre)}</dd>`:''}</dl>
    ${deps.length?`<div><span class="kind">AL BLOQUEAR AQUÍ QUEDAN SIN ENERGÍA</span><div class="row2" style="margin-top:6px">${deps.map(q=>`<button class="btn sm" type="button" data-pt="${esc(q.id)}">${esc(ptLabel(q))}</button>`).join('')}</div></div>`:''}</div>`;}
/* --- editor de puntos --- */
function ptEditorHTML(){const p=S.pt?ptById(S.pt):null;const v=vistas()[S.vi];
  if(!p){return `<span class="kind">EDITANDO EL DIBUJO</span><h3>${v?esc(v.titulo||'Vista'):'Sin vistas'}</h3>${v?`<div class="fg2"><label for="v-tit">Nombre de esta vista<input id="v-tit" data-vk="titulo" value="${esc(v.titulo||'')}" placeholder="Vista frontal"></label></div>
    <ol class="howto"><li>Marca primero los puntos de aislamiento: seccionador, válvula de aire, válvula hidráulica.</li><li>Después cada peligro: motores, cilindros, piezas que pueden caer, zonas calientes.</li><li>En cada peligro indica dónde se aísla, cómo se elimina la energía y cómo se comprueba.</li><li>Marca como «sigue ahí después de cortar» lo que no desaparece solo: cilindros con aire atrapado, piezas en alto, calor, condensadores.</li></ol>
    ${S.confirmVdel?`<div class="form" style="margin:0"><b>¿Quitar esta vista y sus ${(v.puntos||[]).length} puntos?</b><div class="row2"><button class="btn danger sm" type="button" data-a="vdelok">Sí, quitar</button><button class="btn sm" type="button" data-a="vdelno">Cancelar</button></div></div>`:`<button class="btn sm" type="button" data-a="vdel" style="align-self:flex-start">Quitar esta vista</button>`}`:''}`;}
  const isoOpts=allPts().filter(q=>q.tipo==='aislamiento'&&q.id!==p.id);
  const o=(val,lab,cur)=>`<option value="${esc(val)}" ${val===(cur||'')?'selected':''}>${esc(lab)}</option>`;
  return `<span class="kind">EDITANDO PUNTO</span><h3>${esc(p.codigo||'Punto nuevo')}</h3><div class="fg2">
    <label for="pt-tipo">Tipo de punto<select id="pt-tipo" data-pk="tipo">${o('peligro','Peligro (energía)',p.tipo)}${o('aislamiento','Punto de aislamiento (candado)',p.tipo)}</select></label>
    ${p.tipo!=='aislamiento'?`<label for="pt-en">Energía<select id="pt-en" data-pk="energia">${Object.entries(EN).map(([k,x])=>o(k,x.n,p.energia)).join('')}</select></label>`:''}
    <label for="pt-cod">Código<input id="pt-cod" data-pk="codigo" value="${esc(p.codigo||'')}"></label>
    <label for="pt-nom">Qué es<input id="pt-nom" data-pk="nombre" value="${esc(p.nombre||'')}" placeholder="${p.tipo==='aislamiento'?'Válvula general de aire V1':'Cilindro de mordazas'}"></label>
    <label for="pt-mag">${p.tipo==='aislamiento'?'Datos (calibre, presión…)':'Magnitud (potencia, presión, peso, temperatura…)'}<input id="pt-mag" data-pk="magnitud" value="${esc(p.magnitud||'')}" placeholder="${p.tipo==='aislamiento'?'Seccionador 63 A · 400 V':(MAG[p.energia]||'')}"></label>
    ${p.tipo!=='aislamiento'?`<label for="pt-ais">Se aísla en<select id="pt-ais" data-pk="aisla">${o('','— Elige el punto de aislamiento —',p.aisla)}${isoOpts.map(q=>o(q.id,ptLabel(q),p.aisla)).join('')}</select></label>`:''}
    <label for="pt-dis">${p.tipo==='aislamiento'?'Cómo se bloquea':'Cómo se elimina la energía'}<textarea id="pt-dis" data-pk="disipar" rows="2" placeholder="${p.tipo==='aislamiento'?'Girar a 0 y colocar candado y etiqueta':'Purgar el cilindro, bajar el brazo a tope, esperar enfriamiento…'}">${esc(p.disipar||'')}</textarea></label>
    <label for="pt-com">Cómo se comprueba<textarea id="pt-com" data-pk="comprobar" rows="2" placeholder="Manómetro a 0, intento de arranque, medir tensión…">${esc(p.comprobar||'')}</textarea></label>
    <label for="pt-cap">Su sitio en el cuadro<select id="pt-cap" data-pk="cap">${o('','— Sin unir —',capOf(p)||'')}${(cuadro()?cuadro().aparatos:[]).map(x=>o(x.id,x.cod+' · '+x.nombre,capOf(p)||'')).join('')}</select></label>
    ${p.tipo!=='aislamiento'?`<label class="chk2" for="pt-cr"><input id="pt-cr" type="checkbox" data-pk="critico" ${p.critico?'checked':''}>Sigue ahí después de cortar (énfasis especial)</label>`:''}
  </div><div class="row2"><button class="btn sm" type="button" data-a="ptdel">Borrar punto</button><button class="btn sm" type="button" data-a="ptdone">Listo</button></div>`;}
function vDraftStart(){S.vdraft=JSON.parse(JSON.stringify(Array.isArray(S.ficha.vistas)?S.ficha.vistas:[]));S.vdraft.forEach(v=>{if(!Array.isArray(v.puntos))v.puntos=[];});S.ptEdit=true;S.vErr='';S.view='dibujo';}
on(document,'input',ev=>{if(!S.ptEdit)return;const t=ev.target;const k=t.dataset.pk,vk=t.dataset.vk;
  if(vk){const v=vistas()[S.vi];if(v){v[vk]=t.value;}return;}
  if(!k)return;const p=ptById(S.pt);if(!p)return;p[k]=k==='cap'?t.value:(t.type==='checkbox'?t.checked:(t.value||undefined));
  if(['tipo','energia','critico','aisla','codigo'].includes(k)){if(k==='energia'&&/^(M|C|N|H|G|K|T|Q|P)\d+$/.test(p.codigo||''))p.codigo=nextCode(p.tipo,p.energia);if(k==='tipo'&&p.tipo==='aislamiento'){delete p.energia;delete p.critico;delete p.aisla;p.codigo=nextCode('aislamiento');}if(k==='tipo'&&p.tipo==='peligro'){p.energia=p.energia||'electrica';p.codigo=nextCode('peligro',p.energia);}
    renderMain();if(k!=='codigo')renderSide();}});
let ptDrag=null;
on(document,'pointerdown',ev=>{const b=ev.target.closest&&ev.target.closest('.pt');const dib=ev.target.closest&&ev.target.closest('#dib');if(!dib||!S.ptEdit||ev.button>0)return;
  if(b){ptDrag={id:b.dataset.pt,b,moved:false,x0:ev.clientX,y0:ev.clientY,pid:ev.pointerId};try{b.setPointerCapture(ev.pointerId);}catch(e){}ev.preventDefault();return;}
  const r=dib.getBoundingClientRect();const x=(ev.clientX-r.left)/r.width,y=(ev.clientY-r.top)/r.height;if(x<0||x>1||y<0||y>1)return;
  const v=vistas()[S.vi];if(!v)return;const p={id:'p'+Math.random().toString(36).slice(2,8),tipo:'peligro',energia:'electrica',x:+x.toFixed(4),y:+y.toFixed(4)};p.codigo=nextCode('peligro','electrica');
  const iso=allPts().find(q=>q.tipo==='aislamiento');if(iso)p.aisla=iso.id;v.puntos.push(p);S.pt=p.id;renderMain();renderSide();const f=$('#pt-nom');if(f)f.focus();});
on(document,'pointermove',ev=>{if(!ptDrag||ev.pointerId!==ptDrag.pid)return;if(!ptDrag.moved&&Math.hypot(ev.clientX-ptDrag.x0,ev.clientY-ptDrag.y0)<4)return;ptDrag.moved=true;
  const r=$('#dib').getBoundingClientRect();const p=ptById(ptDrag.id);if(!p)return;p.x=+clampN((ev.clientX-r.left)/r.width).toFixed(4);p.y=+clampN((ev.clientY-r.top)/r.height).toFixed(4);ptDrag.b.style.left=(p.x*100)+'%';ptDrag.b.style.top=(p.y*100)+'%';});
on(document,'pointerup',ev=>{if(!ptDrag||ev.pointerId!==ptDrag.pid)return;const d=ptDrag;ptDrag=null;S.pt=d.id;renderMain();renderSide();});
const clampN=v=>Math.max(0,Math.min(1,v));
on(document,'click',async ev=>{
  const pb=ev.target.closest&&ev.target.closest('[data-pt]');if(pb&&!S.ptEdit){const p=ptById(pb.dataset.pt);if(!p)return;S.pt=p.id;S.el=null;S.cap=null;S.capEdit=false;renderMain();renderSide();if(innerWidth<=1180)$('#side').scrollIntoView({behavior:'smooth',block:'start'});return;}
  const t=ev.target.closest&&ev.target.closest('[data-a]');if(!t)return;const a=t.dataset.a;
  if(a==='vsel'){S.vi=+t.dataset.i;S.pt=null;S.confirmVdel=false;renderMain();renderSide();return;}
  if(a==='vedit'){vDraftStart();S.pt=null;if(!vistas().length&&ASSETS){renderMain();renderSide();$('#vimg').click();return;}renderMain();renderSide();return;}
  if(a==='vcancel'){S.vdraft=null;S.ptEdit=false;S.pt=null;S.vErr='';renderMain();renderSide();return;}
  if(a==='vadd'){$('#vimg').click();return;}
  if(a==='ptdone'){S.pt=null;renderMain();renderSide();return;}
  if(a==='ptdel'){const v=vistas()[S.vi];if(v){v.puntos=v.puntos.filter(p=>p.id!==S.pt);vistas().forEach(w=>w.puntos.forEach(q=>{if(q.aisla===S.pt)delete q.aisla;}));}S.pt=null;renderMain();renderSide();return;}
  if(a==='vdel'){S.confirmVdel=true;renderSide();return;} if(a==='vdelno'){S.confirmVdel=false;renderSide();return;}
  if(a==='vdelok'){S.vdraft.splice(S.vi,1);S.vi=0;S.confirmVdel=false;renderMain();renderSide();return;}
  if(a==='vsave'){await saveVistas();return;}
});
$('#vimg').addEventListener('change',async ev=>{const f=ev.target.files[0];ev.target.value='';if(!f||!ASSETS)return;if(!S.vdraft)vDraftStart();
  if(f.size>20*1024*1024){S.vErr='La imagen pesa más de 20 MB. Redúcela y vuelve a intentarlo.';renderMain();return;}
  toast('Subiendo imagen…');try{const r=await ASSETS.upload(f);await saveImgCopy(f,r.id);S.vdraft.push({id:'v'+Math.random().toString(36).slice(2,7),titulo:'Vista '+(S.vdraft.length+1),img:'/_blob/'+r.id,puntos:[]});S.vi=S.vdraft.length-1;S.pt=null;S.vErr='';renderMain();renderSide();toast('Imagen añadida. Toca encima para marcar los puntos.');}
  catch(e){S.vErr=e&&e.code==='quota_exceeded'?'No queda espacio para más imágenes.':'No se pudo subir la imagen.';renderMain();}});
async function saveVistas(){const V=S.vdraft||[];const bad=V.flatMap(v=>v.puntos).find(p=>!String(p.nombre||'').trim());if(bad){S.vErr=`Al punto ${bad.codigo||''} le falta decir qué es.`;S.pt=bad.id;renderMain();renderSide();return;}
  const noIso=V.flatMap(v=>v.puntos).filter(p=>p.tipo!=='aislamiento'&&!p.aisla).length;
  try{const me=USER?await USER.id():null;const n=V.reduce((s,v)=>s+v.puntos.length,0);const hist=[...(S.ficha.historial||[]),{u:me,t:new Date().toISOString(),a:`Editó el dibujo: ${V.length} vista(s), ${n} puntos`}].slice(-200);
    await db.doc('fichas/'+S.fichaId).update({vistas:V,estado:'borrador',aprobadaPor:null,aprobadaEn:null,historial:hist});
    S.vdraft=null;S.ptEdit=false;S.pt=null;S.vErr='';toast(noIso?`Guardado. Ojo: ${noIso} peligro(s) sin punto de aislamiento.`:'Puntos guardados');renderMain();renderSide();}
  catch(e){S.vErr='No se pudo guardar. Comprueba tu permiso de edición.';renderMain();}}

/* ================= CUADRO PULSABLE (marcadores / simplificado) ================= */
const CTY={seccionador:{n:'Seccionador',c:'#E34154'},proteccion:{n:'Protecciones',c:'#F2F2EF'},maniobra:{n:'Maniobra',c:'#E8E6DF'},control:{n:'Control y seguridad',c:'#BFC5CA'},fuente:{n:'Fuente 24 V',c:'#C9D7E3'},accionamiento:{n:'Servo o variador',c:'#298FC2'},bornas:{n:'Bornas',c:'#D9B27A'}};
S.cap=null;S.cmode='marcas';
try{const m=localStorage.getItem('loto-cmode');if(m==='marcas'||m==='limpio')S.cmode=m;}catch(e){}
const cuadro=()=>S.ficha&&S.ficha.cuadro&&Array.isArray(S.ficha.cuadro.aparatos)?S.ficha.cuadro:null;
const capById=id=>{const c=cuadro();return c?c.aparatos.find(a=>a.id===id):null;};
const bx=a=>(Array.isArray(a.b)?a.b:[0,0,0,0]).map(v=>num(v));
function capRelatedOld(){const c=cuadro();const R=new Set();if(!c)return {R,cur:new Set()};const cur=new Set();
  if(S.cap){R.add(S.cap);cur.add(S.cap);}
  if(S.el){const ch=new Set([S.el,...eUps(S.el)]);c.aparatos.forEach(a=>{if(a.el&&ch.has(a.el))R.add(a.id);if(a.el===S.el)cur.add(a.id);});
    const e=elById(S.el);if(e&&e.tipo==='motor'){const d=elById(e.padre);if(d)c.aparatos.forEach(a=>{if(a.el===d.id)cur.add(a.id);});}}
  return {R,cur};}
function cPill(x,y,txt,on,cur){const w=Math.max(34,txt.length*9.2+16),h=24,x0=x-w/2;return `<rect x="${x0}" y="${y-h/2}" width="${w}" height="${h}" rx="12" fill="${cur?'#01405C':on?'#298FC2':'#FFFFFF'}" stroke="${cur||on?'#FFFFFF':'#01405C'}" stroke-width="2"/><text x="${x}" y="${y+5}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="14" fill="${cur||on?'#FFFFFF':'#01405C'}">${esc(txt)}</text>`;}
function cBig(cx,y,cod,nom,primary,vb){const t2=String(nom).length>34?String(nom).slice(0,33)+'…':String(nom);const w=Math.max(String(cod).length*13+24,t2.length*8.2+24),h=52;let x0=Math.max(vb[0]+6,Math.min(vb[0]+vb[2]-6-w,cx-w/2));
  return `<g pointer-events="none"><rect x="${x0}" y="${y-h/2}" width="${w}" height="${h}" rx="14" fill="${primary?'#01405C':'#298FC2'}" stroke="#EEB927" stroke-width="${primary?4:2}"/><text x="${x0+w/2}" y="${y-3}" text-anchor="middle" font-family="Arial" font-weight="900" font-size="20" fill="#FFFFFF">${esc(cod)}</text><text x="${x0+w/2}" y="${y+16}" text-anchor="middle" font-family="Arial" font-size="12.5" fill="#FFFFFF">${esc(t2)}</text></g>`;}
const shortCod=c=>String(c||'').length>9?String(c).split(/[ …·]/)[0]+'…':String(c||'');
function viewCuadro(){const c=cuadro();if(!c)return `<div class="empty"><h3>Esta máquina aún no tiene el cuadro abierto</h3><p>Súbelo en «Imágenes de la máquina». Después se marcarán sus aparatos.</p></div>`;
  const vb=(Array.isArray(c.vb)&&c.vb.length===4?c.vb:[0,0,num(c.w,1000),num(c.h,1000)]).map(v=>num(v));const VB=vb.join(' ');
  const {R,cur}=capRelated();const any=R.size>0;const A=c.aparatos;
  let h=`<div class="dibbar"><div class="seg" role="group" aria-label="Estilo del cuadro"><button type="button" data-a="cmode" data-m="marcas" aria-pressed="${S.cmode==='marcas'}">Marcadores</button><button type="button" data-a="cmode" data-m="limpio" aria-pressed="${S.cmode==='limpio'}">Simplificado</button></div><button class="btn sm" type="button" data-zoomstage="cuadro"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="2.2" fill="none"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Ampliar</button>${any?`<button class="btn sm" type="button" data-a="cclear">Ver todo el cuadro</button>`:''}${S.canEdit&&S.cmode==='marcas'&&okImg(c.img)?`<button class="btn sm ${S.cdraw?'primary':''}" type="button" data-a="cdraw">${S.cdraw?'✔ Terminar de marcar':'✏️ Marcar aparatos'}</button>${AI?'<button class="btn sm" type="button" data-a="cai">✨ Detectar con IA</button>':''}`:''}</div>${S.cdraw?`<p class="hint3" style="margin:6px 18px;color:#01405C"><b>${S.cdrawId?'Redibuja el recuadro de este aparato:':'Dibuja un recuadro sobre cada aparato'}</b> arrastrando con el dedo o el ratón. Después le pones el código y el nombre.</p>`:''}`;
  let s=`<svg id="cuadrosvg" viewBox="${VB}" style="display:block;width:100%;height:auto;max-height:80vh${S.cdraw?';touch-action:none':''}" role="img" aria-label="Cuadro eléctrico con sus aparatos pulsables">`;
  if(S.cmode==='marcas'){const img=okImg(c.img)?esc(c.img):'';
    s+=`<defs><filter id="cglow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs>`;
    if(img)s+=`<image href="${img}" x="0" y="0" width="${num(c.w)}" height="${num(c.h)}"/>`;
    if(any&&img){s+=`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#06202C" fill-opacity=".66" pointer-events="none"/>`;
      A.filter(a=>R.has(a.id)).forEach(a=>{const[x1,y1,x2,y2]=bx(a);const k=cur.has(a.id);s+=`<rect x="${x1-6}" y="${y1-6}" width="${x2-x1+12}" height="${y2-y1+12}" rx="10" fill="#EEB927" fill-opacity="${k?.75:.4}" filter="url(#cglow)" pointer-events="none"/><clipPath id="cc-${esc(a.id)}"><rect x="${x1}" y="${y1}" width="${x2-x1}" height="${y2-y1}" rx="6"/></clipPath><image href="${img}" x="0" y="0" width="${num(c.w)}" height="${num(c.h)}" clip-path="url(#cc-${esc(a.id)})" pointer-events="none"/>`;});}
    if(!A.length)s+=`<g pointer-events="none"><rect x="${vb[0]+vb[2]*.08}" y="${vb[1]+vb[3]*.04}" width="${vb[2]*.84}" height="${Math.max(60,vb[3]*.07)}" rx="14" fill="#01405C" fill-opacity=".88"/><text x="${vb[0]+vb[2]/2}" y="${vb[1]+vb[3]*.04+Math.max(60,vb[3]*.07)/2+6}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${Math.max(14,vb[2]*.026)}" fill="#FFFFFF">Aún no hay aparatos marcados en este cuadro</text></g>`;
    A.forEach(a=>{const[x1,y1,x2,y2]=bx(a);const on=R.has(a.id),k=cur.has(a.id);const ly=a.tipo==='accionamiento'?y1+30:(y1+y2)/2;
      let g=`<rect class="ring" x="${x1}" y="${y1}" width="${x2-x1}" height="${y2-y1}" rx="6" fill="transparent" stroke="${k?'#EEB927':on?'#4BB3E6':'transparent'}" stroke-width="${k?7:on?5:0}"/>`;
      if(k)g+=`<rect class="cpulse" x="${x1-11}" y="${y1-11}" width="${x2-x1+22}" height="${y2-y1+22}" rx="12" fill="none" stroke="#EEB927" stroke-width="4" pointer-events="none"/>`;
      if(!on)g+=cPill((x1+x2)/2,ly,shortCod(a.cod),false,false);
      s+=`<g class="cap" data-cap="${esc(a.id)}" tabindex="0" role="button" aria-label="${esc(a.cod+' '+a.nombre)}" opacity="${any&&!on?.3:1}"><title>${esc(a.cod+' · '+a.nombre)}</title>${g}</g>`;});
    A.filter(a=>R.has(a.id)).forEach(a=>{const[x1,y1,x2,y2]=bx(a);const ab=y1-38>vb[1]+30;s+=cBig((x1+x2)/2,ab?y1-38:y2+38,a.cod,a.nombre,cur.has(a.id),vb);});}
  else{s+=`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#F4F7F9"/>`;
    if(Array.isArray(c.placa)&&c.placa.length===4){const[px,py,pw,ph]=c.placa.map(v=>num(v));s+=`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="8" fill="#DCE5EA" stroke="#9AA4AA" stroke-width="2"/>`;}
    (Array.isArray(c.canaletas)?c.canaletas:[]).forEach(r=>{const[x,y,w,hh]=(Array.isArray(r)?r:[]).map(v=>num(v));s+=`<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="#B4BCC1"/>`;});
    A.forEach(a=>{const[x1,y1,x2,y2]=bx(a),w=x2-x1,hh=y2-y1;const t=CTY[a.tipo]||CTY.control;const on=R.has(a.id),k=cur.has(a.id);
      let g=`<rect x="${x1}" y="${y1}" width="${w}" height="${hh}" rx="5" fill="${t.c}" stroke="${k?'#EEB927':on?'#298FC2':'#5D646B'}" stroke-width="${k?6:on?4:1.5}"/>`;
      if(a.tipo==='accionamiento')g+=`<rect x="${x1+w*.15}" y="${y1+hh*.08}" width="${w*.7}" height="${Math.min(hh*.12,40)}" rx="3" fill="#FFFFFF"/>`;
      if(a.tipo==='seccionador'&&a.lock)g+=`<rect x="${x1+w*.2}" y="${y1+hh*.35}" width="${w*.6}" height="${w*.6}" rx="4" fill="#EEB927"/><rect x="${x1+w*.43}" y="${y1+hh*.38}" width="${w*.14}" height="${w*.5}" rx="2" fill="#B8293A"/>`;
      if(['proteccion','bornas','maniobra'].includes(a.tipo)){const n=Math.max(1,Math.floor(w/(a.tipo==='bornas'?12:18)));for(let i=1;i<n;i++)g+=`<line x1="${x1+i*w/n}" y1="${y1+3}" x2="${x1+i*w/n}" y2="${y2-3}" stroke="#9AA4AA" stroke-width="1"/>`;}
      const dark=['accionamiento','seccionador'].includes(a.tipo);const fs=w<50?11:14;const txt=w<50?String(a.cod).split(/[ …·]/)[0]:a.cod;
      g+=`<text x="${x1+w/2}" y="${a.tipo==='accionamiento'?y1+hh*.5:y1+hh/2+fs*.35}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${a.tipo==='accionamiento'?18:fs}" fill="${dark?'#FFFFFF':'#1B2226'}">${esc(txt)}</text>`;
      if(a.tipo==='accionamiento'&&a.sub)g+=`<text x="${x1+w/2}" y="${y1+hh*.5+20}" text-anchor="middle" font-family="Arial" font-size="11" fill="#FFFFFF">${esc(a.sub)}</text>`;
      if(k)g+=`<rect class="cpulse" x="${x1-9}" y="${y1-9}" width="${w+18}" height="${hh+18}" rx="10" fill="none" stroke="#EEB927" stroke-width="4" pointer-events="none"/>`;
      s+=`<g class="cap" data-cap="${esc(a.id)}" tabindex="0" role="button" aria-label="${esc(a.cod+' '+a.nombre)}" opacity="${any&&!on?.35:1}"><title>${esc(a.cod+' · '+a.nombre)}</title>${g}</g>`;});}
  if(S.cdraw&&S.cmode==='marcas')s+=`<rect class="cdraw" x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="rgba(238,185,39,.08)" stroke="#EEB927" stroke-width="${Math.max(3,vb[2]*.004)}" stroke-dasharray="14 8" style="cursor:crosshair"/>`;
  s+='</svg>';
  const mots=allPts();
  h+=`<div class="dib" id="cuadrostage" style="background:#FFFFFF">${s}</div>`;
  if(mots.length)h+=`<div class="row2" style="margin:0 18px 8px;align-items:center"><span class="kind" style="margin-right:4px">PUNTOS DE LA MÁQUINA</span>${mots.map(m=>`<button class="btn sm pchip" type="button" data-pt="${esc(m.id)}" aria-pressed="${S.pt===m.id}">${ptIco(m,12)}${esc(m.codigo||'')}</button>`).join('')}</div>`;
  h+=`<p class="hint3">Pulsa un aparato para ver qué puntos de la máquina dependen de él, o un punto de abajo para ver dónde está en el cuadro.</p>`;
  return h;}
function capCardHTML(a){if(!a)return '';const t=CTY[a.tipo]||CTY.control;return `<div class="ptcard" style="--pc:${t.c==='#F2F2EF'||t.c==='#E8E6DF'?'#9AA4AA':t.c}"><span class="kind">CUADRO · ${esc(t.n.toUpperCase())}</span><h3>${esc(a.cod)} · ${esc(a.nombre)}</h3><dl class="facts">${a.corte?`<dt>Se corta en</dt><dd>${pend(a.corte)}</dd>`:''}</dl>${a.nota?`<div class="note">${pend(a.nota)}</div>`:''}</div>`;}
on(document,'click',ev=>{const g=ev.target.closest&&ev.target.closest('[data-cap]');
  if(g){const a=capById(g.dataset.cap);if(!a)return;S.cap=S.cap===a.id?null:a.id;S.el=null;S.pt=null;S.capEdit=false;renderMain();renderSide();if(innerWidth<=1180)$('#side').scrollIntoView({behavior:'smooth',block:'start'});return;}
  const t=ev.target.closest&&ev.target.closest('[data-a]');if(!t)return;
  if(t.dataset.a==='cmode'){S.cmode=t.dataset.m;try{localStorage.setItem('loto-cmode',S.cmode);}catch(e){}renderMain();return;}
  if(t.dataset.a==='cclear'){S.cap=null;S.el=null;S.pt=null;renderMain();renderSide();return;}
  if(t.dataset.a==='cdraw'){S.cdraw=!S.cdraw;S.cdrawId=null;if(S.cdraw){S.cap=null;S.capEdit=false;}renderMain();renderSide();return;}
  if(t.dataset.a==='cai'){capDetect();return;}
  if(t.dataset.a==='capdel'){capDelete();return;}
  if(t.dataset.a==='capredraw'){S.cdraw=true;S.cdrawId=S.cap;S.capEdit=false;renderMain();renderSide();return;}});
/* --- dibujar un recuadro sobre el cuadro --- */
let CD=null;
const cpt=(svg,e)=>{const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(svg.getScreenCTM().inverse());return [q.x,q.y];};
on(document,'pointerdown',ev=>{const r=ev.target.closest&&ev.target.closest('rect.cdraw');if(!r||!S.cdraw||(ev.pointerType==='mouse'&&ev.button!==0))return;ev.preventDefault();
  const svg=r.ownerSVGElement,p0=cpt(svg,ev),box=document.createElementNS('http://www.w3.org/2000/svg','rect');box.setAttribute('fill','rgba(238,185,39,.35)');box.setAttribute('stroke','#EEB927');box.setAttribute('stroke-width','5');box.setAttribute('pointer-events','none');svg.appendChild(box);
  CD={svg,p0,box,id:ev.pointerId};try{r.setPointerCapture(ev.pointerId);}catch(e){}});
on(document,'pointermove',ev=>{if(!CD||ev.pointerId!==CD.id)return;const p=cpt(CD.svg,ev),x=Math.min(CD.p0[0],p[0]),y=Math.min(CD.p0[1],p[1]);
  CD.box.setAttribute('x',x);CD.box.setAttribute('y',y);CD.box.setAttribute('width',Math.abs(p[0]-CD.p0[0]));CD.box.setAttribute('height',Math.abs(p[1]-CD.p0[1]));});
on(document,'pointerup',ev=>{if(!CD||ev.pointerId!==CD.id)return;const c=CD;CD=null;const p=cpt(c.svg,ev);c.box.remove();
  const cu=cuadro(),W=num(cu&&cu.w,1000),H=num(cu&&cu.h,1000),cl=(v,m)=>Math.max(0,Math.min(m,Math.round(v)));
  const b=[cl(Math.min(c.p0[0],p[0]),W),cl(Math.min(c.p0[1],p[1]),H),cl(Math.max(c.p0[0],p[0]),W),cl(Math.max(c.p0[1],p[1]),H)];
  if(b[2]-b[0]<W*.012||b[3]-b[1]<H*.012){toast('Dibuja un recuadro más grande sobre el aparato.');return;}capAddBox(b);});
async function capSave(C,msg,extra){try{const me=USER?await USER.id():null;const hist=[...(S.ficha.historial||[]),{u:me,t:new Date().toISOString(),a:msg}].slice(-200);
  await db.doc('fichas/'+S.fichaId).update({cuadro:C,historial:hist,...(extra||{})});return true;}catch(e){toast('No se pudo guardar. Comprueba tu permiso de edición.');return false;}}
async function capAddBox(b){const C=JSON.parse(JSON.stringify(S.ficha.cuadro));let id=S.cdrawId;
  if(id){const a=C.aparatos.find(x=>x.id===id);if(!a)return;a.b=b;S.cdrawId=null;S.cdraw=false;if(!await capSave(C,`Redibujó el recuadro del aparato ${a.cod||''}`))return;S.cap=id;S.capEdit=false;toast('Recuadro actualizado');}
  else{id='ap'+Math.random().toString(36).slice(2,8);C.aparatos.push({id,cod:'',nombre:'',tipo:'control',b});S.cdraw=false;if(!await capSave(C,'Marcó un aparato nuevo en el cuadro'))return;S.cap=id;S.capEdit=true;S.capNew=id;S.capErr='';}
  S.el=null;S.pt=null;renderMain();renderSide();if(innerWidth<=1180)$('#side').scrollIntoView({behavior:'smooth',block:'start'});}
async function capDelete(){const a=capById(S.cap);if(!a)return;if(!confirm(`¿Eliminar el aparato ${a.cod||'sin código'} del cuadro? Los puntos unidos a él quedarán sin unir.`))return;
  const C=JSON.parse(JSON.stringify(S.ficha.cuadro));C.aparatos=C.aparatos.filter(x=>x.id!==a.id);
  const V=JSON.parse(JSON.stringify(Array.isArray(S.ficha.vistas)?S.ficha.vistas:[]));V.forEach(v=>(v.puntos||[]).forEach(p=>{if(capOf(p)===a.id)p.cap='';}));
  if(!await capSave(C,`Eliminó el aparato ${a.cod||''} del cuadro`,{vistas:V}))return;S.cap=null;S.capEdit=false;S.capNew=null;toast('Aparato eliminado');renderMain();renderSide();}
async function capDetect(){if(!AI||!AI.detect||!S.ficha||!cuadro())return;const c=S.ficha.cuadro;if(!okImg(c.img)){toast('Primero sube la foto del cuadro abierto.');return;}
  if(!confirm('La IA mirará la foto del cuadro y propondrá los aparatos. Tarda unos segundos y tiene un pequeño coste. Después tendrás que revisar y corregir. ¿Seguir?'))return;
  toast('✨ Buscando aparatos…');
  try{const by=await claude.blobBytes(c.img.split('/').pop());const r=await AI.detect(new Blob([by],{type:'image/jpeg'}));const W=num(c.w,1000),H=num(c.h,1000);
    const C=JSON.parse(JSON.stringify(c));const old=C.aparatos.map(a=>bx(a));const iou=(p,q)=>{const x=Math.max(0,Math.min(p[2],q[2])-Math.max(p[0],q[0])),y=Math.max(0,Math.min(p[3],q[3])-Math.max(p[1],q[1])),i=x*y,u=(p[2]-p[0])*(p[3]-p[1])+(q[2]-q[0])*(q[3]-q[1])-i;return u>0?i/u:0;};
    let n=0;(r.aparatos||[]).forEach((a,i)=>{const bb=Array.isArray(a.b)&&a.b.length===4?a.b.map(Number):null;if(!bb||bb.some(v=>!isFinite(v)))return;
      const b=[bb[0]/1000*W,bb[1]/1000*H,bb[2]/1000*W,bb[3]/1000*H].map(Math.round);if(b[2]-b[0]<W*.012||b[3]-b[1]<H*.012)return;if(old.some(o=>iou(o,b)>.5))return;
      C.aparatos.push({id:'ap'+Math.random().toString(36).slice(2,8),cod:String(a.cod||'').slice(0,30)||('A'+(C.aparatos.length+1)),nombre:String(a.nombre||'Aparato sin nombre').slice(0,80),tipo:CTY[a.tipo]?a.tipo:'control',b,nota:'Propuesto por la IA: revisar.'});n++;});
    if(!n){toast('La IA no ha encontrado aparatos nuevos.');return;}
    if(await capSave(C,`La IA propuso ${n} aparatos del cuadro (pendientes de revisar)`)){toast(`✨ ${n} aparatos propuestos${r.demo?' (demo)':''}. Pulsa cada uno para revisar o corregir.`);renderMain();renderSide();}}
  catch(e){alert('No se pudo detectar: '+(e&&e.message||'error'));}}
on(document,'keydown',ev=>{const g=ev.target.closest&&ev.target.closest('g.cap');if(g&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();g.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});

/* ================= IMÁGENES DE LA MÁQUINA (subida visible) ================= */
const SLOTS=[['frontal','Máquina · vista frontal',true],['trasera','Máquina · vista trasera',true],['lateral','Máquina · vista lateral',false],['cuadro-cerrado','Cuadro cerrado',true],['cuadro-abierto','Cuadro abierto',true]];
const SLOTNAME={'cuadro-abierto':'Cuadro abierto',frontal:'Vista frontal',trasera:'Vista trasera',lateral:'Vista lateral','cuadro-cerrado':'Cuadro cerrado'};
S.imgOpen=null;S.upSlot=null;S.upBusy=null;
function slotOf(v){if(v.tipo)return v.tipo;const t=String(v.titulo||'').toLowerCase();if(t.includes('tras'))return 'trasera';if(t.includes('lateral'))return 'lateral';if(t.includes('cerrado'))return 'cuadro-cerrado';if(t.includes('frontal'))return 'frontal';return null;}
function slotImg(k){if(!S.ficha)return null;if(k==='cuadro-abierto'){const c=S.ficha.cuadro;return c&&c.img?c.img:null;}const v=(Array.isArray(S.ficha.vistas)?S.ficha.vistas:[]).find(x=>slotOf(x)===k);return v&&v.img?v.img:null;}
function imagesHTMLBase(){if(!S.canEdit||S.draft||S.ptEdit)return '';
  const done=SLOTS.filter(s=>slotImg(s[0])).length,req=SLOTS.filter(s=>s[2]).length,reqDone=SLOTS.filter(s=>s[2]&&slotImg(s[0])).length;
  const open=S.imgOpen!==null?S.imgOpen:reqDone<req;
  let h=`<div class="imgs"><button class="imgs-h" type="button" data-a="imgtog" aria-expanded="${open}"><b>Imágenes y documentos</b><span class="pill ${reqDone<req?'warn':'ok'}">${done} de ${SLOTS.length}${reqDone<req?' · faltan '+(req-reqDone)+' obligatorias':''}</span><span aria-hidden="true">${open?'▴':'▾'}</span></button>`;
  if(open){h+=`<p class="hint3" style="margin:0">Sube los dibujos ya convertidos. Después podrás marcar encima los puntos de peligro y el candado.</p><ul class="slots">`+SLOTS.map(([k,l,r])=>{const img=slotImg(k);const busy=S.upBusy===k;
      return `<li><span class="st ${img?'ok':''}" aria-hidden="true">${img?'✓':''}</span>${img&&okImg(img)?`<img src="${esc(img)}" alt="">`:'<span class="ph" aria-hidden="true"></span>'}<span class="lb"><b>${esc(l)}</b><span>${img?'Subida':(r?'Pendiente':'Opcional')}</span></span><button class="btn sm ${img?'':'primary'}" type="button" data-a="upslot" data-k="${k}" ${busy||!ASSETS?'disabled':''}>${busy?'Subiendo…':img?'Cambiar':'Subir'}</button>${AI?`<button class="btn sm" type="button" data-a="upai" data-k="${k}" ${busy||!ASSETS?'disabled':''} title="Haz o elige una foto y la IA la deja limpia sobre fondo blanco">✨ Con IA</button>`:''}${img?`<button class="btn sm" type="button" data-a="delslot" data-k="${k}" ${busy||!ASSETS?'disabled':''} title="Dejar la máquina sin esta imagen">🗑 Quitar</button>`:''}</li>`;}).join('')+'</ul>'+(AI?'<p class="hint3" style="margin:6px 0 0">✨ <b>Con IA</b>: haz la foto (o elígela de la galería) y se convierte en una imagen limpia y realista sobre fondo blanco. Revisa siempre que no falte ni sobre ningún aparato.</p>':'');
    if(!ASSETS)h+='<p class="err" style="margin:0">Subir imágenes no está disponible en esta vista. Abre la app desde claude.ai con tu cuenta.</p>';}
  return h+'</div>';}
async function delSlot(k){const id=S.sel;if(!id||!S.ficha)return;const nm=SLOTNAME[k]||k;
  const V0=Array.isArray(S.ficha.vistas)?S.ficha.vistas:[];const v0=V0.find(x=>slotOf(x)===k);
  const nPts=k==='cuadro-abierto'?((S.ficha.cuadro&&S.ficha.cuadro.aparatos)||[]).length:((v0&&v0.puntos)||[]).length;
  const warn=nPts?` Se perderán también los ${nPts} ${k==='cuadro-abierto'?'aparatos marcados':'puntos marcados'} sobre ella.`:'';
  if(!confirm(`¿Quitar la imagen «${nm}» de esta máquina?${warn}`))return;
  S.upBusy=k;renderMain();
  try{const me=USER?await USER.id():null;const F=S.ficha;const hist=[...(F.historial||[]),{u:me,t:new Date().toISOString(),a:'Quitó la imagen: '+nm}].slice(-200);
    let upd;
    if(k==='cuadro-abierto'){const V=JSON.parse(JSON.stringify(V0));V.forEach(v=>(v.puntos||[]).forEach(p=>{if(p.cap)p.cap='';}));upd={cuadro:null,vistas:V};}
    else{upd={vistas:JSON.parse(JSON.stringify(V0)).filter(x=>slotOf(x)!==k)};}
    await db.doc('fichas/'+id).update({...upd,estado:'borrador',aprobadaPor:null,aprobadaEn:null,historial:hist});
    S.view='dibujo';S.vi=0;S.cdraw=false;toast('Imagen quitada.');}
  catch(e){toast('No se pudo quitar la imagen. Comprueba tu permiso de edición.');}
  S.upBusy=null;renderMain();renderSide();}
async function ensureFicha(id){if(S.ficha&&S.fichaId===id)return true;const n=S.nodes[id];const me=USER?await USER.id():null;
  const doc={maquina:id,titulo:n.nombre,estado:'borrador',elementos:[],vistas:[],historial:[{u:me,t:new Date().toISOString(),a:'Creó la ficha al subir la primera imagen'}]};
  await db.doc('fichas/'+id).set(doc);await db.doc('nodos/'+id).update({ficha:true});S.nodes[id].ficha=true;S.ficha=doc;S.fichaId=id;
  if(unFicha)unFicha();unFicha=db.doc('fichas/'+id).onSnapshot(s=>{S.ficha=s.exists?s.data():null;renderMain();renderSide();});return true;}
async function uploadSlot(k,f){const id=S.sel;if(!f||!ASSETS||!id)return;if(f.size>20*1024*1024){toast('La imagen pesa más de 20 MB. Redúcela y vuelve a intentarlo.');return;}
  S.upBusy=k;renderMain();let dims=null;try{const bm=await createImageBitmap(f);dims=[bm.width,bm.height];bm.close&&bm.close();}catch(e){}
  try{const r=await ASSETS.upload(f);await saveImgCopy(f,r.id);const url='/_blob/'+r.id;await ensureFicha(id);const me=USER?await USER.id():null;const F=S.ficha;const hist=[...(F.historial||[]),{u:me,t:new Date().toISOString(),a:'Subió la imagen: '+SLOTS.find(s=>s[0]===k)[1]}].slice(-200);
    let upd;
    if(k==='cuadro-abierto'){const old=F.cuadro&&typeof F.cuadro==='object'?F.cuadro:{};const w=dims?dims[0]:num(old.w,1000),hh=dims?dims[1]:num(old.h,1000);
      const same=old.w===w&&old.h===hh;upd={cuadro:{...old,img:url,w,h:hh,vb:same&&old.vb?old.vb:[0,0,w,hh],aparatos:Array.isArray(old.aparatos)?old.aparatos:[]}};
      if(!same){delete upd.cuadro.placa;delete upd.cuadro.canaletas;}}
    else{const V=JSON.parse(JSON.stringify(Array.isArray(F.vistas)?F.vistas:[]));const v=V.find(x=>slotOf(x)===k);
      if(v){v.img=url;v.tipo=k;v.titulo=SLOTNAME[k];}else V.push({id:'v'+Math.random().toString(36).slice(2,7),tipo:k,titulo:SLOTNAME[k],img:url,puntos:[]});
      const ord=['frontal','trasera','lateral','cuadro-cerrado'];V.sort((a,b)=>(ord.indexOf(slotOf(a))+10)%14-(ord.indexOf(slotOf(b))+10)%14);upd={vistas:V};}
    await db.doc('fichas/'+id).update({...upd,estado:'borrador',aprobadaPor:null,aprobadaEn:null,historial:hist});
    if(k==='cuadro-abierto'){S.view='cuadro';}else{S.view='dibujo';const V=upd.vistas;S.vi=Math.max(0,V.findIndex(x=>slotOf(x)===k));}
    toast(k==='cuadro-abierto'?'Cuadro abierto subido. Falta marcar sus aparatos.':'Imagen subida. Pulsa «Editar puntos» para marcar los peligros encima.');}
  catch(e){toast(e&&e.code==='quota_exceeded'?'No queda espacio para más imágenes':'No se pudo subir la imagen. Comprueba tu permiso de edición.');}
  S.upBusy=null;renderMain();renderSide();}
on(document,'click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-a]');if(!t)return;
  if(t.dataset.a==='imgtog'){const cur=t.getAttribute('aria-expanded')==='true';S.imgOpen=!cur;renderMain();return;}
  if(t.dataset.a==='delslot'){delSlot(t.dataset.k);return;}
  if(t.dataset.a==='upslot'){S.upSlot=t.dataset.k;$('#slotimg').click();return;}
  if(t.dataset.a==='upai'){const k=t.dataset.k,i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{const f=i.files[0];if(f)aiFlow(k,f);};i.click();}});
async function aiFlow(k,f){if(!AI||!ASSETS)return;if(f.size>25*1024*1024){toast('La foto pesa demasiado.');return;}
  const nm=(SLOTS.find(s=>s[0]===k)||[])[1]||k,orig=URL.createObjectURL(f);let ov=document.getElementById('aiov');if(ov)ov.remove();ov=document.createElement('div');ov.id='aiov';
  ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,30,50,.82);display:flex;align-items:flex-start;justify-content:center;padding:14px;overflow:auto';document.body.appendChild(ov);
  const box=h=>{ov.innerHTML=`<div style="background:#fff;border-radius:16px;padding:18px;max-width:900px;width:100%;margin:auto;color:#222">${h}</div>`;};
  const close=()=>{ov.remove();URL.revokeObjectURL(orig);};
  const run=async()=>{box(`<b style="font-size:18px">✨ Limpiando la imagen con IA…</b><p style="margin:10px 0 0">${esc(nm)}. Tarda entre 20 y 90 segundos. No cierres esta ventana.</p><p style="margin:12px 0 0"><button class="btn sm" id="ai-x" type="button">Cancelar</button></p>`);
    let cancel=false;document.getElementById('ai-x').onclick=()=>{cancel=true;close();};
    try{const r=await AI.convert(f,k);if(cancel)return;const url=URL.createObjectURL(r.blob);
      box(`<b style="font-size:18px">✨ ${esc(nm)}</b>${r.demo?'<p class="hint3" style="margin:6px 0">Modo demo: aquí no hay IA, se muestra la misma foto para probar el proceso.</p>':''}<p style="margin:6px 0 10px;color:#a05a00"><b>Revisa el resultado:</b> la IA puede cambiar detalles. Comprueba que están todos los aparatos, interruptores y rótulos, y que ninguno se ha movido o inventado.</p>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><figure style="flex:1;min-width:240px;margin:0"><figcaption><b>Foto original</b></figcaption><img src="${orig}" alt="" style="width:100%;border:1px solid #ccc;border-radius:8px;background:#fff"></figure><figure style="flex:1;min-width:240px;margin:0"><figcaption><b>Imagen limpia (IA)</b></figcaption><img src="${url}" alt="" style="width:100%;border:1px solid #ccc;border-radius:8px;background:#fff"></figure></div>
        <p style="margin:14px 0 0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="ai-ok" type="button">✔ Usar la imagen limpia</button><button class="btn" id="ai-re" type="button">↻ Repetir</button><button class="btn" id="ai-or" type="button">Usar la foto original</button><button class="btn" id="ai-no" type="button">Descartar</button></p>`);
      document.getElementById('ai-ok').onclick=()=>{close();uploadSlot(k,new File([r.blob],'ia.png',{type:'image/png'}));};
      document.getElementById('ai-or').onclick=()=>{close();uploadSlot(k,f);};
      document.getElementById('ai-re').onclick=run;document.getElementById('ai-no').onclick=close;}
    catch(e){if(cancel)return;box(`<b style="font-size:18px">⚠️ No se pudo limpiar la imagen</b><p style="margin:10px 0 0">${esc(e&&e.message||'Error desconocido')}</p><p style="margin:14px 0 0;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" id="ai-re" type="button">↻ Reintentar</button><button class="btn" id="ai-or" type="button">Usar la foto original</button><button class="btn" id="ai-no" type="button">Cerrar</button></p>`);
      document.getElementById('ai-re').onclick=run;document.getElementById('ai-or').onclick=()=>{close();uploadSlot(k,f);};document.getElementById('ai-no').onclick=close;}};
  run();}
$('#slotimg').addEventListener('change',ev=>{const f=ev.target.files[0];ev.target.value='';if(f&&S.upSlot)uploadSlot(S.upSlot,f);});

/* ================= SIDE ================= */
function renderSideOld(){
  const sd=$('#side');const n=S.nodes[S.sel];
  if(!n){sd.innerHTML='<span class="kind">CONSIGNACIÓN</span><h3>Sin máquina seleccionada</h3><p class="pend" style="margin:0">Elige una máquina del árbol para ver su procedimiento.</p>';return;}
  if(S.draft){sd.innerHTML=`<span class="kind">EDITOR DE FICHA</span><h3>Cómo se monta una ficha</h3><ol style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13px"><li>Da de alta cada aparato del cuadro y cada motor, con su código tal como aparece en el esquema.</li><li>En «Se alimenta desde» indica de qué aparato cuelga. Con eso se dibuja el diagrama de bloques.</li><li>En «Candado en» indica dónde se bloquea: normalmente el magnetotérmico o el seccionador.</li><li>Añade los pasos o pulsa «Rellenar pasos tipo» y ajústalos.</li><li>Guarda. La ficha queda en borrador hasta que un administrador la apruebe.</li></ol>`;return;}
  if(!S.ficha){sd.innerHTML=`<span class="kind">${esc((TIPO[n.tipo]||'').toUpperCase())}</span><h3>${esc(n.nombre)}</h3>`+(isMachine(n)?'<p class="pend" style="margin:0">Sin ficha de consignación todavía.</p>':`<p class="pend" style="margin:0">${countMachines(n.id)} máquinas dentro. Elige una para ver su consignación.</p>`);return;}
  if(S.ptEdit){sd.innerHTML=ptEditorHTML();return;}
  const ptH=S.pt?pointCardHTML(ptById(S.pt)):(S.cap?capCardHTML(capById(S.cap)):'');
  const e=elById(S.el);
  if(!e){const mots=els().filter(x=>x.tipo==='motor');sd.innerHTML=ptH+(ptH?'':`<span class="kind">${esc(String(S.ficha.titulo||n.nombre).toUpperCase())}</span><h3>Elige qué vas a consignar</h3>${S.ficha.nota?`<div class="note">${esc(S.ficha.nota)}</div>`:''}<div class="mlist">${mots.map(x=>`<button type="button" data-a="el" data-el="${esc(x.id)}"><b>${esc(x.nombre)}</b></button>`).join('')}<button type="button" data-a="el" data-el="CE"><b>Toda la máquina (cuadro)</b></button></div>`);return;}
  const chain=eUps(e.id).reverse(),st=Array.isArray(e.pasos)?e.pasos:[],ck=(S.checks[S.fichaId]||{})[e.id]||{},done=st.filter((_,i)=>ck[i]).length,lk=isLocked(e);
  const kids=els().filter(x=>x.padre===e.id);
  sd.innerHTML=ptH+`<div><span class="kind">${esc(ETIPO[e.tipo]||'')}</span><h3>${esc(e.nombre)}</h3></div>
    ${e.lock?`<span class="pill" style="align-self:flex-start;${lk?'background:var(--navy);color:#fff':''}">${lk?'● Consignado · candado en '+esc(e.lock):'● En servicio'}</span>`:''}
    <dl class="facts">${e.ubic?`<dt>Ubicación</dt><dd>${esc(e.ubic)}</dd>`:''}<dt>Punto de corte</dt><dd>${pend(e.corte)}</dd>${e.potencia?`<dt>Tipo</dt><dd>${pend(e.potencia)}</dd>`:''}</dl>
    ${e.nota?`<div class="note">${esc(e.nota)}</div>`:''}${e.residual?`<div class="warn"><b>Energía residual:</b> ${esc(e.residual)}</div>`:''}
    <div><span class="kind">DE DÓNDE VIENE LA ENERGÍA</span><ol class="chain" style="margin-top:8px">${chain.map(id=>{const x=elById(id);return `<li><span class="b">${esc(EAB[x.tipo]||'·')}</span><button type="button" data-a="el" data-el="${esc(id)}"><b>${esc(x.nombre)}</b><span>${pend(x.corte)}</span></button></li>`;}).join('')}<li class="me"><span class="b">${esc(EAB[e.tipo]||'·')}</span><button type="button"><b>${esc(e.nombre)}</b><span>Seleccionado</span></button></li></ol></div>
    ${kids.length?`<div><span class="kind">ALIMENTA A</span><div class="row2" style="margin-top:8px">${kids.map(k=>`<button class="btn sm" type="button" data-a="el" data-el="${esc(k.id)}">${esc(k.nombre)}</button>`).join('')}</div></div>`:''}
    ${st.length?`<div style="display:flex;flex-direction:column;gap:8px"><span class="kind">PROCEDIMIENTO DE CONSIGNACIÓN${!isApproved(S.ficha)?' (BORRADOR)':''}</span><span style="font-size:12px;color:var(--muted)">${done} de ${st.length} pasos hechos</span><div class="prog"><i style="width:${done/st.length*100}%"></i></div>
      <ol class="steps">${st.map((p,i)=>{p=Array.isArray(p)?p:[];return `<li class="step ${ck[i]?'done':''}"><input type="checkbox" id="st${i}" data-i="${i}" ${ck[i]?'checked':''}><label for="st${i}"><span class="n">PASO ${i+1}</span><div class="act">${esc(p[0])}</div><div class="tags">${p[1]&&p[1]!=='—'?`<span class="tag">${pend(p[1])}</span>`:''}${p[2]&&p[2]!=='—'?`<span class="tag ${/candado/i.test(p[2])?'lock':''}">${esc(p[2])}</span>`:''}${p[3]?`<span class="tag ok">✓ ${esc(p[3])}</span>`:''}</div></label></li>`;}).join('')}</ol>
      ${lk?`<div class="locked">Consignado: candado y etiqueta en ${esc(e.lock)}.</div>`:''}<div class="row2"><button class="btn sm" type="button" data-a="rst">Volver a poner en servicio</button></div></div>`:'<p class="pend" style="margin:0">Este elemento no tiene pasos propios: consigna el equipo que lo alimenta.</p>'}`;
  sd.querySelectorAll('.step input').forEach(cb=>cb.onchange=()=>{const all=(S.checks[S.fichaId] ||= {});(all[e.id] ||= {})[cb.dataset.i]=cb.checked;renderSide();renderMain();});
}
on(document,'keydown',e=>{const g=e.target.closest&&e.target.closest('g.el[data-el]');if(g&&(e.key==='Enter'||e.key===' ')){e.preventDefault();S.el=g.dataset.el;renderMain();renderSide();}});

/* ================= TREE VISIBILITY ================= */
function setTree(show,save){$('#grid').classList.toggle('notree',!show);const b=$('#treeBtn');b.setAttribute('aria-expanded',show);b.querySelector('span').textContent=show?'Ocultar árbol':'Mostrar árbol';
  if(save){try{localStorage.setItem('loto-arbol',show?'1':'0');}catch(e){}}}
$('#treeBtn').addEventListener('click',()=>{const show=$('#grid').classList.contains('notree');setTree(show,true);if(show)$('#q').focus();});
try{if(localStorage.getItem('loto-arbol')==='0')setTree(false,false);}catch(e){}
if(opts.solo){setTree(false,false);$('#treeBtn').style.display='none';}
/* ================= UNIÓN MÁQUINA ↔ CUADRO ================= */
S.capEdit=false;S.capErr='';
function fichaActions(){return '';}
function estadoPill(){return '';}
/* Aparato del cuadro al que está unido un punto (explícito, o deducido de la ficha antigua) */
function capOf(p){if(!p)return null;if('cap' in p)return p.cap||null;const c=cuadro();if(!c||!p.el)return null;let t=p.el;const e=elById(p.el);if(e&&e.tipo==='motor'&&e.padre)t=e.padre;const a=c.aparatos.find(x=>x.el===t);return a?a.id:null;}
const ptsOfCap=id=>allPts().filter(p=>capOf(p)===id);
const MAG={electrica:'1,5 kW · 400 V',almacenada:'Bus DC 560 V · descarga 5 min',neumatica:'6 bar',hidraulica:'150 bar',gravedad:'25 kg a 1,2 m de altura',mecanica:'Volante de 40 kg a 1500 rpm',termica:'180 °C',quimica:'Resina en base agua'};
function relatedPts(){const sel=S.pt?ptById(S.pt):null;const R=new Set();
  if(sel){R.add(sel.id);if(sel.aisla)R.add(sel.aisla);if(sel.tipo==='aislamiento')allPts().forEach(p=>{if(p.aisla===sel.id)R.add(p.id);});}
  else if(S.cap){ptsOfCap(S.cap).forEach(p=>{R.add(p.id);});}
  return R;}
function capRelated(){const R=new Set(),cur=new Set();const c=cuadro();if(!c)return {R,cur};
  if(S.cap){R.add(S.cap);cur.add(S.cap);}
  if(S.pt){const p=ptById(S.pt);const k=capOf(p);if(k){R.add(k);cur.add(k);}const iso=p&&p.aisla?ptById(p.aisla):null;const ki=capOf(iso);if(ki)R.add(ki);}
  return {R,cur};}
function ptIco(p,sz=14){const iso=p.tipo==='aislamiento';const en=EN[p.energia]||EN.electrica;return `<span class="pico${iso?' iso':''}" style="background:${iso?'#01405C':en.c};color:${iso?'#fff':en.ink}"><svg width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true">${ptIcon(p)}</svg></span>`;}
function miniCuadro(main,extra){const c=cuadro();if(!c)return '<p class="pend" style="margin:0">Esta máquina aún no tiene el cuadro abierto.</p>';
  const vb=(Array.isArray(c.vb)&&c.vb.length===4?c.vb:[0,0,num(c.w,1000),num(c.h,1000)]).map(v=>num(v));const img=okImg(c.img)?esc(c.img):'';const ids=[main,...(extra||[])].filter(Boolean);
  let s=`<svg viewBox="${vb.join(' ')}" role="img" aria-label="Situación en el cuadro">`;
  if(img)s+=`<image href="${img}" x="0" y="0" width="${num(c.w)}" height="${num(c.h)}"/><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#06202C" fill-opacity=".6"/>`;
  else s+=`<rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="#DCE5EA"/>`;
  ids.forEach((id,i)=>{const a=capById(id);if(!a)return;const[x1,y1,x2,y2]=bx(a);if(img)s+=`<clipPath id="mc-${esc(a.id)}"><rect x="${x1}" y="${y1}" width="${x2-x1}" height="${y2-y1}"/></clipPath><image href="${img}" x="0" y="0" width="${num(c.w)}" height="${num(c.h)}" clip-path="url(#mc-${esc(a.id)})"/>`;
    s+=`<rect x="${x1-4}" y="${y1-4}" width="${x2-x1+8}" height="${y2-y1+8}" rx="6" fill="${img?'none':'#298FC2'}" stroke="${i?'#4BB3E6':'#EEB927'}" stroke-width="${i?6:10}"/>`;});
  return s+'</svg>';}
function miniMaquina(pts){const V=vistas();const p0=pts[0];if(!p0)return '';const vi=V.findIndex(v=>(v.puntos||[]).some(q=>q.id===p0.id));const v=V[vi];if(!v||!okImg(v.img))return '';
  const on=new Set(pts.filter(p=>(v.puntos||[]).some(q=>q.id===p.id)).map(p=>p.id));
  return `<div class="minimq"><img src="${esc(v.img)}" alt="">${(v.puntos||[]).map(p=>{const iso=p.tipo==='aislamiento';const en=EN[p.energia]||EN.electrica;return `<span class="mdot ${on.has(p.id)?'on':''}" style="left:${num(p.x)*100}%;top:${num(p.y)*100}%;background:${iso?'#01405C':en.c}"></span>`;}).join('')}</div>`;}
function goMaq(p){const V=vistas();const vi=V.findIndex(v=>(v.puntos||[]).some(q=>q.id===p.id));if(vi>=0)S.vi=vi;S.view='dibujo';}
function pointPanel(p){const iso=p.tipo==='aislamiento';const en=EN[p.energia]||EN.electrica;const ais=p.aisla?ptById(p.aisla):null;const k=capOf(p);const a=k?capById(k):null;const deps=iso?allPts().filter(q=>q.aisla===p.id):[];
  let h=`<div class="ptcard" style="--pc:${iso?'#01405C':en.c}"><div class="phd">${ptIco(p,20)}<div><span class="kind">${iso?'PUNTO DE AISLAMIENTO':'PELIGRO · ENERGÍA '+esc(en.n.toUpperCase())}</span><h3>${esc(p.codigo||'')} ${esc(p.nombre||'')}</h3></div></div>
    ${p.critico&&!iso?'<div class="warn"><b>Atención:</b> esta energía sigue ahí después de cortar. Hay que eliminarla a mano y comprobarlo.</div>':''}
    <dl class="facts">${p.magnitud?`<dt>${iso?'Datos':'Magnitud'}</dt><dd>${esc(p.magnitud)}</dd>`:''}${!iso?`<dt>Se aísla en</dt><dd>${ais?`<button class="lnk" type="button" data-pt="${esc(ais.id)}">${esc(ptLabel(ais))}</button>`:'<span class="pend">sin indicar</span>'}</dd>`:''}
    ${p.disipar?`<dt>${iso?'Cómo se bloquea':'Cómo eliminarla'}</dt><dd>${esc(p.disipar)}</dd>`:''}${p.comprobar?`<dt>Cómo comprobarlo</dt><dd>${esc(p.comprobar)}</dd>`:''}</dl></div>`;
  h+=`<div class="sec2"><span class="kind">SU SITIO EN EL CUADRO</span>${a?`<b>${esc(a.cod)} · ${esc(a.nombre)}</b>${a.nota?`<span class="sub">${pend(a.nota)}</span>`:''}<button class="mini" type="button" data-gocap="${esc(a.id)}" aria-label="Ver ${esc(a.cod)} en el cuadro">${miniCuadro(a.id,ais&&capOf(ais)&&capOf(ais)!==a.id?[capOf(ais)]:[])}<span>Ver en el cuadro</span></button>`:`<div class="warn"><b>Sin unir:</b> este punto no está unido a ningún aparato del cuadro.${S.canEdit?' Únelo con «Editar puntos» o desde el aparato en la vista Cuadro.':''}</div>`}</div>`;
  if(deps.length)h+=`<div class="sec2"><span class="kind">AL BLOQUEAR AQUÍ QUEDAN SIN ENERGÍA</span><div class="plist">${deps.map(q=>`<button type="button" data-pt="${esc(q.id)}">${ptIco(q)}<b>${esc(q.codigo||'')}</b><span>${esc(q.nombre||'')}</span></button>`).join('')}</div></div>`;
  if(S.view!=='dibujo')h+=`<button class="btn sm" type="button" data-gomaq="${esc(p.id)}" style="align-self:flex-start">Ver en la máquina</button>`;
  return h+`<button class="btn sm" type="button" data-a="pclear" style="align-self:flex-start">Ver todos los puntos</button>`;}
function capPanel(a){const t=CTY[a.tipo]||CTY.control;const pts=ptsOfCap(a.id);
  let h=`<div class="ptcard" style="--pc:#01405C"><span class="kind">CUADRO · ${esc(t.n.toUpperCase())}</span><h3>${esc(a.cod)} · ${esc(a.nombre)}</h3>${a.nota?`<div class="note">${pend(a.nota)}</div>`:''}${a.corte?`<dl class="facts"><dt>Se corta en</dt><dd>${pend(a.corte)}</dd></dl>`:''}</div>`;
  h+=`<div class="sec2"><span class="kind">PUNTOS DE LA MÁQUINA UNIDOS (${pts.length})</span>${pts.length?`<div class="plist">${pts.map(q=>`<button type="button" data-pt="${esc(q.id)}">${ptIco(q)}<b>${esc(q.codigo||'')}</b><span>${esc(q.nombre||'')}</span></button>`).join('')}</div>${miniMaquina(pts)?`<button class="mini" type="button" data-gomaq="${esc(pts[0].id)}" aria-label="Ver en la máquina">${miniMaquina(pts)}<span>Ver en la máquina</span></button>`:''}`:'<p class="pend" style="margin:0">Ningún punto de la máquina depende de este aparato.</p>'}</div>`;
  if(S.canEdit)h+=`<button class="btn sm" type="button" data-a="capedit" style="align-self:flex-start">Editar aparato y uniones</button>`;
  return h+`<button class="btn sm" type="button" data-a="cclear" style="align-self:flex-start">Ver todo el cuadro</button>`;}
function capEditHTML(a){const all=allPts();const o=(v,l,cur)=>`<option value="${esc(v)}" ${v===cur?'selected':''}>${esc(l)}</option>`;
  return `<span class="kind">EDITANDO APARATO DEL CUADRO</span><h3>${esc(a.cod)}</h3><form class="fg2" id="capform">
    <label for="ca-cod">Código<input id="ca-cod" value="${esc(a.cod)}"></label>
    <label for="ca-nom">Nombre<input id="ca-nom" value="${esc(a.nombre)}"></label>
    <label for="ca-tipo">Tipo<select id="ca-tipo">${Object.entries(CTY).map(([k,x])=>o(k,x.n,a.tipo)).join('')}</select></label>
    <label for="ca-nota">Descripción<textarea id="ca-nota" rows="3" placeholder="Qué alimenta, qué protege, observaciones">${esc(a.nota||'')}</textarea></label>
    <fieldset class="pick"><legend>Puntos de la máquina que dependen de este aparato</legend>${all.length?all.map(p=>{const k=capOf(p);const other=k&&k!==a.id?capById(k):null;return `<label class="chk2" for="ca-p-${esc(p.id)}"><input type="checkbox" id="ca-p-${esc(p.id)}" data-p="${esc(p.id)}" ${k===a.id?'checked':''}>${ptIco(p)}<span><b>${esc(p.codigo||'')}</b> ${esc(p.nombre||'')}${other?`<em> · ahora en ${esc(other.cod)}</em>`:''}</span></label>`;}).join(''):'<p class="pend" style="margin:0">La máquina aún no tiene puntos marcados.</p>'}</fieldset>
    ${S.capErr?`<p class="err">${esc(S.capErr)}</p>`:''}
    <div class="row2"><button class="btn primary sm" type="submit">Guardar</button><button class="btn sm" type="button" data-a="capcancel">Cancelar</button></div><div class="row2"><button class="btn sm" type="button" data-a="capredraw">↔ Redibujar el recuadro</button><button class="btn sm" type="button" data-a="capdel" style="color:#B8293A">🗑 Eliminar aparato</button></div></form>`;}
async function saveCap(){const a0=capById(S.cap);if(!a0)return;const cod=$('#ca-cod').value.trim(),nom=$('#ca-nom').value.trim();if(!cod||!nom){S.capErr='Escribe el código y el nombre.';renderSide();return;}
  const C=JSON.parse(JSON.stringify(S.ficha.cuadro));const a=C.aparatos.find(x=>x.id===a0.id);a.cod=cod;a.nombre=nom;a.tipo=$('#ca-tipo').value;const nota=$('#ca-nota').value.trim();if(nota)a.nota=nota;else delete a.nota;
  const V=JSON.parse(JSON.stringify(Array.isArray(S.ficha.vistas)?S.ficha.vistas:[]));const sel=new Set([...root.querySelectorAll('#capform [data-p]')].filter(x=>x.checked).map(x=>x.dataset.p));
  V.forEach(v=>(v.puntos||[]).forEach(p=>{const k=capOf(p);if(sel.has(p.id))p.cap=a.id;else if(k===a.id)p.cap='';else p.cap=k||'';}));
  try{const me=USER?await USER.id():null;const hist=[...(S.ficha.historial||[]),{u:me,t:new Date().toISOString(),a:`Editó el aparato ${cod} del cuadro y sus uniones`}].slice(-200);
    await db.doc('fichas/'+S.fichaId).update({cuadro:C,vistas:V,historial:hist});S.capEdit=false;S.capNew=null;S.capErr='';toast('Aparato guardado');renderMain();renderSide();}
  catch(e){S.capErr='No se pudo guardar. Comprueba tu permiso de edición.';renderSide();}}
function overviewHTML(n){const pts=allPts();const per=pts.filter(p=>p.tipo!=='aislamiento'),iso=pts.filter(p=>p.tipo==='aislamiento');const un=pts.filter(p=>!capOf(p));
  const row=p=>{const k=capOf(p),a=k?capById(k):null;return `<button type="button" data-pt="${esc(p.id)}">${ptIco(p)}<b>${esc(p.codigo||'')}</b><span>${esc(p.nombre||'')}</span><em class="${a?'':'no'}">${a?'→ '+esc(a.cod):'sin unir'}</em></button>`;};
  if(!pts.length)return `<span class="kind">${esc(n.nombre.toUpperCase())}</span><h3>Sin puntos marcados</h3><p class="pend" style="margin:0">${S.canEdit?'Sube el dibujo de la máquina en «Imágenes de la máquina» y marca los peligros con «Editar puntos».':'Todavía no se han marcado los puntos de energía de esta máquina.'}</p>`;
  return `<span class="kind">${esc(n.nombre.toUpperCase())}</span><h3>Energías de la máquina</h3>${un.length?`<div class="warn"><b>${un.length} sin unir al cuadro.</b> Pulsa cada uno para ver qué le falta.</div>`:'<div class="note">Todos los puntos están unidos a su aparato del cuadro.</div>'}
    ${iso.length?`<div class="sec2"><span class="kind">PUNTOS DE AISLAMIENTO</span><div class="plist">${iso.map(row).join('')}</div></div>`:''}
    <div class="sec2"><span class="kind">PELIGROS (${per.length})</span><div class="plist">${per.map(row).join('')}</div></div>`;}
function renderSideLink(){const sd=$('#side');const n=S.nodes[S.sel];
  if(!n){sd.innerHTML='<span class="kind">ENERGÍAS</span><h3>Sin máquina seleccionada</h3><p class="pend" style="margin:0">Elige una máquina del árbol.</p>';return;}
  if(!isMachine(n)){sd.innerHTML=`<span class="kind">${esc((TIPO[n.tipo]||'').toUpperCase())}</span><h3>${esc(n.nombre)}</h3><p class="pend" style="margin:0">${countMachines(n.id)} máquinas dentro. Elige una.</p>`;return;}
  if(S.ptEdit){sd.innerHTML=ptEditorHTML();return;}
  if(!S.ficha){sd.innerHTML=overviewHTML(n);return;}
  if(S.capEdit&&capById(S.cap)){sd.innerHTML=capEditHTML(capById(S.cap));return;}
  const p=S.pt?ptById(S.pt):null;if(p){sd.innerHTML=pointPanel(p);return;}
  const a=S.cap?capById(S.cap):null;if(a){sd.innerHTML=capPanel(a);return;}
  sd.innerHTML=overviewHTML(n);}
on(document,'click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-gocap],[data-gomaq],[data-a="capedit"],[data-a="capcancel"],[data-a="pclear"]');if(!t)return;
  if(t.dataset.gocap){S.view='cuadro';renderMain();renderSide();return;}
  if(t.dataset.gomaq){const p=ptById(t.dataset.gomaq);if(p)goMaq(p);renderMain();renderSide();return;}
  const a=t.dataset.a;if(a==='capedit'){S.capEdit=true;S.capErr='';renderSide();return;}if(a==='capcancel'){S.capEdit=false;if(S.capNew&&S.capNew===S.cap){const nu=S.capNew;S.capNew=null;const C=JSON.parse(JSON.stringify(S.ficha.cuadro));C.aparatos=C.aparatos.filter(x=>x.id!==nu);S.cap=null;capSave(C,'Descartó un aparato sin terminar').then(()=>{renderMain();renderSide();});return;}renderMain();renderSide();return;}if(a==='pclear'){S.pt=null;S.cap=null;renderMain();renderSide();}});
on(document,'submit',ev=>{if(ev.target.id==='capform'){ev.preventDefault();ev.stopImmediatePropagation();saveCap();}},true);

/* ================= CONSIGNACIÓN (Excel FC-SE → matriz por energía) ================= */
S.xlsBusy=false;S.lbox=null;
/* ---- lector mínimo de .xlsx (zip + XML), sin librerías ---- */
const MAXUNZ=60*1024*1024;
async function unzip(buf){if(buf.byteLength>40*1024*1024)throw new Error('El archivo Excel es demasiado grande (máx. 40 MB)');const u8=new Uint8Array(buf),dv=new DataView(buf);let e=-1;
  for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
  if(e<0)throw new Error('No es un archivo .xlsx válido');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const files={};const td=new TextDecoder();
  for(let k=0;k<n;k++){if(dv.getUint32(p,true)!==0x02014b50)break;
    const meth=dv.getUint16(p+10,true),csz=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=td.decode(u8.subarray(p+46,p+46+nl));files[name]={meth,csz,off};p+=46+nl+xl+cl;}
  return {names:Object.keys(files),async bytes(name){const f=files[name];if(!f)return null;const o=f.off;const nl=dv.getUint16(o+26,true),xl=dv.getUint16(o+28,true);const raw=u8.slice(o+30+nl+xl,o+30+nl+xl+f.csz);
      if(f.meth===0)return raw;if(f.meth!==8)throw new Error('Compresión no soportada');
      const ds=new DecompressionStream('deflate-raw');const rd=new Blob([raw]).stream().pipeThrough(ds).getReader();const parts=[];let tot=0;
        for(;;){const {done,value}=await rd.read();if(done)break;tot+=value.length;if(tot>MAXUNZ){try{await rd.cancel();}catch(e){}throw new Error('El Excel descomprimido es demasiado grande (posible archivo dañado)');}parts.push(value);}
        const o2=new Uint8Array(tot);let q=0;parts.forEach(x=>{o2.set(x,q);q+=x.length;});return o2;},
    async text(name){const b=await this.bytes(name);return b?new TextDecoder().decode(b):null;}};}
const xdoc=s=>new DOMParser().parseFromString(s,'application/xml');
const tags=(el,t)=>[...el.getElementsByTagNameNS('*',t)];
const rels=d=>{const m={};if(d)tags(d,'Relationship').forEach(r=>m[r.getAttribute('Id')]=r.getAttribute('Target'));return m;};
function resolvePath(base,t){if(t.startsWith('/'))return t.slice(1);const parts=base.split('/');parts.pop();t.split('/').forEach(x=>{if(x==='..')parts.pop();else if(x!=='.')parts.push(x);});return parts.join('/');}
const colN=s=>{let n=0;for(const ch of s)n=n*26+ch.charCodeAt(0)-64;return n-1;};
async function readXlsx(buf){const z=await unzip(buf);
  const wbx=xdoc(await z.text('xl/workbook.xml'));const sh=tags(wbx,'sheet')[0];if(!sh)throw new Error('El Excel no tiene hojas');
  const wrel=rels(xdoc(await z.text('xl/_rels/workbook.xml.rels')||'<x/>'));const rid=sh.getAttribute('r:id')||sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const shPath=resolvePath('xl/workbook.xml',wrel[rid]||'worksheets/sheet1.xml');
  const ssT=await z.text('xl/sharedStrings.xml');const SS=ssT?tags(xdoc(ssT),'si').map(si=>tags(si,'t').map(t=>t.textContent).join('')):[];
  const sx=xdoc(await z.text(shPath));const cells={};let maxR=0;
  tags(sx,'c').forEach(c=>{const r=c.getAttribute('r');const m=/^([A-Z]+)(\d+)$/.exec(r);if(!m)return;const t=c.getAttribute('t');const v=tags(c,'v')[0];let val=null;
    if(t==='s'&&v)val=SS[+v.textContent];else if(t==='inlineStr')val=tags(c,'t').map(x=>x.textContent).join('');else if(v)val=t==='str'||t==='b'?v.textContent:Number(v.textContent);
    if(val===null||val==='')return;const row=+m[2]-1,col=colN(m[1]);cells[row+','+col]=val;if(row>maxR)maxR=row;});
  const imgs=[];const srel=rels(xdoc(await z.text(resolvePath(shPath,'_rels/'+shPath.split('/').pop()+'.rels'))||'<x/>'));
  const drT=Object.values(srel).find(t=>/drawings\/drawing/.test(t));
  if(drT){const drPath=resolvePath(shPath,drT);const dx=xdoc(await z.text(drPath));const drel=rels(xdoc(await z.text(resolvePath(drPath,'_rels/'+drPath.split('/').pop()+'.rels'))||'<x/>'));
    for(const tn of['twoCellAnchor','oneCellAnchor']){for(const a of tags(dx,tn)){const pic=tags(a,'pic')[0];if(!pic)continue;const fr=tags(a,'from')[0];if(!fr)continue;
      const col=+tags(fr,'col')[0].textContent,row=+tags(fr,'row')[0].textContent;const nm=(tags(pic,'cNvPr')[0]||{getAttribute:()=>''}).getAttribute('name')||'';
      const bl=tags(pic,'blip')[0];const emb=bl&&(bl.getAttribute('r:embed')||bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed'));if(!emb||!drel[emb])continue;
      imgs.push({row,col,name:nm,path:resolvePath(drPath,drel[emb])});}}}
  const merges=tags(sx,'mergeCell').map(m=>{const r=/^([A-Z]+)(\d+)(?::([A-Z]+)(\d+))?$/.exec(m.getAttribute('ref')||'');return r?{c1:colN(r[1]),r1:+r[2]-1,c2:colN(r[3]||r[1]),r2:+(r[4]||r[2])-1}:null;}).filter(Boolean);
  return {cells,maxR,imgs,z,merges};}
/* ---- de celdas a procedimiento ---- */
const clean=v=>v==null?'':String(v).replace(/\s+/g,' ').trim();
const blankV=v=>!v||/^[-–—\s]*$/.test(v);
function enKey(s){s=clean(s).toLowerCase();if(/el[eé]ctric/.test(s))return 'electrica';if(/neum|aire/.test(s))return 'neumatica';if(/hidr/.test(s))return 'hidraulica';if(/qu[ií]mic/.test(s))return 'quimica';if(/grav/.test(s))return 'gravedad';if(/t[eé]rmic|calor/.test(s))return 'termica';if(/mec[aá]n|inercia|muelle/.test(s))return 'mecanica';return null;}
const unlet=s=>clean(s).replace(/^[a-z]\)\s*/i,'');
function excelDate(v){if(typeof v==='number'&&v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+v*864e5);return d.toISOString().slice(0,10);}return clean(v);}
function parseLoto(X){const C=X.cells;const g=(r,c)=>clean(C[r+','+c]);const avisos=[];
  const rowCells=r=>{const o=[];for(let c=0;c<40;c++){const v=C[r+','+c];if(v!=null&&clean(v)!=='')o.push([c,clean(v)]);}return o;};
  const find=(re,colMax=40)=>{for(let r=0;r<=X.maxR;r++)for(let c=0;c<colMax;c++){const v=C[r+','+c];if(v!=null&&re.test(clean(v)))return {r,c,v:clean(v)};}return null;};
  const SEC=/^(ETAPA\s*\d+|FASE\s*\d+|FUENTE DE ENERG|EVENTOS QUE REQUIEREN|Excepciones|Ed$)/i;
  const secRows=[];for(let r=0;r<=X.maxR;r++){const v=clean(C[r+','+1]);if(SEC.test(v))secRows.push(r);}
  const etapa=n=>{const f=find(new RegExp('^ETAPA\\s*'+n+'\\b','i'));return f;};
  const block=r=>{const nx=secRows.find(x=>x>r);const end=nx==null?X.maxR:nx-1;const o=[];for(let i=r+1;i<=end;i++)if(rowCells(i).length)o.push(i);return o;};
  const hcol=(r,re)=>{const f=rowCells(r).find(([c,v])=>c>1&&re.test(v));return f?f[0]:null;};
  const val=(r,c)=>{if(c==null)return '';for(let k=c;k<c+4;k++){const v=g(r,k);if(v)return v;if(k>c&&rowCells(r).some(([cc])=>cc===k))break;}return '';};
  const L={};const t=find(/CONSIGNACI[ÓO]N\s*-\s*LOCKOUT/i);L.titulo=t?g(t.r+1,t.c):'';
  const get=(re)=>{const f=find(re);return f?clean(f.v.replace(re,'')).replace(/^[:\s]+/,''):'';};
  L.fecha=get(/^FECHA\s*:?/i);L.edicion=get(/^Edici[oó]n\s*:?/i);L.redactor=get(/^Redactor\s*:?/i);L.verificador=get(/^Verificador\s*:?/i);L.aprobador=get(/^Aprobador\s*:?/i);
  const rg=find(/^REGISTRO/i);L.registro=rg?g(rg.r,rg.c+1):'';
  const imp=find(/^IMPORTANTE\s*:/i);L.importante=imp?clean(imp.v.replace(/^IMPORTANTE\s*:\s*/i,'')):'Si no se puede realizar o verificar el bloqueo de las fuentes de energía, NO CONTINÚE. Notifique inmediatamente a su supervisor.';
  /* etapa 1 y 2 */
  const e1=etapa(1);L.energias=[];L.avisar=[];L.control='';
  if(e1){const vc=hcol(e1.r,/^VALOR/i),ac=hcol(e1.r,/ETAPA\s*2/i),cc=hcol(e1.r,/CONTROL/i);
    block(e1.r).forEach(r=>{const lb=g(r,1);if(lb){const k=enKey(lb);const v=val(r,vc);L.energias.push({k,label:unlet(lb),valor:blankV(v)?'':v,presente:!blankV(v)});}
      if(ac!=null){const a=g(r,ac);if(a)L.avisar.push(unlet(a));}if(cc!=null&&g(r,cc))L.control=g(r,cc);});}
  else avisos.push('No encuentro la ETAPA 1 (energías).');
  const e3=etapa(3);L.riesgos=[];if(e3){const dc=hcol(e3.r,/DESCRIP/i);block(e3.r).forEach(r=>{const n=g(r,1);if(n){const nn=unlet(n).replace(/^Riesgo (de )?/i,'');L.riesgos.push({n:nn.charAt(0).toUpperCase()+nn.slice(1),d:val(r,dc)});}});}
  const e4=etapa(4);L.equipo=[];if(e4){const dc=hcol(e4.r,/EQUIPAMIENTO/i);block(e4.r).forEach(r=>{const n=g(r,1);if(n)L.equipo.push({n:unlet(n),d:val(r,dc),imgs:[],row:r});});}
  /* etapas 5–8: cada fila de la etapa 5 es un punto; las etapas 6, 7 y 8 pueden repetirse por bloques */
  const PTS=[];const mkPt=(k,label)=>{const x={k,label:label||'',elem:'',metodo:'',imgElem:[],antes:null,despues:null,bloq:'',bloqImg:[],disipar:'',disipImg:[],verif:'',verifImg:[]};PTS.push(x);return x;};
  const fam=k=>k==='gravedad'?'mecanica':k,ptsOf=k=>PTS.filter(p=>fam(p.k)===fam(k)),norm=t=>clean(t).toLowerCase();
  const e5=etapa(5);let mc5=null;const rowEn={},rowPt={};
  if(e5){const ec=hcol(e5.r,/ELEMENTO/i);mc5=hcol(e5.r,/M[EÉ]TODO/i);block(e5.r).forEach(r=>{const lb=g(r,1);const k=enKey(lb);if(!k)return;rowEn[r]=k;const x=mkPt(k,unlet(lb));rowPt[r]=x;x.elem=val(r,ec);x.metodo=val(r,mc5);});}
  else avisos.push('No encuentro la ETAPA 5 (separación de energías).');
  const colStage=(n,field)=>{const re=new RegExp('^ETAPA\\s*'+n+'\\b','i');const occ=secRows.filter(r=>re.test(clean(C[r+',1'])));if(!occ.length)return null;
    const heads=[];occ.forEach(sr=>rowCells(sr).filter(([c])=>c>1).forEach(([c,v])=>{const par=/\(([^)]*)\)\s*$/.exec(v);const elem=par?par[1]:'';const base=par?v.replace(par[0],''):v;
      const ks=base.split('/').map(enKey).filter(Boolean);ks.forEach(k=>heads.push({sr,c,k,elem,multi:ks.length>1}));}));
    const cnt={},seen={};heads.forEach(h=>{cnt[fam(h.k)]=(cnt[fam(h.k)]||0)+1;});
    heads.forEach(h=>{let tg=ptsOf(h.k);if(!tg.length)tg=[mkPt(h.k)];
      if(h.elem){const m=tg.filter(p=>norm(p.elem)&&(norm(p.elem)===norm(h.elem)||norm(p.elem).includes(norm(h.elem))||norm(h.elem).includes(norm(p.elem))));if(m.length)tg=m;}
      else if(cnt[fam(h.k)]>1&&!h.multi){const i=seen[fam(h.k)]||0;seen[fam(h.k)]=i+1;tg=[tg[Math.min(i,tg.length-1)]];}
      h.pts=tg;const txt=block(h.sr).map(r=>val(r,h.c)).filter(Boolean).join(' ');if(txt)tg.forEach(p=>{if(!p[field])p[field]=txt;});});
    return {r:occ[0],heads};};
  const s6=colStage(6,'bloq'),s7=colStage(7,'disipar'),s8=colStage(8,'verif');
  /* etapa 9 y resto */
  const e9=etapa(9);L.desc=[];if(e9){const pc=hcol(e9.r,/PRECAUCI/i),tc=hcol(e9.r,/ATENCI/i);let cur=null;block(e9.r).forEach(r=>{const a=g(r,1);if(a){cur={accion:a,prec:[],aten:''};L.desc.push(cur);}if(!cur)return;const p=val(r,pc);if(p)cur.prec.push(p);const at=tc!=null?g(r,tc):'';if(at)cur.aten=cur.aten?cur.aten+' '+at:at;});}
  const fu=find(/^FUENTE DE ENERG/i);L.fuentes=[];if(fu){const uc=hcol(fu.r,/UBICACI/i),ac=hcol(fu.r,/ACCI[OÓ]N/i),vc=hcol(fu.r,/VERIFICAR/i);block(fu.r).forEach(r=>{const f=g(r,1);if(f)L.fuentes.push({fuente:f,k:enKey(f),ubic:val(r,uc),accion:val(r,ac),verif:val(r,vc)});});}
  const ev=find(/^EVENTOS QUE REQUIEREN/i);L.eventos={cols:[],filas:[]};if(ev){const cols=rowCells(ev.r).filter(([c])=>c>1);L.eventos.cols=cols.map(([c,v])=>({label:v,k:enKey(v)}));
    block(ev.r).forEach(r=>{const n=g(r,1);if(!n)return;L.eventos.filas.push({n,marks:cols.map(([c])=>{for(let k=c-1;k<=c+1;k++)if(/x|✓|si|sí/i.test(g(r,k)))return true;return false;})});});}
  const mv=(r,c)=>{const v=C[r+','+c];if(v!=null&&clean(v)!=='')return clean(v);const m=(X.merges||[]).find(q=>r>=q.r1&&r<=q.r2&&c>=q.c1&&c<=q.c2);return m?clean(C[m.r1+','+m.c1]):'';};
  const ex=find(/^Excepciones/i);L.excepciones=[];L.excCom=[];L.excJoin=[];if(ex)block(ex.r).forEach(r=>{const v=g(r,1);if(v&&!/^Ed$/i.test(v)){L.excepciones.push(v);let cm='',jn=false;for(let c=6;c<10&&!cm;c++){cm=mv(r,c);if(cm){const m=(X.merges||[]).find(q=>r>=q.r1&&r<=q.r2&&c>=q.c1&&c<=q.c2);jn=!!(m&&m.r1<r&&L.excepciones.length>1);}}L.excJoin.push(jn);L.excCom.push(cm);}});
  const ed=find(/^Ed$/);L.historial=[];if(ed){const dc=ed.c+1,mc=ed.c+2;for(let r=ed.r+1;r<=X.maxR;r++){const e=g(r,ed.c);if(!e)continue;L.historial.push({ed:e,fecha:excelDate(C[r+','+dc]),mod:g(r,mc)});}}
  /* fotos por posición */
  const sec=r=>{let best=null;secRows.forEach(x=>{if(x<=r)best=x;});return best;};
  const headAt=(st,sr,c)=>{if(!st)return null;const hs=st.heads.filter(h=>h.sr===sr);if(!hs.length)return null;let best=hs[0];hs.forEach(h=>{if(h.c<=c+1)best=h;});return best;};
  const used=X.imgs.filter(i=>!/flecha|arrow|logo/i.test(i.name));
  const byRow5=new Map();
  used.forEach(im=>{const s=sec(im.row);if(s==null)return;const lb=clean(C[s+','+1]);
    const into=(st,f)=>{const h=headAt(st,s,im.col);let tg=h?h.pts:null;if(!tg){const k=enKey(im.name);tg=k?ptsOf(k).slice(0,1):[];}tg.forEach(p=>p[f].push(im));};
    if(/^ETAPA\s*4/i.test(lb)){const it=L.equipo.find(q=>q.row===im.row)||L.equipo.filter(q=>q.row<=im.row).pop();if(it)it.imgs.push(im);}
    else if(/^ETAPA\s*5/i.test(lb)){const p=rowPt[im.row]||(enKey(im.name)?ptsOf(enKey(im.name))[0]:null);if(!p)return;if(mc5!=null&&im.col<mc5)p.imgElem.push(im);else{if(!byRow5.has(p))byRow5.set(p,[]);byRow5.get(p).push(im);}}
    else if(/^ETAPA\s*6/i.test(lb))into(s6,'bloqImg');
    else if(/^ETAPA\s*7/i.test(lb))into(s7,'disipImg');
    else if(/^ETAPA\s*8/i.test(lb))into(s8,'verifImg');});
  byRow5.forEach((a,p)=>{a.sort((x,y)=>x.col-y.col);p.antes=a[0]||null;p.despues=a.length>1?a[a.length-1]:null;});
  PTS.forEach(x=>{x.verifImg.sort((a,b)=>a.col-b.col);x.imgElem.sort((a,b)=>a.col-b.col);});
  L.E=PTS;L.equipo.forEach(q=>delete q.row);
  L.E.forEach(x=>{const nm=x.label||EN[x.k]?.n||x.k;if(!x.bloq)avisos.push(`${nm}: falta cómo bloquear (etapa 6).`);if(!x.verif)avisos.push(`${nm}: falta cómo verificar (etapa 8).`);if(!x.antes&&!x.imgElem.length)avisos.push(`${nm}: no hay fotos de separación (etapa 5).`);});
  L.avisos=avisos;return L;}
/* ---- subir: lee, sube fotos y guarda ---- */
const b64=u8=>{let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s);};

async function uploadXlsx(f,strict){const id=S.sel;if(!f||!id||!db){if(strict)S.xlsErr='La guía aún no está lista. Recarga e inténtalo de nuevo.';return;}if(!/\.xlsx$/i.test(f.name)){toast('Sube el procedimiento en formato .xlsx');return;}
  if(f.size>20*1024*1024){toast('El Excel pesa más de 20 MB. Reduce las fotos y vuelve a intentarlo.');return;}
  S.xlsBusy='Leyendo el Excel…';renderMain();renderSide();
  try{const buf=await f.arrayBuffer();const X=await readXlsx(buf);const L=parseLoto(X);
    if(!L.E.length)throw new Error('No he encontrado energías en la etapa 5. ¿Es la plantilla FC-SE de consignación?');
    const all=new Map();const reg=im=>{if(im&&!all.has(im.path))all.set(im.path,null);};
    L.equipo.forEach(q=>q.imgs.forEach(reg));L.E.forEach(x=>[...x.imgElem,x.antes,x.despues,...x.bloqImg,...x.disipImg,...x.verifImg].forEach(reg));
    let i=0;for(const p of all.keys()){i++;S.xlsBusy=`Subiendo fotos ${i} de ${all.size}…`;renderSide();
      if(!ASSETS)break;const bytes=await X.z.bytes(p);const ext=p.split('.').pop().toLowerCase();const type=ext==='png'?'image/png':ext==='gif'?'image/gif':'image/jpeg';
      try{const r=await ASSETS.upload(new Blob([bytes],{type}));all.set(p,'/_blob/'+r.id);}catch(e){all.set(p,null);}}
    L.imgPath={};const U=im=>{if(!im)return null;const u=all.get(im.path)||null;if(u)L.imgPath[u]=im.path;return u;};const UA=a=>[...new Set(a.map(U).filter(Boolean))];
    L.equipo.forEach(q=>q.imgs=UA(q.imgs));L.E.forEach(x=>{x.imgElem=UA(x.imgElem);x.antes=U(x.antes);x.despues=U(x.despues);x.bloqImg=UA(x.bloqImg);x.disipImg=UA(x.disipImg);x.verifImg=UA(x.verifImg);});
    if(!ASSETS)L.avisos.push('Las fotos no se han podido subir en esta vista.');
    S.xlsBusy='Guardando el Excel original…';renderSide();
    const xr=await ASSETS.upload(new Blob([new Uint8Array(buf)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const partes=1;
    await ensureFicha(id);const me=USER?await USER.id():null;
    L.excel={nombre:f.name,bytes:f.size,partes,blob:xr.id,t:new Date().toISOString(),u:me};
    const hist=[...(S.ficha.historial||[]),{u:me,t:L.excel.t,a:`Subió el procedimiento ${f.name}${L.edicion?' (edición '+L.edicion+')':''}`}].slice(-200);
    await db.doc('fichas/'+id).update({loto:L,historial:hist});S.view='loto';
    toast(L.avisos.length?`Procedimiento cargado con ${L.avisos.length} aviso(s). Revísalos a la derecha.`:'Procedimiento cargado');}
  catch(e){S.xlsErr=e&&e.message&&!/^[a-z_]+$/.test(e.message)?e.message:'No se pudo leer o guardar el Excel. Comprueba que tu usuario es administrador.';toast(S.xlsErr);}
  S.xlsBusy=false;renderMain();renderSide();}
async function downloadXlsx(){const L=S.ficha&&S.ficha.loto;if(!L||!L.excel||!dl)return;
  try{const u8=await claude.blobBytes(L.excel.blob);
    await dl.save({filename:L.excel.nombre||'Procedimiento_LOTO.xlsx',data:u8});}
  catch(e){if(!e||e.code!=='declined')toast('No se pudo descargar el Excel original');}}
/* ---- vista: matriz por energía ---- */
function enIco(k,sz=16,box=28){const en=EN[k]||{c:'#8A8F94',ink:'#fff',i:'<circle cx="12" cy="12" r="5" fill="currentColor"/>'};return `<span class="lico" style="width:${box}px;height:${box}px;background:${en.c};color:${en.ink}"><svg width="${sz}" height="${sz}" viewBox="0 0 24 24" aria-hidden="true">${en.i}</svg></span>`;}
function isrc(u){const L=S.ficha&&S.ficha.loto;const p=L&&L.imgPath&&L.imgPath[u];return p&&S.xv&&S.xv.imgs&&S.xv.imgs[p]||u;}
const lph=(u,alt,cls='')=>u&&okImg(u)?`<button type="button" class="lph ${cls}" data-lbox="${esc(isrc(u))}" aria-label="Ampliar foto: ${esc(alt)}"><img src="${esc(isrc(u))}" alt=""></button>`:'';
function isoPtFor(k){const A=allPts().filter(p=>p.tipo==='aislamiento');return A.find(p=>p.energia===k)||(k==='electrica'?A.find(p=>!p.energia||/seccionador|el[eé]ctric/i.test(p.nombre||'')):null)||(k==='neumatica'?A.find(p=>/aire|neum|v[aá]lvula/i.test(p.nombre||'')):null)||null;}
function viewLoto(){const L=S.ficha&&S.ficha.loto;
  if(!L)return `<div class="empty"><h3>Esta máquina aún no tiene procedimiento de consignación</h3><p>${S.canEdit?'Sube el Excel FC-SE de la máquina. La app lo lee y lo convierte en una matriz por energía con sus fotos.':'Todavía no se ha cargado el procedimiento de esta máquina.'}</p>${S.canEdit?`<button class="btn primary" type="button" data-a="xlsup" ${S.xlsBusy?'disabled':''}>${S.xlsBusy?esc(S.xlsBusy):'Subir Excel del procedimiento'}</button>`:''}</div>`;
  const ks=L.E;const en=L.energias||[];
  let h=`<div class="loto"><div class="lhead" style="display:flex;align-items:center;justify-content:space-between;gap:12px"><div><span class="kind">PROCEDIMIENTO DE CONSIGNACIÓN${L.edicion?' · EDICIÓN '+esc(L.edicion):''}${L.fecha?' · '+esc(L.fecha):''}</span><h3>${esc(L.titulo||'')}</h3></div><img src="recursos/logo-lockloto.png" alt="LockLoto" style="height:46px;width:auto;flex:none"></div>`;
  h+=`<div class="lfase"><span class="num" style="background:var(--accent)">1</span><h3>Antes de consignar</h3></div><div class="lband">
    <div class="lcard"><span class="kind">ENERGÍAS</span>${en.map(x=>x.presente?`<span class="lrow">${enIco(x.k)}<b>${esc(x.label)}</b>${x.valor?' · '+esc(x.valor):''}</span>`:`<span class="lrow off">${enIco(x.k,14,22)}${esc(x.label)}: no hay</span>`).join('')}</div>
    <div class="lcard"><span class="kind">AVISAR A</span><ul>${(L.avisar||[]).map(a=>`<li>${esc(a)}</li>`).join('')}</ul>${L.control?`<span class="sub">${esc(L.control)}</span>`:''}</div>
    <div class="lcard"><span class="kind">RIESGOS</span>${(L.riesgos||[]).map(r=>`<details><summary>${esc(r.n)}</summary><span class="sub">${esc(r.d)}</span></details>`).join('')}</div>
    <div class="lcard"><span class="kind">MATERIAL Y EPI</span>${(L.equipo||[]).map(q=>`<div><b>${esc(q.n)}</b><span class="sub">${esc(q.d)}</span>${q.imgs.length?`<span class="epis">${q.imgs.map(u=>okImg(u)?`<img src="${esc(isrc(u))}" alt="">`:'').join('')}</span>`:''}</div>`).join('')}</div></div>`;
  h+=`<div class="lfase"><span class="num" style="background:var(--navy)">2</span><h3>Consignación</h3></div>
  <div class="lmx"><table><thead><tr><th></th>${ks.map(x=>{const e=en.find(q=>q.k===x.k);const pt=isoPtFor(x.k);return `<th class="lcol" style="background:${(EN[x.k]||{}).c||'#8A8F94'};color:${(EN[x.k]||{}).ink||'#fff'}"><span class="lrow">${enIco(x.k,14,24).replace('class="lico"','class="lico inv"')}<b>${esc(x.label||(EN[x.k]||{}).n||x.k)}${e&&e.valor?' · '+esc(e.valor):''}</b></span>${pt?`<button type="button" class="lgo" data-gopt="${esc(pt.id)}">Ver ${esc(pt.codigo||'')} en la máquina</button>`:''}</th>`;}).join('')}</tr></thead><tbody>`;
  const row=(t,sub,f)=>`<tr><th class="lrh">${t}<small>${sub}</small></th>${ks.map(x=>`<td>${f(x)}</td>`).join('')}</tr>`;
  h+=row('5 · Separar','elemento y método',x=>`<div class="lcell">${x.imgElem.length?`<div class="lstack">${x.imgElem.map(u=>lph(u,x.elem,'sq')).join('')}</div>`:''}<div><b>${esc(x.elem||'—')}</b><br>${esc(x.metodo)}${x.antes||x.despues?`<div class="lab">${lph(x.antes,'Antes','sm')}${x.antes&&x.despues?'<span aria-hidden="true">→</span>':''}${lph(x.despues,'Después','sm')}</div>`:''}</div></div>`);
  h+=row('6 · Bloquear','candado y tarjeta',x=>`<div class="lcell">${x.bloqImg.length?`<div class="lstack">${x.bloqImg.map(u=>lph(u,'Bloqueo','sq')).join('')}</div>`:''}<div>${x.bloq?esc(x.bloq):'<span class="pendt">Sin indicar en el Excel</span>'}</div></div>`);
  h+=row('7 · Disipar','energía almacenada',x=>`<div class="lcell">${x.disipImg.length?`<div class="lstack">${x.disipImg.map(u=>lph(u,'Disipar','sq')).join('')}</div>`:''}<div>${x.disipar?esc(x.disipar):'<span class="pendt">El Excel no indica energía almacenada</span>'}</div></div>`);
  h+=row('8 · Verificar','energía cero',x=>`<div class="lcell">${x.verifImg.length?`<div class="lstack">${x.verifImg.map(u=>lph(u,'Verificar','sq')).join('')}</div>`:''}<div>${x.verif?esc(x.verif):'<span class="pendt">Sin indicar en el Excel</span>'}</div></div>`);
  h+=`</tbody></table></div>`;
  h+=`<div class="lstk">${ks.map(x=>{const e=en.find(q=>q.k===x.k);const pt=isoPtFor(x.k);const ph=(a,alt)=>a.filter(Boolean).map(u=>lph(u,alt,'st')).join('');
    const blk=(t,body,imgs)=>`<div class="lsb"><span class="kind">${t}</span>${body}${imgs?`<div class="lsph">${imgs}</div>`:''}</div>`;
    return `<section class="lsc"><header style="background:${(EN[x.k]||{}).c||'#8A8F94'};color:${(EN[x.k]||{}).ink||'#fff'}"><span class="lrow">${enIco(x.k,14,24).replace('class="lico"','class="lico inv"')}<b>${esc(x.label||(EN[x.k]||{}).n||x.k)}${e&&e.valor?' · '+esc(e.valor):''}</b></span>${pt?`<button type="button" class="lgo" data-gopt="${esc(pt.id)}">Ver ${esc(pt.codigo||'')} en la máquina</button>`:''}</header>
      ${blk('5 · Separar',`<b>${esc(x.elem||'—')}</b><div>${esc(x.metodo)}</div>`,ph([...x.imgElem,x.antes,x.despues],'Separar'))}
      ${blk('6 · Bloquear',x.bloq?esc(x.bloq):'<span class="pendt">Sin indicar en el Excel</span>',ph(x.bloqImg,'Bloqueo'))}
      ${blk('7 · Disipar',x.disipar?esc(x.disipar):'<span class="pendt">El Excel no indica energía almacenada</span>',ph(x.disipImg,'Disipar'))}
      ${blk('8 · Verificar',x.verif?esc(x.verif):'<span class="pendt">Sin indicar en el Excel</span>',ph(x.verifImg,'Verificar'))}</section>`;}).join('')}</div>`;
  h+=`<div class="lstop"><span aria-hidden="true">⛔</span><span><b>IMPORTANTE:</b> ${esc(L.importante)}</span></div>`;
  h+=`<div class="lfase"><span class="num" style="background:#1D8A5B">3</span><h3>Desconsignación</h3></div><ol class="ldesc">${(L.desc||[]).map(d=>`<li><b>${esc(d.accion)}</b>${d.prec.length?`<ul>${d.prec.map(p=>`<li>${esc(p)}</li>`).join('')}</ul>`:''}${d.aten?`<div class="note" style="margin-top:6px">${esc(d.aten)}</div>`:''}</li>`).join('')}</ol>`;
  const ex=L.excepciones||[];const sinEx=!ex.length||ex.every(v=>/sin excepci/i.test(v));
  h+=`<div class="lfase"><span class="num" style="background:#696158">S</span><h3>Servicios menores · operario de producción</h3></div>${sinEx?`<div class="lstop"><span aria-hidden="true">⛔</span><span><b>Sin excepciones.</b> En esta máquina no hay servicios menores: cualquier intervención con protecciones retiradas requiere consignar.</span></div>`:`<ul class="ldesc">${ex.map((v,i)=>`<li>${esc(v)}${(L.excCom||[])[i]&&!(L.excJoin||[])[i]?`<br><small>${esc(L.excCom[i])}</small>`:''}</li>`).join('')}</ul>`}`;
  h+=xvHTML();
  const xk=S.fichaId+'|'+(L.excel?L.excel.t:'');if(L.excel&&L.excel.partes&&(!S.xv||S.xv.key!==xk))setTimeout(loadXv,0);
  return h+'</div>';}
function lotoSide(){const L=S.ficha.loto;const x=L.excel||{};const ex=L.excepciones||[];const sinEx=!ex.length||ex.every(v=>/sin excepci/i.test(v));
  let h=`<span class="kind">DOCUMENTO OFICIAL</span><h3>Procedimiento LOTO</h3><dl class="facts">${L.registro?`<dt>Registro</dt><dd>${esc(L.registro)}</dd>`:''}<dt>Edición</dt><dd>${esc(L.edicion||'—')}${L.fecha?' · '+esc(L.fecha):''}</dd>${L.redactor?`<dt>Redacta</dt><dd>${esc(L.redactor)}</dd>`:''}${L.verificador?`<dt>Verifica</dt><dd>${esc(L.verificador)}</dd>`:''}${L.aprobador?`<dt>Aprueba</dt><dd>${esc(L.aprobador)}</dd>`:''}<dt>Archivo</dt><dd>${esc(x.nombre||'—')}</dd></dl>
    <div class="row2">${x.partes&&dl?`<button class="btn sm" type="button" data-a="xlsdown">Descargar Excel original</button>`:''}${S.canEdit?`<button class="btn sm" type="button" data-a="xlsup" ${S.xlsBusy?'disabled':''}>${S.xlsBusy?esc(S.xlsBusy):'Subir nueva edición'}</button>`:''}</div>`;
  if(S.canEdit&&L.avisos&&L.avisos.length)h+=`<div class="warn"><b>Avisos al leer el Excel:</b><ul style="margin:6px 0 0;padding-left:18px">${L.avisos.map(a=>`<li>${esc(a)}</li>`).join('')}</ul></div>`;
  const ev=L.eventos||{cols:[],filas:[]};
  if(ev.filas.length)h+=`<div class="sec2"><span class="kind">¿CUÁNDO HAY QUE CONSIGNAR?</span><div class="lwhen" style="grid-template-columns:minmax(0,1fr) repeat(${ev.cols.length},34px)"><span></span>${ev.cols.map(c=>`<span class="h" title="${esc(c.label)}">${c.k?enIco(c.k,12,20):esc(c.label.slice(0,4))}</span>`).join('')}${ev.filas.map(f=>`<span>${esc(f.n)}</span>${f.marks.map((m,i)=>`<span class="x ${m?'on':''}" ${m?`style="background:${(EN[ev.cols[i].k]||{}).c||'#8A8F94'};color:${(EN[ev.cols[i].k]||{}).ink||'#fff'}"`:''} aria-label="${m?'Sí':'No'}">${m?`<svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">${LOCKI}</svg>`:''}</span>`).join('')}`).join('')}</div></div>`;
  if((L.historial||[]).length)h+=`<details><summary class="kind" style="cursor:pointer">EDICIONES DEL DOCUMENTO (${L.historial.length})</summary><ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px">${L.historial.map(x=>`<li><b>Ed. ${esc(x.ed)}</b> · ${esc(x.fecha)} · ${esc(x.mod)}</li>`).join('')}</ul></details>`;
  return h;}
function renderSide(){if(!$('#side'))return;const n=S.nodes[S.sel];if(S.view==='loto'&&n&&isMachine(n)&&S.ficha&&S.ficha.loto&&!S.ptEdit){$('#side').innerHTML=lotoSide();return;}renderSideLink();}
function lboxHTML(){return S.lbox?`<div class="lbox" role="dialog" aria-modal="true" aria-label="Foto ampliada"><img src="${esc(S.lbox)}" alt=""><button class="btn" type="button" data-a="lboxclose">Cerrar</button></div>`:'';}
function showLbox(){let el=$('#lboxhost');if(!el){el=document.createElement('div');el.id='lboxhost';root.appendChild(el);}el.innerHTML=lboxHTML();}
on(document,'click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-lbox],[data-gopt],[data-a="xlsup"],[data-a="xlsdown"],[data-a="lboxclose"],.lbox');if(!t)return;
  if(t.dataset.lbox){S.lbox=t.dataset.lbox;showLbox();return;}
  if(t.dataset.a==='lboxclose'||t.classList.contains('lbox')){S.lbox=null;showLbox();return;}
  if(t.dataset.gopt){const p=ptById(t.dataset.gopt);if(p){goMaq(p);S.pt=p.id;S.cap=null;}renderMain();renderSide();return;}
  if(t.dataset.a==='xlsup'){$('#lotoxls').click();return;}
  if(t.dataset.a==='xlsdown'){downloadXlsx();}});
on(document,'keydown',ev=>{if(ev.key==='Escape'&&S.lbox){S.lbox=null;showLbox();}});
$('#lotoxls').addEventListener('change',ev=>{const f=ev.target.files[0];ev.target.value='';if(f)uploadXlsx(f);});
function imagesHTML(){let h=imagesHTMLBase();if(!h||!S.canEdit)return h;const L=S.ficha&&S.ficha.loto;
  const li=`<li><span class="st ${L?'ok':''}" aria-hidden="true">${L?'✓':''}</span><span class="ph xl" aria-hidden="true">XLSX</span><span class="lb"><b>Procedimiento LOTO (Excel)</b><span>${L?esc((L.excel&&L.excel.nombre)||'Subido'):'Pendiente'}</span></span><button class="btn sm ${L?'':'primary'}" type="button" data-a="xlsup" ${S.xlsBusy?'disabled':''}>${S.xlsBusy?'Subiendo…':L?'Cambiar':'Subir'}</button></li>`;
  return h.includes('</ul>')?h.replace(/<\/ul>(?![\s\S]*<\/ul>)/,li+'</ul>'):h;}

/* ================= VISOR DEL EXCEL ORIGINAL ================= */
S.xv=null;S.xvZoom='fit';
const IDX=['000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','000000','FFFFFF','FF0000','00FF00','0000FF','FFFF00','FF00FF','00FFFF','800000','008000','000080','808000','800080','008080','C0C0C0','808080','9999FF','993366','FFFFCC','CCFFFF','660066','FF8080','0066CC','CCCCFF','000080','FF00FF','FFFF00','00FFFF','800080','800000','008080','0000FF','00CCFF','CCFFFF','CCFFCC','FFFF99','99CCFF','FF99CC','CC99FF','FFCC99','3366FF','33CCCC','99CC00','FFCC00','FF9900','FF6600','666699','969696','003366','339966','003300','333300','993300','993366','333399','333333'];
function tintHex(hex,t){if(!t)return hex;const c=[0,2,4].map(i=>parseInt(hex.substr(i,2),16));const o=c.map(v=>t<0?v*(1+t):v+(255-v)*t);return o.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('').toUpperCase();}
function xColor(el,theme){if(!el)return null;const rgb=el.getAttribute('rgb'),ix=el.getAttribute('indexed'),th=el.getAttribute('theme'),t=+(el.getAttribute('tint')||0);let h=null;
  if(rgb)h=rgb.slice(-6);else if(ix!=null){const i=+ix;if(i>=64)return null;h=IDX[i];}else if(th!=null){h=theme[+th];}
  if(h&&!/^[0-9A-Fa-f]{6}$/.test(h))return null;
  return h?'#'+tintHex(h,t):null;}
async function readXlsxFull(buf){const X=await readXlsx(buf);const z=X.z;
  const th=await z.text('xl/theme/theme1.xml');let theme=['FFFFFF','000000','EEECE1','1F497D','4F81BD','C0504D','9BBB59','8064A2','4BACC6','F79646'];
  if(th){const d=xdoc(th);const cs=tags(d,'clrScheme')[0];if(cs){const g=n=>{const e=tags(cs,n)[0];if(!e)return null;const s=tags(e,'srgbClr')[0],y=tags(e,'sysClr')[0];return s?s.getAttribute('val'):y?y.getAttribute('lastClr'):null;};
    theme=[g('lt1'),g('dk1'),g('lt2'),g('dk2'),g('accent1'),g('accent2'),g('accent3'),g('accent4'),g('accent5'),g('accent6')].map((v,i)=>v||theme[i]);}}
  const sd=xdoc(await z.text('xl/styles.xml'));
  const fonts=tags(tags(sd,'fonts')[0]||sd,'font').map(f=>({b:!!tags(f,'b')[0],i:!!tags(f,'i')[0],u:!!tags(f,'u')[0],sz:+((tags(f,'sz')[0]||{getAttribute:()=>10}).getAttribute('val')),c:xColor(tags(f,'color')[0],theme)}));
  const fills=tags(tags(sd,'fills')[0]||sd,'fill').map(f=>{const p=tags(f,'patternFill')[0];if(!p||p.getAttribute('patternType')!=='solid')return null;return xColor(tags(p,'fgColor')[0],theme);});
  const bw={thin:1,hair:1,dotted:1,dashed:1,medium:2,mediumDashed:2,thick:3,double:3};
  const borders=tags(tags(sd,'borders')[0]||sd,'border').map(b=>{const o={};['left','right','top','bottom'].forEach(s=>{const e=[...b.children].find(x=>x.localName===s);const st=e&&e.getAttribute('style');if(st)o[s]=(bw[st]||1)+'px solid '+(xColor(tags(e,'color')[0],theme)||'#000');});return o;});
  const fmts={};tags(sd,'numFmt').forEach(n=>fmts[n.getAttribute('numFmtId')]=n.getAttribute('formatCode'));
  const xfs=tags(tags(sd,'cellXfs')[0]||sd,'xf').map(x=>{const a=tags(x,'alignment')[0];const nf=x.getAttribute('numFmtId');const code=fmts[nf]||'';
    return {font:fonts[+x.getAttribute('fontId')||0]||fonts[0],fill:fills[+x.getAttribute('fillId')||0],border:borders[+x.getAttribute('borderId')||0]||{},h:a&&a.getAttribute('horizontal'),v:a&&a.getAttribute('vertical'),wrap:a&&a.getAttribute('wrapText')==='1',date:(+nf>=14&&+nf<=22)||/[dy]/i.test(code.replace(/"[^"]*"/g,''))};});
  const wbx=xdoc(await z.text('xl/workbook.xml'));const sh=tags(wbx,'sheet')[0];const wrel=rels(xdoc(await z.text('xl/_rels/workbook.xml.rels')||'<x/>'));
  const shPath=resolvePath('xl/workbook.xml',wrel[sh.getAttribute('r:id')]||'worksheets/sheet1.xml');const sx=xdoc(await z.text(shPath));
  const fp=tags(sx,'sheetFormatPr')[0];const dW=+(fp&&fp.getAttribute('defaultColWidth')||9.14),dH=+(fp&&fp.getAttribute('defaultRowHeight')||15);
  const cw={},ch={},hidC={},hidR={};tags(sx,'col').forEach(c=>{for(let k=+c.getAttribute('min');k<=+c.getAttribute('max');k++){cw[k-1]=+c.getAttribute('width');if(c.getAttribute('hidden')==='1')hidC[k-1]=1;}});
  const cs={};tags(sx,'row').forEach(r=>{const i=+r.getAttribute('r')-1;if(r.getAttribute('ht'))ch[i]=+r.getAttribute('ht');if(r.getAttribute('hidden')==='1')hidR[i]=1;});
  tags(sx,'c').forEach(c=>{const m=/^([A-Z]+)(\d+)$/.exec(c.getAttribute('r'));if(m)cs[(+m[2]-1)+','+colN(m[1])]=+(c.getAttribute('s')||0);});
  const merges=tags(sx,'mergeCell').map(m=>{const [a,b]=m.getAttribute('ref').split(':');const p=s=>{const q=/^([A-Z]+)(\d+)$/.exec(s);return [+q[2]-1,colN(q[1])];};const A=p(a),B=p(b||a);return {r1:A[0],c1:A[1],r2:B[0],c2:B[1]};});
  const imgs=[];const srel=rels(xdoc(await z.text(resolvePath(shPath,'_rels/'+shPath.split('/').pop()+'.rels'))||'<x/>'));const drT=Object.values(srel).find(t=>/drawings\/drawing/.test(t));
  if(drT){const drPath=resolvePath(shPath,drT);const dx=xdoc(await z.text(drPath));const drel=rels(xdoc(await z.text(resolvePath(drPath,'_rels/'+drPath.split('/').pop()+'.rels'))||'<x/>'));
    const pos=e=>e?{c:+tags(e,'col')[0].textContent,co:+(tags(e,'colOff')[0]||{textContent:0}).textContent,r:+tags(e,'row')[0].textContent,ro:+(tags(e,'rowOff')[0]||{textContent:0}).textContent}:null;
    for(const a of tags(dx,'twoCellAnchor').concat(tags(dx,'oneCellAnchor'))){const pic=tags(a,'pic')[0];if(!pic)continue;const bl=tags(pic,'blip')[0];const emb=bl&&(bl.getAttribute('r:embed')||bl.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed'));if(!emb||!drel[emb])continue;
      const fr=pos(tags(a,'from')[0]),to=pos(tags(a,'to')[0]);const ext=tags(a,'ext')[0];imgs.push({fr,to,ext:ext?{cx:+ext.getAttribute('cx'),cy:+ext.getAttribute('cy')}:null,path:resolvePath(drPath,drel[emb])});}}
  return {...X,xfs,cs,cw,ch,dW,dH,hidC,hidR,merges,imgs2:imgs};}
async function sheetHTML(X){const px=w=>Math.round(w*7+5);
  let maxC=0,minC=99,maxR=X.maxR;Object.keys(X.cells).forEach(k=>{const [r,c]=k.split(',').map(Number);maxC=Math.max(maxC,c);minC=Math.min(minC,c);});
  X.merges.forEach(m=>{maxC=Math.max(maxC,m.c2);minC=Math.min(minC,m.c1);maxR=Math.max(maxR,m.r2);});X.imgs2.forEach(i=>{const t=i.to||i.fr;maxC=Math.max(maxC,t.c);maxR=Math.max(maxR,t.r);minC=Math.min(minC,i.fr.c);});
  const CX=[0],RY=[0];for(let c=0;c<=maxC+1;c++)CX.push(CX[c]+(c<minC||X.hidC[c]?0:px(X.cw[c]!=null?X.cw[c]:X.dW)));for(let r=0;r<=maxR+1;r++)RY.push(RY[r]+(X.hidR[r]?0:Math.round((X.ch[r]!=null?X.ch[r]:X.dH)*96/72)));
  const W=CX[maxC+1],H=RY[maxR+1];const cover={};const out=[];
  const box=(r1,c1,r2,c2,key)=>{const st=X.xfs[X.cs[key]||0]||X.xfs[0];const v=X.cells[key];const f=st.font||{};
    let txt=v==null?'':(typeof v==='number'&&st.date?excelDate(v).split('-').reverse().join('/'):String(v));
    const css=[`left:${CX[c1]}px`,`top:${RY[r1]}px`,`width:${CX[c2+1]-CX[c1]}px`,`height:${RY[r2+1]-RY[r1]}px`];
    if(st.fill)css.push('background:'+st.fill);Object.entries(st.border).forEach(([s,b])=>css.push(`border-${s}:${b}`));
    if(f.sz)css.push(`font-size:${(f.sz*96/72).toFixed(1)}px`);if(f.b)css.push('font-weight:700');if(f.i)css.push('font-style:italic');if(f.u)css.push('text-decoration:underline');if(f.c)css.push('color:'+f.c);
    const h=st.h||(typeof v==='number'?'right':'left');css.push('justify-content:'+({center:'center',centerContinuous:'center',right:'flex-end'}[h]||'flex-start'),'text-align:'+({center:'center',centerContinuous:'center',right:'right'}[h]||'left'));
    css.push('align-items:'+({top:'flex-start',center:'center'}[st.v]||'flex-end'));if(st.wrap||r2>r1||c2>c1)css.push('white-space:pre-wrap');else css.push('white-space:pre');
    return `<div class="xc${r2>r1||c2>c1?' xm':''}" style="${css.join(';')}">${txt?`<span>${esc(txt)}</span>`:''}</div>`;};
  X.merges.forEach(m=>{for(let r=m.r1;r<=m.r2;r++)for(let c=m.c1;c<=m.c2;c++)cover[r+','+c]=1;out.push(box(m.r1,m.c1,m.r2,m.c2,m.r1+','+m.c1));});
  const keys=new Set([...Object.keys(X.cells),...Object.keys(X.cs)]);keys.forEach(k=>{if(cover[k])return;const [r,c]=k.split(',').map(Number);if(c<minC||c>maxC||r>maxR)return;const st=X.xfs[X.cs[k]||0];if(X.cells[k]==null&&!(st&&(st.fill||Object.keys(st.border).length)))return;out.push(box(r,c,r,c,k));});
  const urls={};for(const im of X.imgs2){if(!urls[im.path]){const b=await X.z.bytes(im.path);const ext=im.path.split('.').pop().toLowerCase();urls[im.path]=`data:${ext==='png'?'image/png':ext==='gif'?'image/gif':'image/jpeg'};base64,${b64(b)}`;}
    const x1=CX[im.fr.c]+im.fr.co/9525,y1=RY[im.fr.r]+im.fr.ro/9525;let x2,y2;if(im.to){x2=CX[im.to.c]+im.to.co/9525;y2=RY[im.to.r]+im.to.ro/9525;}else if(im.ext){x2=x1+im.ext.cx/9525;y2=y1+im.ext.cy/9525;}else continue;
    out.push(`<img class="xi" src="${urls[im.path]}" alt="" style="left:${x1.toFixed(1)}px;top:${y1.toFixed(1)}px;width:${Math.max(1,x2-x1).toFixed(1)}px;height:${Math.max(1,y2-y1).toFixed(1)}px">`);}
  return {W,H,imgs:urls,html:`<div class="xsheet" style="width:${W}px;height:${H}px">${out.join('')}</div>`};}
async function loadXv(){const L=S.ficha&&S.ficha.loto;const key=S.fichaId+'|'+(L&&L.excel?L.excel.t:'');if(S.xv&&S.xv.key===key&&!S.xv.err)return;
  S.xv={key,busy:true};
  try{const u8=await claude.blobBytes(L.excel.blob);
    const X=await readXlsxFull(u8.buffer);const r=await sheetHTML(X);if(S.xv.key!==key)return;S.xv={key,...r};}
  catch(e){if(S.xv.key===key)S.xv={key,err:true};}
  if(S.view==='loto'&&S.fichaId&&key.startsWith(S.fichaId+'|'))renderMain();}
function xvHTML(){const L=S.ficha.loto;const x=L.excel||{};
  let h=`<details class="xvwrap" open><summary><span class="lfase" style="margin:0"><span class="num" style="background:#1D6F42">X</span><h3>Documento oficial · Excel</h3></span><span class="sub">${esc(x.nombre||'')}${L.edicion?' · edición '+esc(L.edicion):''}</span></summary>`;
  if(!x.partes)return h+`<p class="pend" style="margin:8px 0 0">El Excel original aún no está guardado en la app.${S.canEdit?' Súbelo con «Subir nueva edición».':''}</p></details>`;
  h+=`<div class="row2" style="margin:8px 0"><button class="btn primary sm" type="button" data-xvfull ${S.xv&&S.xv.html?'':'disabled'}>Ampliar a pantalla completa</button>${dl?`<button class="btn sm" type="button" data-a="xlsdown">Descargar Excel original</button>`:''}</div>`;
  if(!S.xv||S.xv.busy)h+=`<div class="skel">Abriendo el Excel…</div>`;else if(S.xv.err)h+=`<p class="err">No se pudo abrir el Excel guardado. Prueba a descargarlo.</p>`;
  else h+=`<button type="button" class="xbox" data-xvfull data-w="${S.xv.W}" data-h="${S.xv.H}" aria-label="Ampliar el Excel a pantalla completa">${S.xv.html}</button><p class="hint3" style="margin:6px 0 0">Toca la hoja para abrirla a pantalla completa y ampliarla con dos dedos. Es de solo lectura: para cambiarla, edita el Excel y sube una nueva edición.</p>`;
  return h+'</details>';}
function fitXv(){const b=root.querySelector('.xbox');if(!b)return;const s=b.querySelector('.xsheet');if(!s)return;const W=+b.dataset.w,H=+b.dataset.h;
  const z=Math.min(1.4,(b.clientWidth-2)/W);s.style.transform=`scale(${z})`;s.style.transformOrigin='0 0';b.style.height=Math.ceil(H*z+2)+'px';}
const RO=new ResizeObserver(()=>fitXv());RO.observe(root);
on(document,'click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-xz]');if(!t)return;S.xvZoom=t.dataset.xz;renderMain();});

/* ================= VISOR AMPLIABLE (pellizco) Y TAMAÑO DE LETRA ================= */
const ZV={s:1,x:0,y:0,fit:1,w:1,h:1,p:new Map(),last:null,tap:0};
function zvApply(){const c=$('#zvc');if(c)c.style.transform=`translate(${ZV.x}px,${ZV.y}px) scale(${ZV.s})`;const z=$('#zvpct');if(z)z.textContent=Math.round(ZV.s/ZV.fit*100)+'%';}
function zvFit(){const st=$('#zvst');if(!st)return;const W=st.clientWidth,H=st.clientHeight;ZV.fit=Math.min(W/ZV.w,H/ZV.h);ZV.s=ZV.fit;ZV.x=(W-ZV.w*ZV.s)/2;ZV.y=Math.max(0,(H-ZV.h*ZV.s)/2);if(ZV.w*ZV.s<W&&ZV.h/ZV.w>H/W){ZV.y=0;}zvApply();}
function zvZoom(f,cx,cy){const st=$('#zvst');if(!st)return;const r=st.getBoundingClientRect();if(cx==null){cx=r.left+r.width/2;cy=r.top+r.height/2;}
  const ns=Math.max(ZV.fit*0.6,Math.min(ZV.fit*12,ZV.s*f));const k=ns/ZV.s;const px=cx-r.left,py=cy-r.top;ZV.x=px-(px-ZV.x)*k;ZV.y=py-(py-ZV.y)*k;ZV.s=ns;zvApply();}
function openZV(inner,w,h,title){let el=$('#zv');if(!el){el=document.createElement('div');el.id='zv';root.appendChild(el);}
  ZV.w=Math.max(1,w);ZV.h=Math.max(1,h);ZV.p.clear();
  el.innerHTML=`<div class="zvbar"><b>${esc(title||'')}</b><span class="zvtools"><button class="btn sm" type="button" data-zv="out" aria-label="Alejar">−</button><span id="zvpct" class="zvpct">100%</span><button class="btn sm" type="button" data-zv="in" aria-label="Acercar">+</button><button class="btn sm" type="button" data-zv="fit">Ajustar</button><button class="btn primary sm" type="button" data-zv="close">Cerrar</button></span></div>
    <div class="zvst" id="zvst"><div class="zvc" id="zvc" style="width:${ZV.w}px;height:${ZV.h}px">${inner}</div></div><p class="zvhint">Pellizca con dos dedos para ampliar · arrastra para moverte · doble toque para acercar</p>`;
  el.hidden=false;document.documentElement.classList.add('zvopen');requestAnimationFrame(zvFit);
  const st=$('#zvst');
  st.addEventListener('pointerdown',e=>{st.setPointerCapture(e.pointerId);ZV.p.set(e.pointerId,{x:e.clientX,y:e.clientY});ZV.last=null;
    if(ZV.p.size===1){const now=Date.now();if(now-ZV.tap<300){ZV.s>ZV.fit*1.3?zvFit():zvZoom(2.5,e.clientX,e.clientY);ZV.tap=0;}else ZV.tap=now;}});
  st.addEventListener('pointermove',e=>{if(!ZV.p.has(e.pointerId))return;const prev=ZV.p.get(e.pointerId);ZV.p.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(ZV.p.size===1){ZV.x+=e.clientX-prev.x;ZV.y+=e.clientY-prev.y;zvApply();}
    else if(ZV.p.size>=2){const [a,b]=[...ZV.p.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if(ZV.last){zvZoom(d/ZV.last.d,mx,my);ZV.x+=mx-ZV.last.mx;ZV.y+=my-ZV.last.my;zvApply();}ZV.last={d,mx,my};}});
  const up=e=>{ZV.p.delete(e.pointerId);ZV.last=null;};st.addEventListener('pointerup',up);st.addEventListener('pointercancel',up);
  st.addEventListener('wheel',e=>{e.preventDefault();zvZoom(e.deltaY<0?1.15:1/1.15,e.clientX,e.clientY);},{passive:false});
  ['gesturestart','gesturechange'].forEach(t=>st.addEventListener(t,e=>e.preventDefault()));
  const cb=el.querySelector('[data-zv="close"]');if(cb)cb.focus();}
function closeZV(){const el=$('#zv');if(el){el.hidden=true;el.innerHTML='';}document.documentElement.classList.remove('zvopen');}
on(document,'click',ev=>{const t=ev.target.closest&&ev.target.closest('[data-zv],[data-lbox],[data-zoomstage],[data-xvfull]');if(!t)return;
  if(t.dataset.zv){ev.preventDefault();const a=t.dataset.zv;if(a==='close')closeZV();else if(a==='in')zvZoom(1.4);else if(a==='out')zvZoom(1/1.4);else zvFit();return;}
  if(t.dataset.lbox!=null){ev.preventDefault();ev.stopImmediatePropagation();const u=t.dataset.lbox;const im=new Image();im.onload=()=>openZV(`<img src="${esc(u)}" alt="" style="width:100%;height:100%;display:block" draggable="false">`,im.naturalWidth,im.naturalHeight,'Foto');im.onerror=()=>toast('No se pudo abrir la foto');im.src=u;return;}
  if(t.dataset.xvfull!=null){ev.preventDefault();if(S.xv&&S.xv.html)openZV(S.xv.html,S.xv.W,S.xv.H,'Excel oficial · '+((S.ficha&&S.ficha.loto&&S.ficha.loto.excel&&S.ficha.loto.excel.nombre)||''));return;}
  if(t.dataset.zoomstage){ev.preventDefault();const src=t.dataset.zoomstage==='dib'?$('#dib'):$('#cuadrostage');if(!src)return;const r=src.getBoundingClientRect();
    const clone=src.cloneNode(true);clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));clone.querySelectorAll('button').forEach(b=>{b.setAttribute('tabindex','-1');b.removeAttribute('data-pt');b.removeAttribute('data-cap');});
    clone.style.width=r.width+'px';clone.style.margin='0';openZV(clone.outerHTML,r.width,r.height,t.dataset.zoomstage==='dib'?'Máquina':'Cuadro eléctrico');}},true);
on(document,'keydown',ev=>{if(ev.key==='Escape'&&$('#zv')&&!$('#zv').hidden)closeZV();});
addEventListener('resize',()=>{if($('#zv')&&!$('#zv').hidden)zvFit();});
/* tamaño de letra de la app */
const FZ=[0.9,1,1.15,1.3];let fzi=1;try{const v=+localStorage.getItem('loto-fz');if(FZ.includes(v))fzi=FZ.indexOf(v);}catch(e){}
function applyFz(){const g=$('#grid');if(g)g.style.zoom=FZ[fzi]===1?'':FZ[fzi];const l=$('#fzlbl');if(l)l.textContent=Math.round(FZ[fzi]*100)+'%';try{localStorage.setItem('loto-fz',FZ[fzi]);}catch(e){}if(S.view==='loto')fitXv();}
(()=>{const st=$('#status');if(!st)return;const d=document.createElement('div');d.className='fz';d.setAttribute('role','group');d.setAttribute('aria-label','Tamaño de la letra');
  d.innerHTML=`<button type="button" data-fz="-1" aria-label="Letra más pequeña">A−</button><span id="fzlbl">100%</span><button type="button" data-fz="1" aria-label="Letra más grande">A+</button>`;st.parentNode.insertBefore(d,st);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-fz]');if(!b)return;fzi=Math.max(0,Math.min(FZ.length-1,fzi+ +b.dataset.fz));applyFz();});applyFz();})();

/* respaldo: si una foto /_blob/ no carga (visto en iPhone), se pide con fetch y se pone como data: */
const BFIX=new Map();
on(document,'error',ev=>{const im=ev.target;if(!(im instanceof HTMLImageElement))return;const src=im.getAttribute('src')||'';return;im.dataset.fix='1';
  let pr=BFIX.get(src);if(!pr){pr=fetch(src,{credentials:'include'}).then(r=>{if(!r.ok)throw 0;return r.blob();}).then(b=>new Promise((ok,ko)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=ko;fr.readAsDataURL(b);}));BFIX.set(src,pr);}
  pr.then(d=>{im.src=d;}).catch(()=>{});},true);
/* ===== copia de las imágenes en la base de datos (el iPhone no abre /_blob/) ===== */
const IMGC=new Map();
function imgData(u){const id=String(u).split('/').pop();if(IMGC.has(id))return IMGC.get(id);
  const pr=(async()=>await claude.blobUrl(id))().catch(()=>null);
  IMGC.set(id,pr);pr.then(d=>{IMGC.set(id,d);if(d)swapAll(id,d);});return pr;}
function swapAll(id,d){root.querySelectorAll(`img[src="/_blob/${id}"],image[href="/_blob/${id}"]`).forEach(e=>e.tagName.toLowerCase()==='img'?e.setAttribute('src',d):e.setAttribute('href',d));}
function swapIn(root){if(!root.querySelectorAll)return;root.querySelectorAll('img[src^="/_blob/"],image[href^="/_blob/"]').forEach(e=>{const u=e.getAttribute('src')||e.getAttribute('href');const id=u.split('/').pop();const c=IMGC.get(id);
  if(typeof c==='string'){e.tagName.toLowerCase()==='img'?e.setAttribute('src',c):e.setAttribute('href',c);}else if(c===undefined)imgData(u);});}
const MO=new MutationObserver(ms=>{for(const m of ms){if(m.type==='childList')m.addedNodes.forEach(n=>{if(n.nodeType===1){swapIn(n.parentNode||n);}});else if(m.type==='attributes')swapIn(m.target.parentNode||m.target);}});MO.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['src','href']});
async function saveImgCopy(file,id){}

/* ================= BOOT ================= */
(async()=>{
  try{dl=await claude.use('downloads');}catch(e){dl=null;}
  try{const u=await claude.use('user');USER=u;S.canEdit=u?await u.canEdit():false;}catch(e){S.canEdit=false;}
  if(S.canEdit){try{ASSETS=await claude.use('assets');}catch(e){ASSETS=null;}try{AI=await claude.use('ai');}catch(e){AI=null;}}
  try{db=await claude.use('db');}catch(e){db=null;}
  if(!db){$('#status').textContent='Sin acceso';const e=claude.err();$('#tree').innerHTML='<div class="skel">'+(e==='inactive'?'Tu cuenta no está activada.':'No se pueden cargar los datos. Comprueba que se ha ejecutado migracion_v6.sql en Supabase.')+'</div>';renderTreeTools();return;}
  db.collection('nodos').limit(1000).onSnapshot(snap=>{if(!$('#status'))return;const nn={};snap.docs.forEach(d=>{const v=d.data();if(v)nn[d.id]={id:d.id,...v};});S.nodes=nn;index();
    const m=Object.values(nn).filter(isMachine).length,f=Object.values(nn).filter(n=>n.ficha).length;
    $('#status').textContent=`${m} máquinas · ${f} con imágenes`;
    if(S.sel&&!nn[S.sel]){S.sel=null;}
    if(!deepDone&&opts.code){deepDone=true;const ks=Object.keys(nn),k=(opts.maqId&&ks.find(i=>nn[i].maquinaId===opts.maqId))||ks.find(i=>nn[i].tipo==='maquina'&&String(nn[i].codigo)===opts.code)||ks.find(i=>i===opts.code||String(nn[i].codigo)===opts.code);if(k){let p=nn[k].padre;while(p&&nn[p]){S.open.add(p);p=nn[p].padre;}selectNode(k);if(opts.view)S.view=opts.view;}}
    renderTree();renderMain();renderSide();resolveReady();
  },err=>{resolveReady();$('#status').textContent='No se pudo cargar el árbol';$('#tree').innerHTML='<div class="skel">No se pudo cargar el árbol. Recarga la página.</div>';});
})();
renderTreeTools();

  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  return {
    ready: readyP,
    busy: () => S.xlsBusy || '',
    select(code, maqId) { const ks = Object.keys(S.nodes), k = (maqId && ks.find(i => S.nodes[i].maquinaId === maqId)) || ks.find(i => S.nodes[i].tipo === 'maquina' && String(S.nodes[i].codigo) === code) || ks.find(i => i === code || String(S.nodes[i].codigo) === code); if (k) { let p = S.nodes[k].padre; while (p && S.nodes[p]) { S.open.add(p); p = S.nodes[p].padre; } selectNode(k); } return k||false; },
    async importXlsx(bytes, name) { S.xlsErr = ''; await uploadXlsx(new File([bytes], name || 'FC-SE.xlsx', {type:XLSX_MIME}), true); if (S.xlsErr) throw new Error(S.xlsErr); },
    destroy() { L.forEach(f => f()); try { RO.disconnect(); MO.disconnect(); } catch (e) {} document.documentElement.classList.remove('zvopen'); root.innerHTML = ''; }
  };
}
