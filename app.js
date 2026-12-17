(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons = {
 box:'<path d="M3 7 12 2l9 5v10l-9 5-9-5zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
 scan:'<path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M3 12h18"/>',
 plus:'<path d="M12 5v14M5 12h14"/>', x:'<path d="m6 6 12 12M18 6 6 18"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
 upload:'<path d="M12 16V4m-4 4 4-4 4 4M3 16v4h18v-4"/>',download:'<path d="M12 4v12m-4-4 4 4 4-4M3 16v4h18v-4"/>',
 chart:'<path d="M3 3v18h18M8 16v-4m5 4V8m5 8V5"/>', alert:'<path d="M12 3 2.8 20h18.4zM12 9v4m0 3h.01"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 5 9 5 9-5"/>', coin:'<circle cx="12" cy="12" r="9"/><path d="M15 8h-4a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9m3-10v2m0 8v2"/>',
 swap:'<path d="M4 8h15m-4-4 4 4-4 4m5 4H5m4-4-4 4 4 4"/>',edit:'<path d="m14 5 5 5m-2-7 4 4L9 19l-5 1 1-5z"/>',qr:'<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h3v3h3m-6 3h3m3-6v1m0 4v1"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const key = 'stockpilot:inventory:v1', size=12, limit=10000;
const integer = new Intl.NumberFormat('fr-MA');
const currency = new Intl.NumberFormat('fr-MA',{style:'currency',currency:'MAD',minimumFractionDigits:2,maximumFractionDigits:2});
const stamp = new Intl.DateTimeFormat('fr-MA',{dateStyle:'short',timeStyle:'short'});
const number = n => integer.format(n);
const money = cents => {const n=BigInt(cents);return currency.formatToParts(n/100n).map(p=>p.type==='fraction'?String(n%100n).padStart(2,'0'):p.value).join('');};
const canonical = s => String(s).trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const id = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const levels = {ok:'En stock',low:'Stock bas',out:'Rupture'};
const level = p => p.quantity===0?'out':p.quantity<=p.threshold?'low':'ok';
const badge = p => `<span class="badge ${level(p)}">${levels[level(p)]}</span>`;
const demo = () => {
 const products = [
 ['CBL-001','Câble USB-C tressé','Accessoires',46,12,7900,'618100001001'],
 ['HUB-004','Hub USB-C 6 ports','Électronique',3,8,27900,'618100001004'],
 ['PCH-002','Pochette ordinateur 14 pouces','Accessoires',19,6,12900,'618100001002'],
 ['SUP-005','Support réglable pour PC','Bureau',7,7,19500,'618100001005'],
 ['SOU-003','Souris sans fil','Électronique',0,5,13900,'618100001003'],
 ['CAR-006','Carnet A5 quadrillé','Papeterie',62,12,3500,'618100001006'],
 ['TAP-007','Tapis de souris en feutre','Bureau',22,8,5900,'618100001007'],
 ['ORG-008','Organiseur de câbles','Accessoires',12,5,4900,'618100001008']
 ].map(([sku,name,category,quantity,threshold,price,barcode])=>({id:id(),sku,name,category,quantity,threshold,price,barcode,example:true}));
 return {version:1,products,movements:[]};
};
const safeText = (raw, max, label) => {const value=String(raw??'').trim();if(!value||value.length>max||/[\u0000-\u001f\u007f]/.test(value)) throw Error(`${label} : 1 à ${max} caractères, sans saut de ligne.`);return value;};
const code = (raw, label, optional=false) => {const value=String(raw??'').trim(); if(optional&&!value)return ''; if(!/^[!-~][ -~]{0,39}$/.test(value))throw Error(`${label} : 1 à 40 caractères ASCII imprimables (sans accents).`);return value;};
function whole(raw,label,max=999999){if(!/^\d+$/.test(String(raw??'').trim()))throw Error(`${label} : saisissez un entier positif ou zéro.`);const n=Number(raw);if(!Number.isSafeInteger(n)||n>max)throw Error(`${label} : le maximum est ${number(max)}.`);return n;}
function cents(raw){const v=String(raw??'').trim().replace(',','.');if(!/^\d+(\.\d{1,2})?$/.test(v))throw Error('Prix : saisissez un montant avec au plus deux décimales.');const [a,b='']=v.split('.');return whole(a,'Prix',999999)*100+Number(b.padEnd(2,'0'));}
function parseProduct(raw,pid){return {id:pid,name:safeText(raw.name,88,'Nom'),sku:code(raw.sku,'Référence'),category:safeText(raw.category,48,'Catégorie'),quantity:whole(raw.quantity,'Quantité'),threshold:whole(raw.threshold,'Seuil'),price:cents(raw.price),barcode:code(raw.barcode,'Code-barres',true)};}
function poolFor(products){const aliases=new Map();for(const p of products){for(const a of [p.sku,p.barcode]){if(!a)continue;const k=canonical(a);if(aliases.has(k)&&aliases.get(k)!==p.id)throw Error(`Le code « ${a} » est déjà utilisé par un autre produit.`);aliases.set(k,p.id);}}return aliases;}
function record(p,delta,reason){return {id:id(),sku:p.sku,name:p.name,delta,reason,at:new Date().toISOString()};}
function validateState(s){
 if(s?.version!==1||!Array.isArray(s.products)||!Array.isArray(s.movements)||s.products.length>limit||s.movements.length>500||new Set(s.products.map(p=>p.id)).size!==s.products.length)throw Error('format');
 for(const p of s.products){if(!p?.id||!Number.isInteger(p.price)||p.price<0||p.price>99999999)throw Error('format');parseProduct({...p,price:(p.price/100).toFixed(2)},p.id);}
 poolFor(s.products);
 for(const m of s.movements){safeText(m.name,88,'Nom');code(m.sku,'Référence');safeText(m.reason,100,'Motif');if(!Number.isInteger(m.delta)||!Number.isFinite(Date.parse(m.at)))throw Error('format');}
 return s;
}
let data, lastRaw, blocked=false;
function read(){try{lastRaw=localStorage.getItem(key);data=lastRaw===null?demo():validateState(JSON.parse(lastRaw));blocked=false;$('storage-error').hidden=true;}catch{blocked=true;data??={version:1,products:[],movements:[]};$('storage-error').textContent='Le stockage de ce navigateur est bloqué ou illisible. Les modifications ne seront pas enregistrées. Aucune donnée existante n’est écrasée.';$('storage-error').hidden=false;}}
read();
let view=1, historyAll=false, clock, reader=null, scanSession=0;
const toast = text => {clearTimeout(clock);$('toast').textContent=text;$('toast').hidden=false;clock=setTimeout(()=>{$('toast').hidden=true;},4300);};
function save(products,movements=[]){
 if(blocked)throw Error('Stockage indisponible. Les modifications n’ont pas été enregistrées.');
 if(products.length>limit)throw Error(`Le catalogue ne peut pas dépasser ${number(limit)} produits.`);
 poolFor(products);
 const next={version:1,products,movements:[...movements,...data.movements].slice(0,500)};
 try{if(localStorage.getItem(key)!==lastRaw){read();render();throw Error('Le catalogue a changé dans un autre onglet. Fermez cette fenêtre et recommencez.');}const raw=JSON.stringify(next);localStorage.setItem(key,raw);lastRaw=raw;}
 catch(e){if(e.name==='QuotaExceededError')throw Error('Plus de place dans le stockage local. Exportez vos données avant de libérer de l’espace.');throw e;}
 data=next;render();
}
function groups(){const map=new Map(); for(const p of data.products){const k=canonical(p.category);const g=map.get(k)||{label:p.category,units:0};g.units+=p.quantity;map.set(k,g);}return map;}
function render(){
 const products=data.products, units=products.reduce((n,p)=>n+p.quantity,0), value=products.reduce((n,p)=>n+BigInt(p.quantity)*BigInt(p.price),0n);
 const alerts=products.filter(p=>level(p)!=='ok').sort((a,b)=>a.quantity-b.quantity||a.name.localeCompare(b.name,'fr'));
 const groupsMap=groups(), cats=[...groupsMap].sort((a,b)=>a[1].label.localeCompare(b[1].label,'fr'));
 $('stats').innerHTML=[['Produits',number(products.length),`${number(cats.length)} catégorie(s)`,'box'],['Unités en stock',number(units),'Toutes catégories','layers'],['Valeur du stock',money(value),'Quantité × prix unitaire','coin'],['Alertes',number(alerts.length),`${number(alerts.filter(p=>p.quantity===0).length)} en rupture`,'alert']].map(([label,val,note,symbol])=>`<article class="stat"><div class="stat-top">${label}<span class="square ${symbol==='alert'?'amber':''}">${icon(symbol)}</span></div><p class="metric">${val}</p><small>${note}</small></article>`).join('');
 const ordered=[...cats.map(x=>x[1])].sort((a,b)=>b.units-a.units);const shown=ordered.slice(0,4);if(ordered.length>4)shown.push({label:'Autres catégories',units:ordered.slice(4).reduce((n,c)=>n+c.units,0)});
 const max=Math.max(1,...shown.map(c=>c.units));
 $('allocation').innerHTML=shown.length?`<div class="bars">${shown.map(c=>`<div class="bar"><span class="bar-name" title="${esc(c.label)}">${esc(c.label)}</span><span class="bar-bg" aria-hidden="true"><i class="bar-fill" style="width:${(100*c.units/max).toFixed(2)}%"></i></span><strong aria-label="${number(c.units)} unités">${number(c.units)}</strong></div>`).join('')}</div>`:'<p class="empty">Aucun stock à répartir.</p>';
 $('alerts').innerHTML=alerts.length?`<div class="alert-list">${alerts.slice(0,3).map(p=>`<button class="alert-item" data-action="move" data-id="${esc(p.id)}"><strong>${esc(p.name)}</strong>${badge(p)}</button>`).join('')}</div>${alerts.length>3?'<button type="button" class="all-link" id="all-alerts">Afficher les alertes dans l’inventaire</button>':''}`:'<p class="empty">Aucun produit au seuil d’alerte ou en rupture.</p>';
 const prior=$('category').value;
 $('category').innerHTML='<option value="">Toutes les catégories</option>'+cats.map(([k,g])=>`<option value="${esc(k)}">${esc(g.label)}</option>`).join('');
 if(groupsMap.has(prior))$('category').value=prior;
 $('total-count').textContent=number(products.length);
 $('blank').hidden=blocked||!products.some(p=>p.example===true);
 renderCatalogue();renderHistory();
}
function renderCatalogue(){
 const q=canonical($('search').value), cat=$('category').value, status=$('status').value, sort=$('sort').value;
 const matches=data.products.filter(p=>(!q||[p.name,p.sku,p.barcode,p.category].some(v=>canonical(v).includes(q)))&&(!cat||cat===canonical(p.category))&&(status==='all'||status===level(p)||(status==='low'&&level(p)==='out')));
 matches.sort((a,b)=>(sort==='quantity'?a.quantity-b.quantity:sort==='value'?b.price*b.quantity-a.price*a.quantity:0)||a.name.localeCompare(b.name,'fr',{sensitivity:'base'}));
 const pages=Math.max(1,Math.ceil(matches.length/size));view=Math.min(view,pages); const start=(view-1)*size;
 const rows=matches.slice(start,start+size);
 $('results').innerHTML=rows.length?`<div class="table-labels" aria-hidden="true"><span>Produit</span><span>Catégorie</span><span>Quantité</span><span>Prix unit.</span><span>Niveau</span><span>Actions</span></div>${rows.map(p=>`<article class="product" aria-label="${esc(p.name)}"><div class="prod-name"><span class="square">${icon('box')}</span><div><strong>${esc(p.name)}</strong><span class="sku">${esc(p.sku)}${p.barcode?` • ${esc(p.barcode)}`:''}</span></div></div><div class="cell"><small>Catégorie</small>${esc(p.category)}</div><div class="cell qty"><small>Quantité</small>${number(p.quantity)} <span class="muted" title="Seuil d’alerte">/ ${number(p.threshold)}</span></div><div class="cell price"><small>Prix unitaire</small>${money(p.price)}</div><div class="cell"><small>Niveau</small>${badge(p)}</div><div class="row-actions">${[['move','swap','Mouvement'],['labels','qr','Étiquettes'],['edit','edit','Modifier']].map(([action,i,title])=>`<button type="button" class="icon-button" data-action="${action}" data-id="${esc(p.id)}" title="${title}" aria-label="${title} : ${esc(p.name)}">${icon(i)}</button>`).join('')}</div></article>`).join('')}`:`<p class="empty">${data.products.length?'Aucun produit ne correspond à ces filtres.':'Ajoutez votre premier produit ou importez un fichier CSV.'}</p>`;
 $('result-count').innerHTML=`<span>${rows.length?`${number(start+1)} à ${number(start+rows.length)} sur ${number(matches.length)} produit(s)`:'0 produit'}</span>${pages>1?`<span class="pagination"><button class="btn" data-page="-1" ${view===1?'disabled':''} aria-label="Page précédente">‹</button><span>${view} / ${pages}</span><button class="btn" data-page="1" ${view===pages?'disabled':''} aria-label="Page suivante">›</button></span>`:''}`;
}
function renderHistory(){
 const rows=data.movements.slice(0,historyAll?500:6);
 $('history-more').hidden=data.movements.length<=6;$('history-more').textContent=historyAll?'Réduire':'Tout afficher';
 $('history').innerHTML=rows.length?rows.map(m=>`<article class="movement"><div><strong>${esc(m.name)}</strong><span class="sku">${esc(m.sku)}</span></div><div class="${m.delta>0?'delta-in':m.delta<0?'delta-out':'muted'}">${m.delta>0?'+':''}${number(m.delta)} unité(s)</div><div>${esc(m.reason)}<time datetime="${esc(m.at)}">${stamp.format(new Date(m.at))}</time></div></article>`).join(''):'<p class="empty">Aucun mouvement enregistré. Les entrées et sorties apparaîtront ici.</p>';
}
function error(form,e){const area=form.querySelector('.form-error');area.textContent=e.message||'Opération impossible.';area.hidden=false;}
function open(kicker,title,html){stopCamera();$('modal-kicker').textContent=kicker;$('modal-title').textContent=title;$('modal-body').innerHTML=html;if(!$('dialog').open)$('dialog').showModal();}
const close = () => $('dialog').close();
const field = (label, name, value='', attrs='', full=false) => `<label class="field ${full?'full':''}">${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const buttons = (text) => `<p class="form-error" role="alert" hidden></p><div class="modal-actions"><button class="btn" type="button" data-close>Annuler</button><button class="btn primary" type="submit">${text}</button></div>`;
function editor(p){
 const v=p||{};
 const catList=[...groups().values()].map(g=>`<option value="${esc(g.label)}"></option>`).join('');
 open('CATALOGUE',p?'Modifier le produit':'Nouveau produit',`<form id="product-form"><div class="form-grid">${field('Nom du produit','name',v.name,'required maxlength="88"',true)}${field('Référence / SKU','sku',v.sku,'required maxlength="40" placeholder="Ex. ACC-014"')}${field('Catégorie','category',v.category,'required maxlength="48" list="categories"')}${p?'':field('Quantité initiale','quantity',0,'type="number" min="0" max="999999" required')}${field('Seuil d’alerte','threshold',v.threshold??5,'type="number" min="0" max="999999" required')}${field('Prix unitaire (MAD)','price',p?(v.price/100).toFixed(2):'','inputmode="decimal" required')}${field('Code-barres existant (facultatif)','barcode',v.barcode,'maxlength="40" placeholder="Vide : la référence sera utilisée"',true)}<datalist id="categories">${catList}</datalist></div>${buttons('Enregistrer')}</form>${p?'<div class="danger-zone"><button class="btn danger" type="button" id="delete">Supprimer le produit</button></div>':''}`);
 $('product-form').onsubmit=e=>{e.preventDefault();try{const raw=Object.fromEntries(new FormData(e.target));if(p)raw.quantity=p.quantity;const updated=parseProduct(raw,p?.id||id());save(p?data.products.map(item=>item.id===p.id?updated:item):[...data.products,updated],!p&&updated.quantity?[record(updated,updated.quantity,'Stock initial')]:[]);close();toast(p?'Produit modifié.':'Produit ajouté.');}catch(err){error(e.target,err);}};
 if(p)$('delete').onclick=()=>{
   open('CATALOGUE','Supprimer ce produit ?',`<form id="delete-form"><p>« ${esc(p.name)} » sortira du catalogue. Ses anciens mouvements resteront dans l’historique. Le stock restant est de ${number(p.quantity)} unité(s).</p>${buttons('Confirmer la suppression')}</form>`);
   $('delete-form').onsubmit=e=>{e.preventDefault();try{save(data.products.filter(item=>item.id!==p.id),[record(p,-p.quantity,'Produit supprimé')]);close();toast('Produit supprimé.');}catch(err){error(e.target,err);}};
 };
}
function movement(p){
 open('MOUVEMENT DE STOCK',p.name,`<p class="modal-note">${esc(p.sku)} · ${number(p.quantity)} unité(s) en stock · seuil : ${number(p.threshold)}</p><form id="move-form"><div class="form-grid"><label class="field">Type<select name="kind"><option value="in">Entrée</option><option value="out">Sortie</option><option value="count">Inventaire (quantité finale)</option></select></label>${field('Quantité','quantity',1,'type="number" min="0" max="999999" required')}${field('Motif (facultatif)','reason','','maxlength="100" placeholder="Ex. Livraison fournisseur"',true)}</div>${buttons('Enregistrer le mouvement')}</form>`);
 $('move-form').onsubmit=e=>{e.preventDefault();try{const f=new FormData(e.target),n=whole(f.get('quantity'),'Quantité'),kind=f.get('kind');const delta=kind==='in'?n:kind==='out'?-n:n-p.quantity; if(!delta)throw Error('La quantité n’a pas changé.');if(p.quantity+delta<0)throw Error('Stock insuffisant pour cette sortie.');if(p.quantity+delta>999999)throw Error('La quantité finale dépasse le maximum.');const reason=f.get('reason').trim()?safeText(f.get('reason'),100,'Motif'):{in:'Entrée',out:'Sortie',count:'Ajustement d’inventaire'}[kind];save(data.products.map(item=>item.id===p.id?{...item,quantity:item.quantity+delta,example:false}:item),[record(p,delta,reason)]);close();toast('Mouvement enregistré.');}catch(err){error(e.target,err);}};
}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function labels(p){
 open('ÉTIQUETTES',p.name,`<p class="modal-note">Les étiquettes contiennent la référence ou le code du produit, pas ses données de stock.</p><div class="label-block"><h3>Code QR</h3><div id="qr-art"></div><p class="label-value">${esc(p.sku)}</p><div class="label-actions"><button class="btn" type="button" id="save-qr">${icon('download')} QR (SVG)</button></div></div><div class="label-block"><h3>Code-barres · Code 128</h3><svg class="label-art" id="barcode-art" role="img" aria-label="Code-barres"></svg><p class="label-value">${esc(p.barcode||p.sku)}</p><div class="label-actions"><button class="btn" type="button" id="save-barcode">${icon('download')} Code-barres (SVG)</button></div></div><p id="label-error" class="form-error" role="alert" hidden></p>`);
 const filename=p.sku.replace(/[^a-zA-Z0-9_-]/g,'_');
 try{const q=qrcode(0,'M');q.addData(p.sku);q.make();$('qr-art').innerHTML=q.createSvgTag(4,16);const qr=$('qr-art').querySelector('svg');qr.classList.add('label-art');qr.setAttribute('role','img');qr.setAttribute('aria-label','Code QR');JsBarcode($('barcode-art'),p.barcode||p.sku,{format:'CODE128',height:64,fontSize:13,margin:10,width:2});const bc=$('barcode-art');const w=parseFloat(bc.getAttribute('width'));const h=parseFloat(bc.getAttribute('height'));bc.setAttribute('viewBox',`0 0 ${w} ${h}`);$('save-qr').onclick=()=>download(`${filename}-qr.svg`,new XMLSerializer().serializeToString(qr),'image/svg+xml');$('save-barcode').onclick=()=>download(`${filename}-code128.svg`,new XMLSerializer().serializeToString(bc),'image/svg+xml');}
 catch{$('label-error').textContent='Impossible de générer les étiquettes.';$('label-error').hidden=false;}
}
function stopCamera(){
 scanSession++;
 const v=$('video');if(v?.srcObject){v.srcObject.getTracks().forEach(t=>t.stop());v.srcObject=null;}
 if(reader){reader.reset();reader=null;}
 if($('video'))$('video').hidden=true;
 if($('camera-button'))$('camera-button').textContent='Activer la caméra';
}
function scanner(){
 open('LECTURE DE CODE','Scanner un produit',`<p class="modal-note">Utilisez l’appareil photo ou collez un SKU ou un code-barres. Un lecteur USB peut aussi saisir le code ici.</p><form class="lookup" id="lookup">${field('Référence ou code-barres','lookup','','required maxlength="40" autocomplete="off"')}<button class="btn primary" type="submit">Chercher</button></form><div class="camera"><button class="btn" type="button" id="camera-button">Activer la caméra</button><video id="video" playsinline autoplay muted hidden aria-label="Aperçu caméra"></video><p class="modal-note" id="scan-message" role="status"></p></div>`);
 const message = text => {$('scan-message').textContent=text;};
 const match = raw => {const value=canonical(raw);const p=data.products.find(x=>canonical(x.sku)===value||(x.barcode&&canonical(x.barcode)===value));if(p){movement(p);return true;}message('Aucun produit trouvé pour ce code. Vérifiez le SKU ou le code-barres dans le catalogue.');return false;};
 $('lookup').onsubmit=e=>{e.preventDefault();match(new FormData(e.target).get('lookup'));};
 $('camera-button').onclick=async()=>{
   if(reader){stopCamera();message('Caméra arrêtée.');return;}
   if(!navigator.mediaDevices?.getUserMedia||!globalThis.ZXing){message('Caméra indisponible ici. Utilisez la saisie du code.');return;}
   const session=++scanSession, video=$('video');
   const readerNow=new ZXing.BrowserMultiFormatReader();reader=readerNow;
   $('camera-button').textContent='Arrêter la caméra';message('Autorisez l’accès à l’appareil photo.');
   let stream;
   try{
     stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
     if(session!==scanSession){stream.getTracks().forEach(t=>t.stop());return;}
     video.hidden=false;message('Placez le code devant la caméra.');
     await readerNow.decodeFromStream(stream,video,result=>{
       if(session!==scanSession||!result)return;
       const value=result.getText();$('lookup').elements.lookup.value=value.slice(0,40);
       if(!match(value))stopCamera();
     });
   }catch{if(stream)stream.getTracks().forEach(t=>t.stop());if(session===scanSession){stopCamera();message('Accès à la caméra impossible. Autorisez la caméra dans le navigateur ou saisissez le code.');}}
 };
}
const headers=['sku','nom','categorie','quantite','seuil','prix','code_barres'];
function csvRows(raw){
 const input=raw.replace(/^\uFEFF/,'');const head=input.split(/\r\n|\n|\r/,1)[0];
 const sep=head.includes(';')?';':',';
 const rows=[];let row=[],buf='',quoted=false,closed=false;
 const cell=()=>{row.push(buf.trim());buf='';closed=false;};
 const line=()=>{cell();if(row.some(Boolean))rows.push(row);row=[];};
 for(let i=0;i<input.length;i++){
   const c=input[i];
   if(quoted){if(c==='"'){if(input[i+1]==='"'){buf+='"';i++;}else{quoted=false;closed=true;}}else buf+=c;continue;}
   if(c===sep)cell();
   else if(c==='\r'||c==='\n'){if(c==='\r'&&input[i+1]==='\n')i++;line();}
   else if(c==='"'&&!buf&&!closed)quoted=true;
   else if(c==='"'||(closed&&c!==' '&&c!=='\t'))throw Error('CSV : guillemets mal placés.');
   else buf+=c;
 }
 if(quoted)throw Error('CSV : il manque un guillemet fermant.');
 if(buf||row.length||closed)line();
 return rows;
}
const neutralize = s => /^[=+\-@\t\r\n]/.test(s)||/^'+[=+\-@]/.test(s)?"'"+s:s;
const unprefix = s => /^'+[=+\-@]/.test(s)?s.slice(1):s;
function csv(products){
 const csvCell=v=>'"'+String(v).replace(/"/g,'""')+'"';
 const body=products.map(p=>[neutralize(p.sku),neutralize(p.name),neutralize(p.category),p.quantity,p.threshold,(p.price/100).toFixed(2),neutralize(p.barcode)].map(csvCell).join(';'));
 return '\uFEFF'+[headers.join(';'),...body].join('\r\n')+'\r\n';
}
function importCSV(){
 open('CATALOGUE','Importer un CSV',`<p class="modal-note">Ajoutez ou mettez à jour des produits par SKU. La quantité du fichier remplace la quantité actuelle. Aucun produit absent du CSV n’est supprimé.</p><form id="import-form"><label class="field">Fichier .csv (UTF‑8, 2 Mo maximum)<input type="file" name="file" accept=".csv,text/csv" required></label><p class="modal-note">Colonnes : sku, nom, categorie, quantite, seuil, prix, code_barres (facultatif). Séparateur : virgule ou point-virgule.</p><button type="button" id="sample" class="btn">Télécharger un modèle</button><div id="preview" class="import-summary" hidden></div>${buttons('Confirmer l’import')}</form>`);
 const f=$('import-form'), submit=f.querySelector('[type=submit]');let staged=null, changes=0;
 submit.disabled=true;
 $('sample').onclick=()=>download('modele-stockpilot.csv',csv([{sku:'EX-001',name:'Câble de test',category:'Accessoires',quantity:12,threshold:3,price:4900,barcode:''}]),'text/csv;charset=utf-8');
 f.elements.file.onchange=async()=>{
   staged=null;submit.disabled=true;$('preview').hidden=true;f.querySelector('.form-error').hidden=true;
   const file=f.elements.file.files[0];if(!file)return;
   try{
     if(file.size>2*1024*1024)throw Error('Ce fichier dépasse 2 Mo.');
     const rows=csvRows(await file.text());if(f!==$('import-form')||f.elements.file.files[0]!==file)return;
     const names=(rows.shift()||[]).map(canonical);
     if(headers.slice(0,6).some(k=>!names.includes(k))||new Set(names).size!==names.length)throw Error('Colonnes obligatoires manquantes ou en double. Téléchargez le modèle.');
     if(!rows.length)throw Error('Aucun produit dans le fichier.');
     if(rows.length>limit)throw Error(`Ce fichier contient plus de ${number(limit)} produits.`);
     const mapped=new Map(data.products.map(p=>[canonical(p.sku),p])), seen=new Set(), movements=[];
     let add=0, update=0;const example=[];
     rows.forEach((row,i)=>{try{
       if(row.length!==names.length)throw Error('Nombre de colonnes incorrect.');
       const map=Object.fromEntries(names.map((c,j)=>[c,row[j]]));
       const sku=unprefix(map.sku), k=canonical(sku);if(seen.has(k))throw Error('Le SKU est en double dans le fichier.');seen.add(k);
       const old=mapped.get(k), p=parseProduct({sku,name:unprefix(map.nom),category:unprefix(map.categorie),quantity:map.quantite,threshold:map.seuil,price:map.prix,barcode:names.includes('code_barres')?unprefix(map.code_barres):old?.barcode},old?.id||id());
       mapped.set(k,p);if(old)update++;else add++;const delta=p.quantity-(old?.quantity??0);if(delta)movements.unshift(record(p,delta,'Import CSV'));if(example.length<4)example.push(`${p.name} (${p.sku}) : ${number(p.quantity)} unité(s)`);
     }catch(e){throw Error(`Ligne de données ${i+1} : ${e.message}`);}});
     const products=[...mapped.values()];if(products.length>limit)throw Error('Le catalogue dépasserait la limite après l’import.');poolFor(products);
     staged={products,movements};changes=add+update;
     $('preview').innerHTML=`<p><strong>${number(add)} ajout(s) et ${number(update)} mise(s) à jour</strong></p><ul>${example.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;$('preview').hidden=false;submit.disabled=false;
   }catch(e){if(f===$('import-form')&&f.elements.file.files[0]===file)error(f,e);}
 };
 f.onsubmit=e=>{e.preventDefault(); if(!staged)return;try{save(staged.products,staged.movements);close();toast(`${number(changes)} produit(s) importé(s).`);}catch(err){error(f,err);}};
}
for(const el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
for(const k of ['search','category','status','sort'])$(k).addEventListener(k==='search'?'input':'change',()=>{view=1;renderCatalogue();});
$('add').onclick=()=>editor();$('scan').onclick=scanner;$('import').onclick=importCSV;
$('export').onclick=()=>{download('stockpilot-inventaire.csv',csv(data.products),'text/csv;charset=utf-8');toast('Catalogue exporté.');};
$('history-more').onclick=()=>{historyAll=!historyAll;renderHistory();};
$('blank').onclick=()=>{open('DONNÉES DE DÉMONSTRATION','Retirer les exemples ?',`<form id="blank-form"><p>Les produits d’exemple que vous n’avez pas modifiés seront retirés. Vos ajouts, modifications et mouvements seront conservés.</p>${buttons('Retirer les exemples')}</form>`);$('blank-form').onsubmit=e=>{e.preventDefault();try{save(data.products.filter(p=>p.example!==true));close();toast('Exemples retirés.');}catch(err){error(e.target,err);}};};
$('close-dialog').onclick=close;
$('dialog').addEventListener('close',()=>{stopCamera();read();render();});
window.addEventListener('pagehide',stopCamera);
window.addEventListener('storage',e=>{if((e.key===key||e.key===null)&&!$('dialog').open){read();render();}});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-close')){close();return;}
 if(b.id==='all-alerts'){$('category').value='';$('search').value='';$('status').value='low';view=1;renderCatalogue();$('inventaire').scrollIntoView();$('search').focus({preventScroll:true});return;}
 if(b.dataset.page){view+=Number(b.dataset.page);renderCatalogue();$('inventaire').scrollIntoView();$('search').focus({preventScroll:true});return;}
 const actions={edit:editor,move:movement,labels};const p=b.dataset.id&&data.products.find(x=>x.id===b.dataset.id);
 if(p&&Object.hasOwn(actions,b.dataset.action))actions[b.dataset.action](p);
});
render();
})();
