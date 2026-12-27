import '../styles.css';
import Phaser from 'phaser';
import { adminRequest } from './admin-api.js';
import { EditorScene } from './editor-scene.js';

const root = document.querySelector('#app');
const state = { draft: null, games: [], gameId: localStorage.getItem('yhm:admin:game') || 'starter-game', pageIndex: 0, selectedId: null, selectedLayerId: null, editorMode: 'scene', tool: 'select', history: [], future: [], game: null, scene: null, dirty: false, assets: [], assetFolder: 'props', previewInteractionId: null, previewStates: {}, syncStateTransform: true };
const currentPage = () => state.draft.pages[state.pageIndex];
const clone = (value) => JSON.parse(JSON.stringify(value));
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function copyText(value){
  if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(String(value));return;}
  const input=document.createElement('textarea');input.value=String(value);input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
  const copied=document.execCommand('copy');input.remove();if(!copied)throw new Error('Clipboard copy failed');
}
function snapshot() { state.history.push(clone(state.draft)); if (state.history.length > 60) state.history.shift(); state.future = []; state.dirty = true; updateSaveState(); }
function updateSaveState() { const el=root.querySelector('#save-state'); if(el) el.textContent=state.dirty?'Unsaved changes':'All changes saved'; }
function renderLogin(message='') {
  root.innerHTML = `<section class="admin-login"><div class="admin-brand">YHM <span>STUDIO</span></div><h1>Welcome back</h1><p>Sign in to edit your hidden-object game.</p><form id="login-form"><label>Admin password<input name="password" type="password" autocomplete="current-password" required minlength="12"></label><button class="admin-primary">Sign in</button><p class="admin-error" role="alert">${escapeHtml(message)}</p></form></section>`;
  root.querySelector('form').addEventListener('submit', async (event) => {
    event.preventDefault(); const button=root.querySelector('button'); button.disabled=true;
    try { await adminRequest('/api/admin/login',{method:'POST',body:JSON.stringify({password:new FormData(event.currentTarget).get('password')})}); await bootEditor(); }
    catch(error) { renderLogin(error.message); }
  });
}
async function bootEditor(gameId = state.gameId) {
  state.games=(await adminRequest('/api/admin/games')).games;
  if(!state.games.some(game=>game.id===gameId))gameId=state.games[0]?.id??'starter-game';
  state.gameId=gameId;
  localStorage.setItem('yhm:admin:game',gameId);
  state.draft=await adminRequest('/api/admin/draft?gameId='+encodeURIComponent(gameId));
  state.assets=(await adminRequest('/api/admin/assets')).assets;
  state.pageIndex=0; state.selectedId=null; state.selectedLayerId=null; state.editorMode='scene'; state.previewInteractionId=null; state.previewStates={};
  state.history=[]; state.future=[]; state.dirty=false;
  renderEditor();
  startCanvas();
}
function renderEditor() {
  root.innerHTML = `
    <div class="admin-app">
      <header class="admin-top"><a class="admin-logo" href="/">YHM <span>STUDIO</span></a><label class="game-switch-label">Editing<select id="game-switcher">${state.games.map(game=>'<option value="'+escapeHtml(game.id)+'">'+escapeHtml(game.title)+' · '+escapeHtml(game.kind)+'</option>').join('')}</select></label><button id="new-game" class="admin-quiet" type="button">+ New game</button><div class="admin-top-actions"><span id="save-state">All changes saved</span><button id="undo" class="admin-quiet">↶ Undo</button><button id="redo" class="admin-quiet">↷ Redo</button><button id="save" class="admin-primary small">Save draft</button><button id="logout" class="admin-quiet">Sign out</button></div></header>
      <div class="admin-workspace">
        <aside class="admin-sidebar">
          <nav class="sidebar-tabs" aria-label="Editor sidebar"><button type="button" class="sidebar-tab active" data-sidebar-tab="settings">Game settings</button><button type="button" class="sidebar-tab" data-sidebar-tab="assets">Asset library</button></nav>
          <div class="sidebar-pane" data-sidebar-pane="settings">
          <p class="admin-kicker">GAME SETTINGS</p><label>Game title<input id="game-title" value="${escapeHtml(state.draft.title)}"></label>
          <div class="admin-divider"></div><div class="section-row"><p class="admin-kicker">PAGES</p><button id="add-page" class="add-button" type="button">+ Add page</button></div><div id="page-list" class="page-list"></div><label>Page title<input id="page-title" value="${escapeHtml(currentPage().title)}"></label>
          <div class="admin-divider"></div><p class="admin-kicker">BACKGROUND IMAGE</p><label class="upload-zone" for="background-file"><span>＋</span><strong>${currentPage().scene.asset?'Replace illustration':'Upload illustration'}</strong><small>PNG, JPG or WebP · max 6 MB</small></label><input id="background-file" type="file" accept="image/png,image/jpeg,image/webp" hidden>
          <div class="admin-divider"></div><p class="admin-kicker">COMPLETION MESSAGE</p><label>Heading<input id="completion-heading" value="${escapeHtml(currentPage().completion.heading)}"></label><label>Message<textarea id="completion-message" rows="2">${escapeHtml(currentPage().completion.message)}</textarea></label>
          </div>
          <div class="sidebar-pane hidden" data-sidebar-pane="assets">
          <p class="admin-kicker">ASSET LIBRARY · ${escapeHtml(currentPage().title)}</p><label>Upload as<select id="asset-folder"><option value="props">Prop</option><option value="hidden-objects">Hidden object</option><option value="animations">Animation / spritesheet</option><option value="shared">Shared across pages</option></select></label><p class="admin-hint">This sets the library category. Use Place to add an image to the scene.</p><div id="asset-library" class="asset-library"></div>
          <div class="admin-divider"></div><label class="upload-zone" for="layer-file"><span>＋</span><strong>Upload image to library</strong><small>PNG or WebP · max 12 MB</small></label><input id="layer-file" type="file" accept="image/png,image/webp" hidden><label class="upload-zone" for="audio-file"><span>♫</span><strong>Upload sound</strong><small>MP3, OGG or WAV · max 12 MB</small></label><input id="audio-file" type="file" accept="audio/mpeg,audio/ogg,audio/wav" hidden><div id="audio-list" class="target-items"></div><label class="upload-zone" for="font-file"><span>Aa</span><strong>Upload font</strong><small>WOFF2 · max 12 MB</small></label><input id="font-file" type="file" accept="font/woff2,.woff2" hidden><div id="font-list" class="target-items"></div>
          </div>
        </aside>
        <main class="admin-canvas-area"><div class="canvas-toolbar"><span>SCENE EDITOR</span><span id="canvas-dimensions"></span><div class="canvas-zoom"><button id="zoom-out" class="admin-quiet" title="Zoom out" aria-label="Zoom out">−</button><span id="zoom-level">100%</span><button id="zoom-in" class="admin-quiet" title="Zoom in" aria-label="Zoom in">+</button><button id="zoom-reset" class="admin-quiet">Fit scene</button></div><label class="preview-control">Preview object<select id="preview-interaction"></select></label><label class="preview-control">State<select id="preview-state"></select></label><button id="preview" class="admin-quiet">Preview page</button></div><div class="editor-stage"><div id="editor-canvas"></div><div id="empty-scene" class="empty-scene ${currentPage().scene.asset?'hidden':''}">Upload a background illustration to start editing.</div></div><div class="canvas-foot"><span>Drag empty scene space to pan · use − / + to zoom</span><span>Changes are saved to draft only</span></div></main>
        <aside class="admin-tools-panel">
          <div class="right-panel-upper">
            <nav class="right-panel-tabs" aria-label="Object lists"><button type="button" class="right-panel-tab active" data-right-tab="scene">Scene objects</button><button type="button" class="right-panel-tab" data-right-tab="hidden">Hidden objects</button></nav>
            <div id="scene-object-list" class="right-panel-list"><div id="layer-list" class="target-items"></div></div>
            <div id="hidden-object-list" class="right-panel-list hidden"><div class="section-row"><p class="admin-kicker">HIDDEN OBJECTS</p><button id="add-target" class="add-button">+ Add</button></div><p class="admin-hint">Select an object to edit its hit area and behaviour. Drag the outline to move it or its handles to resize.</p><div id="target-items" class="target-items"></div></div>
          </div>
          <div class="right-panel-properties"><div id="layer-properties" class="target-properties"></div><div id="target-properties" class="target-properties"></div><p id="no-selection-properties" class="admin-hint">Select a scene object or hidden object to edit its properties.</p></div>
        </aside>
      </div>
    </div>`;
  root.querySelector('#game-switcher').value=state.gameId;
  root.querySelectorAll('[data-sidebar-tab]').forEach(button=>button.addEventListener('click',()=>{root.querySelectorAll('[data-sidebar-tab]').forEach(tab=>tab.classList.toggle('active',tab===button));root.querySelectorAll('[data-sidebar-pane]').forEach(pane=>pane.classList.toggle('hidden',pane.dataset.sidebarPane!==button.dataset.sidebarTab));}));
  root.querySelectorAll('[data-right-tab]').forEach(button=>button.addEventListener('click',()=>setRightPanelTab(button.dataset.rightTab)));
  root.querySelector('#game-switcher').addEventListener('change',async event=>{
    if(state.dirty && !confirm('Discard unsaved changes and switch games?')){event.target.value=state.gameId;return;}
    try{await bootEditor(event.target.value);}catch(error){alert(error.message);event.target.value=state.gameId;}
  });
  root.querySelector('#new-game').addEventListener('click',async()=>{
    if(state.dirty&&!confirm('Discard unsaved changes and create a new game?'))return;
    const title=prompt('Name your new game:');
    if(title===null)return;
    try{const result=await adminRequest('/api/admin/games',{method:'POST',body:JSON.stringify({title})});await bootEditor(result.game.id);}
    catch(error){alert(error.message);}
  });
  const bindText=(selector,fn)=>root.querySelector(selector).addEventListener('change',(e)=>{snapshot();fn(e.target.value);});
  bindText('#game-title',(v)=>state.draft.title=v);
  bindText('#page-title',(v)=>currentPage().title=v);
  refreshPageList();
  root.querySelector('#add-page').addEventListener('click',addPage);
  bindText('#completion-heading',(v)=>currentPage().completion.heading=v);
  bindText('#completion-message',(v)=>currentPage().completion.message=v);
  root.querySelector('#add-target').addEventListener('click',()=>{snapshot();const id='target-'+crypto.randomUUID();currentPage().targets.push({id,name:'New object',required:true,hitArea:{type:'rectangle',x:Math.max(0,currentPage().scene.width/2-50),y:Math.max(0,currentPage().scene.height/2-50),width:100,height:100}});selectTarget(id);});
  root.querySelector('#asset-folder').value=state.assetFolder;
  root.querySelector('#asset-folder').addEventListener('change',e=>{state.assetFolder=e.target.value;refreshAssetLibrary();});
  root.querySelector('#background-file').addEventListener('change',uploadBackground);
  root.querySelector('#layer-file').addEventListener('change',uploadLayer);
  root.querySelector('#audio-file').addEventListener('change',uploadAudio);
  root.querySelector('#font-file').addEventListener('change',uploadFont);
  root.querySelector('#undo').addEventListener('click',undo);
  root.querySelector('#redo').addEventListener('click',redo);
  root.querySelector('#save').addEventListener('click',saveDraft);
  root.querySelector('#logout').addEventListener('click',async()=>{await adminRequest('/api/admin/logout',{method:'POST'});location.reload();});
  root.querySelector('#preview').addEventListener('click',previewPage);
  root.querySelector('#zoom-in').addEventListener('click',()=>state.scene?.zoomBy(1.2));
  root.querySelector('#zoom-out').addEventListener('click',()=>state.scene?.zoomBy(1/1.2));
  root.querySelector('#zoom-reset').addEventListener('click',()=>state.scene?.resetCamera());
  refreshTargets(); refreshLayers(); refreshAudioAssets(); refreshFontAssets(); refreshAssetLibrary(); updateSaveState();
}

function readFileAsBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});}
function loadImageDimensions(url){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve({width:image.naturalWidth,height:image.naturalHeight});image.onerror=reject;image.src=url;});}
function assetUploadContext(folder,metadata={}){return {gameId:state.draft.id,pageId:folder==='shared'?null:currentPage().id,folder,metadata};}
async function refreshAssets(){state.assets=(await adminRequest('/api/admin/assets')).assets;refreshAssetLibrary();refreshAudioAssets();refreshFontAssets();}
function refreshAssetLibrary(){
  const list=root.querySelector('#asset-library');if(!list)return;
  const pageId=currentPage().id;
  const images=state.assets.filter(a=>a.mimeType.startsWith('image/')&&(a.pageId===pageId||a.pageId===null)&&a.gameId===state.draft.id);
  const folders=['background','props','hidden-objects','animations','shared'];
  const labels={background:'Backgrounds',props:'Props','hidden-objects':'Hidden objects',animations:'Animations',shared:'Shared'};
  list.innerHTML=folders.map(folder=>{
    const items=images.filter(a=>a.folder===folder);
    if(!items.length)return '';
    return '<div class="asset-folder"><p>'+labels[folder]+'</p>'+items.map(a=>'<div class="asset-item"><span>'+escapeHtml(a.originalName)+'</span><button data-place-asset="'+escapeHtml(a.id)+'">Place</button><button class="asset-delete" data-delete-asset="'+escapeHtml(a.id)+'" title="Delete uploaded asset">Delete</button></div>').join('')+'</div>';
  }).join('')||'<p class="admin-hint">No image assets in this page yet. Upload a prop or hidden-object image below.</p>';
  list.querySelectorAll('[data-place-asset]').forEach(button=>button.addEventListener('click',()=>{const asset=state.assets.find(a=>a.id===button.dataset.placeAsset);if(asset)placeAsset(asset);}));
  list.querySelectorAll('[data-delete-asset]').forEach(button=>button.addEventListener('click',()=>deleteAsset(button.dataset.deleteAsset)));
}
async function placeAsset(asset){
  const dimensions=await loadImageDimensions(asset.url);
  const animation=asset.metadata?.animation??null;
  const frameWidth=animation?.frameWidth??dimensions.width, frameHeight=animation?.frameHeight??dimensions.height;
  const page=currentPage();page.scene.layers??=[];
  const x=Math.max(0,Math.round((page.scene.width-frameWidth)/2)), y=Math.max(0,Math.round((page.scene.height-frameHeight)/2));
  snapshot();
  const layer={id:'layer-'+crypto.randomUUID(),name:asset.originalName.replace(/\\.[^.]+$/,''),asset:asset.url,assetId:asset.id,x,y,width:frameWidth,height:frameHeight,depth:page.scene.layers.length+1,scaleX:1,scaleY:1,rotation:0,visible:true,frame:0,animation};
  page.scene.layers.push(layer);state.selectedLayerId=layer.id;state.scene?.syncLayers();refreshLayers();
  if(asset.folder==='hidden-objects')createTargetFromLayer(layer);
}
function createTargetFromLayer(layer){
  const existing=currentPage().targets.find(t=>t.layerId===layer.id);if(existing){selectTarget(existing.id);return;}
  snapshot();const id='target-'+crypto.randomUUID();
  const width=Math.max(12,(layer.width??96)*(layer.scaleX??1)),height=Math.max(12,(layer.height??96)*(layer.scaleY??1));
  const target={id,name:layer.name,required:true,layerId:layer.id,assetId:layer.assetId??null,hitArea:{type:'rectangle',x:layer.x??0,y:layer.y??0,width,height}};
  currentPage().targets.push(target);layer.targetId=id;selectTarget(id);
}
function syncLinkedTarget(layer){
  const target=currentPage().targets.find(t=>t.layerId===layer.id);if(!target)return;
  target.hitArea={type:'rectangle',x:layer.x??0,y:layer.y??0,width:Math.max(12,(layer.width??96)*(layer.scaleX??1)),height:Math.max(12,(layer.height??96)*(layer.scaleY??1))};
}

function interactionStatesFor(target){
  const interaction=target?.interaction;
  if(interaction?.kind==='password')return [...new Set([interaction.initialState??'locked',interaction.password?.successState??'unlocked'])];
  if(target?.dropTarget)return [...new Set([target.dropTarget.initialState??'waiting',target.dropTarget.successState??'placed'])];
  return [...new Set((interaction?.states??[]).map(item=>item.id).filter(Boolean))];
}

function bindConditionFields({prefix,owner,key,enabled}){
  const typeSelect=root.querySelector('#'+prefix+'-condition');
  const objectSelect=root.querySelector('#'+prefix+'-object');
  const valueSelect=root.querySelector('#'+prefix+'-value');
  const stateRow=root.querySelector('#'+prefix+'-state-row');
  if(!typeSelect||!objectSelect||!valueSelect||!stateRow)return;
  typeSelect.disabled=!enabled;
  const existing=owner?.[key]??null;
  typeSelect.value=existing?.type??'';

  const candidates=()=>{
    if(typeSelect.value==='object_found')return currentPage().targets.filter(item=>item.required!==false&&!item.interaction);
    if(typeSelect.value==='state_is')return currentPage().targets.filter(item=>interactionStatesFor(item).length>0);
    return currentPage().targets.filter(item=>(item.required!==false&&!item.interaction)||interactionStatesFor(item).length>0);
  };
  const renderObjects=()=>{
    const options=candidates();
    objectSelect.innerHTML='<option value="">Select an object</option>'+options.map(item=>'<option value="'+escapeHtml(item.id)+'">'+escapeHtml(item.name)+'</option>').join('');
    objectSelect.disabled=!enabled;
    if(options.some(item=>item.id===existing?.objectId))objectSelect.value=existing.objectId;
  };
  const renderStates=()=>{
    const isStateCondition=typeSelect.value==='state_is';
    stateRow.hidden=!isStateCondition;
    const selected=candidates().find(item=>item.id===objectSelect.value);
    const states=selected?interactionStatesFor(selected):[];
    valueSelect.innerHTML='<option value="">Select a state</option>'+states.map(id=>'<option value="'+escapeHtml(id)+'">'+escapeHtml(id)+'</option>').join('');
    valueSelect.disabled=!enabled||!isStateCondition||!selected;
    if(states.includes(existing?.value))valueSelect.value=existing.value;
    else if(selected&&states.includes(selected.interaction?.initialState??selected.dropTarget?.initialState))valueSelect.value=selected.interaction?.initialState??selected.dropTarget.initialState;
    else if(selected&&states.length)valueSelect.value=states[0];
  };
  const save=()=>{
    if(!enabled||!owner)return;
    const type=typeSelect.value;
    const selected=candidates().find(item=>item.id===objectSelect.value);
    let next=null;
    if(type&&selected){
      if(type==='object_found')next={type,objectId:selected.id};
      else if(type==='state_is'&&valueSelect.value)next={type,objectId:selected.id,value:valueSelect.value};
    }
    if(JSON.stringify(owner[key]??null)===JSON.stringify(next))return;
    snapshot();
    if(next)owner[key]=next;else delete owner[key];
  };
  renderObjects();renderStates();
  typeSelect.addEventListener('change',()=>{renderObjects();renderStates();save();});
  objectSelect.addEventListener('change',()=>{
    if(enabled&&!typeSelect.value&&objectSelect.value){
      const selectedId=objectSelect.value;
      const selected=currentPage().targets.find(item=>item.id===selectedId);
      typeSelect.value=selected&&interactionStatesFor(selected).length?'state_is':'object_found';
      renderObjects();
      objectSelect.value=selectedId;
    }
    renderStates();save();
  });
  valueSelect.addEventListener('change',save);
}

function refreshPreviewControls(){
  const objectSelect=root.querySelector('#preview-interaction'),stateSelect=root.querySelector('#preview-state');
  if(!objectSelect||!stateSelect)return;
  const options=currentPage().targets.filter(t=>t.interaction?.states?.length===2||t.interaction?.kind==='password'||t.dropTarget);
  const stateId=target=>target.interaction?.id??target.id;
  const statesFor=target=>target.dropTarget?interactionStatesFor(target).map(id=>({id})):target.interaction.kind==='password'?[{id:target.interaction.initialState??'locked'},{id:target.interaction.password?.successState??'unlocked'}]:target.interaction.states;
  if(!options.length){objectSelect.innerHTML='<option value="">No stateful objects</option>';stateSelect.innerHTML='<option value="">—</option>';objectSelect.disabled=true;stateSelect.disabled=true;state.previewInteractionId=null;}
  else{
    objectSelect.disabled=false;
    if(state.previewInteractionId!=='__base__'&&!options.some(t=>stateId(t)===state.previewInteractionId)){const selected=currentPage().targets.find(t=>t.id===state.selectedId&&interactionStatesFor(t).length);state.previewInteractionId=selected?stateId(selected):stateId(options[0]);}
    objectSelect.innerHTML='<option value="__base__">Base scene</option>'+options.map(t=>'<option value="'+escapeHtml(stateId(t))+'">'+escapeHtml(t.name)+'</option>').join('');objectSelect.value=state.previewInteractionId??'__base__';
    const target=options.find(t=>stateId(t)===state.previewInteractionId);
    if(!target){stateSelect.disabled=true;stateSelect.innerHTML='<option value="">—</option>';}
    else{stateSelect.disabled=false;const states=statesFor(target);state.previewStates[state.previewInteractionId]??=target.interaction?.initialState??target.dropTarget?.initialState??states[0].id;stateSelect.innerHTML=states.map(item=>'<option value="'+escapeHtml(item.id)+'">'+escapeHtml(item.id)+'</option>').join('');stateSelect.value=state.previewStates[state.previewInteractionId];}
  }
  objectSelect.onchange=()=>{state.previewInteractionId=objectSelect.value;refreshPreviewControls();refreshLayers();state.scene?.setPreview(state.previewStates);};
  stateSelect.onchange=()=>{if(!state.previewInteractionId||state.previewInteractionId==='__base__')return;state.previewStates[state.previewInteractionId]=stateSelect.value;refreshLayers();state.scene?.setPreview(state.previewStates);};
  state.scene?.setPreview(state.previewStates);
}
function startCanvas(){
  if(state.game)state.game.destroy(true);
  state.game=null;state.scene=null;
  const page=currentPage();root.querySelector('#canvas-dimensions').textContent=page.scene.width+' × '+page.scene.height;
  if(!page.scene.asset)return;
  root.querySelector('#empty-scene').classList.add('hidden');
  state.game=new Phaser.Game({type:Phaser.AUTO,parent:'editor-canvas',backgroundColor:'#27231f',scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH,width:page.scene.width,height:page.scene.height},render:{antialias:true},scene:[]});
  state.scene=new EditorScene({draft:state.draft,onSelect:selectTarget,onChange:()=>{snapshot();refreshTargets();},onSelectLayer:(id)=>{state.selectedLayerId=id;if(id){state.selectedId=null;setRightPanelTab('scene');}refreshLayers();refreshTargets();state.scene?.renderAreas();},onLayerChange:(phase,layer)=>{if(phase==='before')snapshot();else{const interactionId=state.previewInteractionId,activeState=state.previewStates[interactionId],override=layer?.stateOverrides?.[interactionId]?.[activeState],target=currentPage().targets.find(item=>item.interaction?.id===interactionId);if(state.syncStateTransform&&override&&target)for(const stateId of target.interaction.states.map(item=>item.id)){layer.stateOverrides[interactionId][stateId]??={};for(const key of ['x','y','scaleX','scaleY'])if(override[key]!==undefined)layer.stateOverrides[interactionId][stateId][key]=override[key];}refreshLayers();refreshTargets();}},onZoomChange:zoom=>{const label=root.querySelector('#zoom-level');if(label)label.textContent=Math.round(zoom*100)+'%';},getTool:()=>state.tool,getSelectedId:()=>state.selectedId,getSelectedLayerId:()=>state.selectedLayerId,getEditMode:()=>state.editorMode,getPreviewStates:()=>state.previewStates,getPreviewInteractionId:()=>state.previewInteractionId==='__base__'?null:state.previewInteractionId,getSyncStateTransform:()=>state.syncStateTransform,getPageIndex:()=>state.pageIndex});
  state.game.scene.add('EditorScene',state.scene,true);
  state.scene.setPreview(state.previewStates);
}
function refreshPageList(){
  const list=root.querySelector('#page-list');if(!list)return;
  list.innerHTML=state.draft.pages.map((page,index)=>`<div class="page-choice-row"><button type="button" class="page-choice ${index===state.pageIndex?'active':''}" data-page-index="${index}"><span>${String(index+1).padStart(2,'0')}</span>${escapeHtml(page.title||'Untitled page')}</button><button type="button" class="page-delete" data-delete-page="${index}" aria-label="Delete ${escapeHtml(page.title||'page')}" title="Delete page" ${state.draft.pages.length===1?'disabled':''}>×</button></div>`).join('');
  list.querySelectorAll('[data-page-index]').forEach(button=>button.addEventListener('click',()=>switchPage(Number(button.dataset.pageIndex))));
  list.querySelectorAll('[data-delete-page]').forEach(button=>button.addEventListener('click',()=>deletePage(Number(button.dataset.deletePage))));
}
function switchPage(index){
  if(index===state.pageIndex||!state.draft.pages[index])return;
  state.pageIndex=index;state.selectedId=null;state.selectedLayerId=null;state.previewInteractionId=null;state.previewStates={};
  renderEditor();startCanvas();
}
function addPage(){
  snapshot();const source=currentPage();const pageId='page-'+crypto.randomUUID().replaceAll('-','').slice(0,16);
  const page={id:pageId,title:'Page '+(state.draft.pages.length+1),scene:{mode:'single-image',asset:'',width:source.scene.width||720,height:source.scene.height||960,layers:[]},targets:[],completion:{...clone(source.completion),action:{type:'complete_game'}}};
  source.completion.action={type:'next_page',targetPageId:pageId};
  state.draft.pages.push(page);state.pageIndex=state.draft.pages.length-1;state.selectedId=null;state.selectedLayerId=null;state.previewInteractionId=null;state.previewStates={};
  renderEditor();startCanvas();
}
function deletePage(index){
  const pages=state.draft.pages;const removed=pages[index];if(!removed||pages.length<2)return;
  if(!confirm('Delete “'+removed.title+'” and its scene objects? This cannot be undone after leaving the editor.'))return;
  snapshot();
  const nextPage=pages[index+1];const successor=nextPage??pages[index-1];
  pages.splice(index,1);
  for(const page of pages){
    const action=page.completion?.action;
    if(action&&['next_page','go_to_page'].includes(action.type)&&action.targetPageId===removed.id){
      page.completion.action=nextPage?{type:'next_page',targetPageId:nextPage.id}:{type:'complete_game'};
    }
  }
  if(state.draft.startPageId===removed.id)state.draft.startPageId=successor.id;
  if(state.pageIndex===index)state.pageIndex=Math.min(index,pages.length-1);
  else if(state.pageIndex>index)state.pageIndex--;
  state.selectedId=null;state.selectedLayerId=null;state.previewInteractionId=null;state.previewStates={};
  renderEditor();startCanvas();
}
function refreshTargets(){
  refreshPreviewControls();
  const list=root.querySelector('#target-items');if(!list)return;
  list.innerHTML=currentPage().targets.map(t=>`<button class="target-row ${t.id===state.selectedId?'selected':''}" data-id="${escapeHtml(t.id)}"><span class="target-number">⌖</span><span>${escapeHtml(t.name)}</span><span class="target-type">${t.dropTarget?'Drop target':t.interaction?.kind??t.hitArea.type}</span></button>`).join('')||'<p class="admin-empty">No hidden objects yet. Add one or create one from a scene object.</p>';
  list.querySelectorAll('[data-id]').forEach(b=>b.addEventListener('click',()=>selectTarget(b.dataset.id)));
  const target=currentPage().targets.find(t=>t.id===state.selectedId),panel=root.querySelector('#target-properties');
  if(!target){panel.innerHTML='';updateNoSelectionProperties();return;}
  root.querySelector('#no-selection-properties').classList.add('hidden');
  target.interaction ??= null;
  panel.innerHTML=`<div class="section-row"><p class="admin-kicker">SELECTED OBJECT</p><button id="delete-target" class="delete-button">Delete</button></div>
    <label>Object name<input id="target-name" value="${escapeHtml(target.name)}"></label>
    <label class="check-label"><input id="target-required" type="checkbox" ${target.required!==false?'checked':''} ${(target.interaction||target.dropTarget)?'disabled':''}> Required to complete page</label>
    ${target.interaction?'<p class="admin-hint">Interactive objects do not appear in “Find these” and do not block page completion.</p>':''}
    <label>Scene object<select id="target-layer"><option value="">None (background hit area)</option>${(currentPage().scene.layers??[]).map(layer=>'<option value="'+escapeHtml(layer.id)+'">'+escapeHtml(layer.name)+'</option>').join('')}</select></label>
    <label>Hit area shape<select id="target-shape"><option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option><option value="polygon">Polygon</option></select></label>
    <label class="check-label"><input id="drop-target-enabled" type="checkbox" ${target.dropTarget?'checked':''} ${target.interaction?'disabled':''}> Accept dragged objects</label>
    <div id="drop-target-settings"></div>
    <div class="admin-divider"></div><p class="admin-kicker">BEHAVIOUR</p>
    <label>Interaction type<select id="interaction-kind" ${target.dropTarget?'disabled':''}><option value="">Hidden object only</option><option value="toggle">Toggle (two states)</option><option value="inspect">Inspect / read clue</option><option value="password">Passcode lock</option></select></label>
    <div id="interaction-fields"></div>`;
  const kind=target.interaction?.kind??'';
  const displayKind=kind==='container'?'toggle':kind;
  panel.querySelector('#interaction-kind').value=displayKind;
  panel.querySelector('#target-layer').value=target.layerId??'';
  panel.querySelector('#target-shape').value=target.hitArea.type;
  panel.querySelector('#target-layer').addEventListener('change',event=>{
    snapshot();
    const previous=currentPage().scene.layers?.find(layer=>layer.id===target.layerId);
    if(previous?.targetId===target.id)delete previous.targetId;
    const layer=currentPage().scene.layers?.find(item=>item.id===event.target.value);
    if(layer){target.layerId=layer.id;layer.targetId=target.id;syncLinkedTarget(layer);}
    else delete target.layerId;
    refreshTargets();state.scene?.renderAreas();
  });
  panel.querySelector('#target-shape').addEventListener('change',event=>{snapshot();target.hitArea=convertHitArea(target.hitArea,event.target.value);refreshTargets();state.scene?.renderAreas();});
  const dropSettings=panel.querySelector('#drop-target-settings');
  const renderDropSettings=()=>{
    if(!target.dropTarget){dropSettings.innerHTML='';return;}
    target.dropTarget.acceptsLayerIds??=[];
    const draggableLayers=(currentPage().scene.layers??[]).filter(layer=>layer.draggable);
    dropSettings.innerHTML='<p class="admin-hint">A successful drop sets this target to the configured state and removes the dragged object from the scene. It is optional for page completion.</p>'+(draggableLayers.length?draggableLayers.map(layer=>'<label class="check-label"><input type="checkbox" data-drop-layer="'+escapeHtml(layer.id)+'" '+(target.dropTarget.acceptsLayerIds.includes(layer.id)?'checked':'')+'> Accept '+escapeHtml(layer.name)+'</label>').join(''):'<p class="admin-hint">Mark a scene object as draggable first.</p>')+'<label>State after a successful drop<input id="drop-success-state" value="'+escapeHtml(target.dropTarget.successState??'placed')+'"></label>';
    dropSettings.querySelectorAll('[data-drop-layer]').forEach(input=>input.addEventListener('change',event=>{snapshot();const id=event.target.dataset.dropLayer;const accepted=new Set(target.dropTarget.acceptsLayerIds);if(event.target.checked)accepted.add(id);else accepted.delete(id);target.dropTarget.acceptsLayerIds=[...accepted];}));
    dropSettings.querySelector('#drop-success-state').addEventListener('change',event=>{const value=event.target.value.trim();if(!value||value===(target.dropTarget.initialState??'waiting')){event.target.value=target.dropTarget.successState??'placed';return;}snapshot();target.dropTarget.successState=value;refreshPreviewControls();state.scene?.setPreview(state.previewStates);});
  };
  panel.querySelector('#drop-target-enabled').addEventListener('change',event=>{if(event.target.checked&&target.interaction){event.target.checked=false;alert('Remove this object interaction before making it a drop target.');return;}snapshot();if(event.target.checked){target.dropTarget={acceptsLayerIds:[],initialState:'waiting',successState:'placed'};target.required=false;}else delete target.dropTarget;refreshTargets();});
  renderDropSettings();
  const fields=panel.querySelector('#interaction-fields');
  const renderFields=()=>{
    const type=panel.querySelector('#interaction-kind').value;
    if(!type){fields.innerHTML='';return;}
    const def=target.interaction??{id:target.id,kind:type,initialState:type==='password'?'locked':type==='toggle'?'off':'closed',states:type==='toggle'?[{id:'off'},{id:'on'}]:type==='password'?[{id:'locked'},{id:'unlocked'}]:[{id:'closed'},{id:'open'}],action:{type:type==='inspect'?'inspect':type==='password'?'password':'toggle_state'}};
    target.interaction=def;def.kind=type;def.id=target.id;
    if(type==='inspect'){def.action={type:'inspect'};def.modal??={title:target.name,body:'Add the clue or message shown to the player.'};fields.innerHTML=`<label>Modal heading<input id="interaction-title" value="${escapeHtml(def.modal.title)}"></label><label>Clue / message<textarea id="interaction-body" rows="3">${escapeHtml(def.modal.body)}</textarea></label>`;}
    else if(type==='password'){def.action={type:'password'};def.initialState??='locked';def.password??={expected:'1234',successState:'unlocked',failureMessage:'Incorrect code.'};def.password.successState??='unlocked';if(def.password.successState===def.initialState)def.password.successState='unlocked';def.states=[{id:def.initialState},{id:def.password.successState}];fields.innerHTML=`<label>Passcode<input id="interaction-code" value="${escapeHtml(def.password.expected)}"></label><label>Wrong code message<input id="interaction-failure" value="${escapeHtml(def.password.failureMessage)}"></label><label>State after valid passcode<input id="interaction-success-state" value="${escapeHtml(def.password.successState)}"></label><p class="admin-hint">Use this state for scene-layer overrides or to reveal another object.</p>`;}
    else {def.action={type:'toggle_state'};if(!Array.isArray(def.states)||def.states.length!==2)def.states=[{id:'off'},{id:'on'}];def.initialState??=def.states[0].id;fields.innerHTML=`<label>Initial state<select id="interaction-initial"><option value="${def.states[0].id}">${def.states[0].id}</option><option value="${def.states[1].id}">${def.states[1].id}</option></select></label>`;fields.querySelector('#interaction-initial').value=def.initialState;}
    fields.querySelectorAll('input,textarea,select').forEach(el=>el.addEventListener('change',()=>{
      snapshot();
      if(el.id==='interaction-title')def.modal.title=el.value;
      if(el.id==='interaction-body')def.modal.body=el.value;
      if(el.id==='interaction-code')def.password.expected=el.value;
      if(el.id==='interaction-failure')def.password.failureMessage=el.value;
      if(el.id==='interaction-success-state'){
        const nextState=el.value.trim();
        if(nextState&&nextState!==def.initialState){const previousState=def.password.successState;def.password.successState=nextState;def.states[1].id=nextState;if(state.previewStates[def.id]===previousState)state.previewStates[def.id]=nextState;refreshPreviewControls();state.scene?.setPreview(state.previewStates);}
      }
      if(el.id==='interaction-initial')def.initialState=el.value;
    }));
  };
  panel.querySelector('#interaction-kind').addEventListener('change',()=>{snapshot();const type=panel.querySelector('#interaction-kind').value;target.interaction=type?{id:target.id,kind:type}:null;renderFields();refreshTargets();});
  if(displayKind)renderFields();
  fields.insertAdjacentHTML('beforeend','<div class="admin-divider"></div><p class="admin-kicker">INTERACTION CONDITION</p><label>Allow interaction when<select id="condition-condition"><option value="">Always</option><option value="object_found">An object has been found</option><option value="state_is">Another object is in a state</option></select></label><label>Object<select id="condition-object"><option value="">Select an object</option></select></label><label id="condition-state-row">Required state<select id="condition-value"><option value="">Select a state</option></select></label>');
  bindConditionFields({prefix:'condition',owner:target.interaction,key:'condition',enabled:Boolean(target.interaction)});
  panel.insertAdjacentHTML('beforeend','<div class="admin-divider"></div><p class="admin-kicker">VISIBILITY CONDITION</p><label>Show object when<select id="visibility-condition"><option value="">Always visible</option><option value="object_found">An object has been found</option><option value="state_is">Another object is in a state</option></select></label><label>Object<select id="visibility-object"><option value="">Select an object</option></select></label><label id="visibility-state-row">Required state<select id="visibility-value"><option value="">Select a state</option></select></label>');
  bindConditionFields({prefix:'visibility',owner:target,key:'visibleWhen',enabled:true});
  panel.querySelector('#target-name').addEventListener('change',e=>{snapshot();target.name=e.target.value;refreshTargets();});
  panel.querySelector('#target-required').addEventListener('change',e=>{snapshot();target.required=e.target.checked;});
  panel.querySelector('#delete-target').addEventListener('click',()=>{snapshot();const linked=currentPage().scene.layers?.find(layer=>layer.id===target.layerId);if(linked?.targetId===target.id)delete linked.targetId;currentPage().targets=currentPage().targets.filter(t=>t.id!==target.id);state.selectedId=null;refreshTargets();state.scene?.renderAreas();});
  state.scene?.renderAreas();
}
function selectTarget(id,focus=false){state.selectedId=id;if(id){state.selectedLayerId=null;setRightPanelTab('hidden');}refreshTargets();refreshLayers();if(id&&focus)state.scene?.focusTarget(id);else state.scene?.renderAreas();}
function setRightPanelTab(tab){
  state.editorMode=tab;
  if(tab==='hidden')state.selectedLayerId=null;
  else if(tab==='scene')state.selectedId=null;
  root.querySelectorAll('[data-right-tab]').forEach(button=>button.classList.toggle('active',button.dataset.rightTab===tab));
  root.querySelector('#scene-object-list').classList.toggle('hidden',tab!=='scene');
  root.querySelector('#hidden-object-list').classList.toggle('hidden',tab!=='hidden');
  state.scene?.renderAreas();
}
function updateNoSelectionProperties(){root.querySelector('#no-selection-properties')?.classList.toggle('hidden',Boolean(state.selectedId||state.selectedLayerId));}
function convertHitArea(area,type){
  if(area.type===type)return area;
  let left,top,right,bottom;
  if(area.type==='rectangle'){left=area.x;top=area.y;right=area.x+area.width;bottom=area.y+area.height;}
  else if(area.type==='ellipse'){left=area.x-area.radiusX;top=area.y-area.radiusY;right=area.x+area.radiusX;bottom=area.y+area.radiusY;}
  else{const xs=area.points.map(point=>point.x),ys=area.points.map(point=>point.y);left=Math.min(...xs);top=Math.min(...ys);right=Math.max(...xs);bottom=Math.max(...ys);}
  const width=Math.max(8,right-left),height=Math.max(8,bottom-top),x=left,y=top,cx=(left+right)/2,cy=(top+bottom)/2;
  if(type==='rectangle')return{type,x,y,width,height};
  if(type==='ellipse')return{type,x:cx,y:cy,radiusX:width/2,radiusY:height/2};
  const points=area.type==='ellipse'?Array.from({length:16},(_,i)=>{const angle=(Math.PI*2*i)/16;return{x:cx+Math.cos(angle)*width/2,y:cy+Math.sin(angle)*height/2};}):[{x,y},{x:right,y},{x:right,y:bottom},{x,y:bottom}];
  return{type:'polygon',points};
}
async function uploadBackground(event){
  const file=event.target.files[0];if(!file)return;
  if(currentPage().scene.asset&&!confirm('Replace the current background image for this page?')){event.target.value='';return;}
  if(file.size>6*1024*1024){alert('Image must be 6 MB or smaller.');return;}
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});
  try{
    const result=await adminRequest('/api/admin/assets',{method:'POST',body:JSON.stringify({data,mimeType:file.type,originalName:file.name,...assetUploadContext('background')})});
    const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=result.asset;});
    snapshot();currentPage().scene={mode:'single-image',asset:result.asset,backgroundAssetId:result.id,width:image.naturalWidth,height:image.naturalHeight,layers:currentPage().scene.layers??[]};await refreshAssets();
    if(state.game){state.game.destroy(true);state.game=null;}startCanvas();root.querySelector('#empty-scene').classList.add('hidden');
  }catch(error){alert(error.message);}finally{event.target.value='';}
}

async function uploadLayer(event){
  const file=event.target.files[0];if(!file)return;
  if(file.size>12*1024*1024){alert('Layer image must be 12 MB or smaller.');return;}
  const previewUrl=URL.createObjectURL(file);
  try{
    const dimensions=await loadImageDimensions(previewUrl);let animation=null;
    if(state.assetFolder==='animations'||confirm('Is this a spritesheet?')){
      const answer=prompt('How many frames are arranged left to right?', '2');
      if(answer===null)return;
      const frameCount=Number(answer);
      if(!Number.isInteger(frameCount)||frameCount<1||dimensions.width%frameCount!==0){alert('Frame count must be a positive whole number that divides the image width evenly.');return;}
      animation={sheetWidth:dimensions.width,sheetHeight:dimensions.height,frameWidth:dimensions.width/frameCount,frameHeight:dimensions.height,frameRate:8,loop:false,repeat:0,columns:frameCount,rows:1,frameCount};
    }
    const data=await readFileAsBase64(file),folder=state.assetFolder;
    const result=await adminRequest('/api/admin/assets',{method:'POST',body:JSON.stringify({data,mimeType:file.type,originalName:file.name,...assetUploadContext(folder,{animation})})});
    const asset={id:result.id,url:result.asset,mimeType:file.type,originalName:file.name,gameId:result.gameId,pageId:result.pageId,folder:result.folder,metadata:result.metadata};
    state.assets.unshift(asset);refreshAssetLibrary();
  }catch(error){alert(error.message);}finally{URL.revokeObjectURL(previewUrl);event.target.value='';}
}

function refreshLayers(){
  const list=root.querySelector('#layer-list'),panel=root.querySelector('#layer-properties');if(!list||!panel)return;
  const layers=currentPage().scene.layers??[];
  list.innerHTML=layers.map((layer,index)=>'<div class="scene-object-row"><button class="target-row '+(layer.id===state.selectedLayerId?'selected':'')+'" data-layer="'+index+'"><span class="target-number">▧</span><span>'+escapeHtml(layer.name)+'</span></button><button class="admin-quiet copy-layer-name" data-copy-layer="'+index+'" aria-label="Copy scene object name '+escapeHtml(layer.name)+'" title="Copy name">⧉</button><button class="delete-button scene-object-delete" data-remove-layer="'+index+'" aria-label="Delete '+escapeHtml(layer.name)+'" title="Delete object">×</button></div>').join('')||'<p class="admin-empty">No scene objects yet. Place an image from the Asset Library.</p>';
  list.querySelectorAll('[data-layer]').forEach(button=>button.addEventListener('click',()=>{state.selectedLayerId=layers[Number(button.dataset.layer)].id;state.selectedId=null;setRightPanelTab('scene');refreshLayers();refreshTargets();state.scene?.renderAreas();}));
  list.querySelectorAll('[data-copy-layer]').forEach(button=>button.addEventListener('click',async event=>{event.stopPropagation();const layer=layers[Number(button.dataset.copyLayer)];if(!layer)return;try{await copyText(layer.name);button.title='Copied';}catch{button.title='Copy failed';}}));
  list.querySelectorAll('[data-remove-layer]').forEach(button=>button.addEventListener('click',()=>removeLayer(Number(button.dataset.removeLayer))));
  const selected=layers.find(layer=>layer.id===state.selectedLayerId);
  if(!selected){panel.innerHTML='';updateNoSelectionProperties();return;}
  root.querySelector('#no-selection-properties').classList.add('hidden');
  const interactionId=state.previewInteractionId&&state.previewInteractionId!=='__base__'?state.previewInteractionId:null;
  const activeState=interactionId?state.previewStates[interactionId]:null;
  const stateOverride=interactionId&&activeState?(selected.stateOverrides?.[interactionId]?.[activeState]??{}):{};
  const transform={...selected,...stateOverride};
  panel.innerHTML='<p class="admin-kicker">SCENE OBJECT PROPERTIES</p><p class="admin-hint">'+(interactionId?'Editing the "'+escapeHtml(activeState)+'" preview state. Changes are stored only for this state.':'Editing the base layer transform.')+'</p><button id="make-hidden-object" class="admin-quiet full">＋ Create hidden object from this layer</button><label>X<input id="layer-x" type="number" value="'+(transform.x??0)+'"></label><label>Y<input id="layer-y" type="number" value="'+(transform.y??0)+'"></label><label>Scale X<input id="layer-sx" type="number" step="0.1" value="'+(transform.scaleX??1)+'"></label><label>Scale Y<input id="layer-sy" type="number" step="0.1" value="'+(transform.scaleY??1)+'"></label><label>Rotation (degrees)<input id="layer-rotation" type="number" value="'+((transform.rotation??0)*180/Math.PI)+'"></label><label class="check-label"><input id="layer-visible" type="checkbox" '+(transform.visible!==false?'checked':'')+'> Visible</label><label>Transition duration (ms)<input id="layer-duration" type="number" min="0" step="50" value="'+(transform.duration??selected.duration??420)+'"></label><p class="admin-hint">Layer order controls which scene object appears in front when objects overlap.</p><div class="section-row"><button id="layer-up" class="admin-quiet">Raise layer ↑</button><button id="layer-down" class="admin-quiet">Lower layer ↓</button></div>';
  if(interactionId)panel.insertAdjacentHTML('beforeend','<label class="check-label"><input id="sync-state-transform" type="checkbox" '+(state.syncStateTransform?'checked':'')+'> Sync position and size across states</label>');
  panel.querySelector('#sync-state-transform')?.addEventListener('change',event=>{state.syncStateTransform=event.target.checked;});
  const erasable=selected.erasable&&selected.erasable!==false?selected.erasable:null;
  panel.insertAdjacentHTML('beforeend','<label class="check-label"><input id="layer-erasable" type="checkbox" '+(erasable?'checked':'')+(selected.animation?' disabled':'')+'> Erasable cover</label><p class="admin-hint">Players can swipe to erase this layer and uncover objects beneath it.</p><div id="erasable-settings" '+(erasable?'':'hidden')+'><label>Eraser brush size<input id="layer-eraser-size" type="number" min="4" max="256" step="2" value="'+(erasable?.brushSize??44)+'"></label><label>Clear after erased (%)<input id="layer-eraser-completion" type="number" min="50" max="100" step="1" value="'+Math.round((erasable?.completion??0.9)*100)+'"></label></div>');
  panel.querySelector('#layer-erasable').addEventListener('change',event=>{snapshot();if(event.target.checked)selected.erasable={brushSize:44,completion:0.9};else delete selected.erasable;refreshLayers();});
  panel.querySelector('#layer-eraser-size')?.addEventListener('change',event=>{const value=Number(event.target.value);if(!Number.isFinite(value)||value<4||value>256){event.target.value=String(selected.erasable.brushSize??44);return;}snapshot();selected.erasable.brushSize=value;});
  panel.querySelector('#layer-eraser-completion')?.addEventListener('change',event=>{const value=Number(event.target.value);if(!Number.isFinite(value)||value<50||value>100){event.target.value=String(Math.round((selected.erasable.completion??0.9)*100));return;}snapshot();selected.erasable.completion=value/100;});
  panel.insertAdjacentHTML('beforeend','<label class="check-label"><input id="layer-draggable" type="checkbox" '+(selected.draggable?'checked':'')+'> Draggable during play</label><p class="admin-hint">Drop this object onto a configured drop target during play.</p>');
  panel.querySelector('#layer-draggable').addEventListener('change',event=>{snapshot();selected.draggable=event.target.checked;if(!selected.draggable)for(const target of currentPage().targets)if(target.dropTarget)target.dropTarget.acceptsLayerIds=(target.dropTarget.acceptsLayerIds??[]).filter(id=>id!==selected.id);refreshTargets();refreshLayers();});
  if(selected.draggable){panel.insertAdjacentHTML('beforeend','<label class="check-label"><input id="layer-restore-failed-drop" type="checkbox" '+(selected.restoreAfterFailedDrop!==false?'checked':'')+'> Restore to origin after an unsuccessful drop</label>');panel.querySelector('#layer-restore-failed-drop').addEventListener('change',event=>{snapshot();selected.restoreAfterFailedDrop=event.target.checked;});}
  if(selected.animation){
    const animation=selected.animation;
    const frameCount=animation.frameCount??Math.max(1,(animation.columns??1)*(animation.rows??1));
    const triggerTargets=currentPage().targets.filter(target=>!target.interaction||target.interaction.kind==='toggle');
    const linkedTarget=triggerTargets.find(target=>target.id===selected.targetId||target.layerId===selected.id);
    const triggerTargetId=animation.triggerTargetId??linkedTarget?.id??'';
    const triggerTarget=triggerTargets.find(target=>target.id===triggerTargetId);
    const triggerFrameField=triggerTarget?.interaction?.kind==='toggle'?'<label>Frame while trigger is toggled on<input id="layer-trigger-frame" type="number" min="1" max="'+frameCount+'" step="1" value="'+(animation.triggerFrame===undefined?'':animation.triggerFrame+1)+'"></label>':'<label>Frame after object is found (optional)<input id="layer-frame-on-found" type="number" min="1" max="'+frameCount+'" step="1" value="'+(animation.frameOnFound===undefined?'':animation.frameOnFound+1)+'"></label>';
    panel.insertAdjacentHTML('beforeend','<section class="target-properties"><p class="admin-kicker">SPRITESHEET</p><label>Frames left to right<input id="layer-frame-count" type="number" min="1" step="1" value="'+frameCount+'"></label><label>Frames per second<input id="layer-fps" type="number" min="0.1" step="0.1" value="'+(animation.frameRate??8)+'"></label><label>Frame to show in this state<input id="layer-frame" type="number" min="1" max="'+frameCount+'" step="1" value="'+((stateOverride.frame??selected.frame??0)+1)+'"></label><label class="check-label"><input id="layer-loop" type="checkbox" '+((animation.loop??(animation.repeat<0))?'checked':'')+'> Loop animation</label><label>Hidden object trigger<select id="layer-frame-trigger"><option value="">None</option>'+triggerTargets.map(target=>'<option value="'+escapeHtml(target.id)+'" '+(target.id===triggerTargetId?'selected':'')+'>'+escapeHtml(target.name)+'</option>').join('')+'</select></label>'+triggerFrameField+'<p class="admin-hint">This trigger is optional for page completion. Toggle targets switch to the chosen frame on the first hit and return to the configured state frame on the next hit.</p></section>');
    panel.querySelector('#layer-frame').addEventListener('change',event=>{const value=Number(event.target.value);if(!Number.isInteger(value)||value<1||value>frameCount){event.target.value=String((stateOverride.frame??selected.frame??0)+1);return;}snapshot();setTransform('frame',value-1);state.scene?.applyPreview();refreshLayers();});
    panel.querySelector('#layer-frame-count').addEventListener('change',event=>{const value=Number(event.target.value),sheetWidth=animation.sheetWidth??animation.frameWidth*(animation.columns??frameCount);if(!Number.isInteger(value)||value<1||sheetWidth%value!==0){alert('Frame count must divide the spritesheet width evenly.');event.target.value=String(frameCount);return;}snapshot();animation.sheetWidth=sheetWidth;animation.sheetHeight??=animation.frameHeight;animation.frameCount=value;animation.frameWidth=sheetWidth/value;animation.frameHeight=animation.sheetHeight;animation.columns=value;animation.rows=1;selected.width=animation.frameWidth;selected.height=animation.frameHeight;selected.frame=Math.min(selected.frame??0,value-1);for(const overrides of Object.values(selected.stateOverrides??{}))for(const state of Object.values(overrides))if(Number.isInteger(state.frame))state.frame=Math.min(state.frame,value-1);if(Number.isInteger(animation.frameOnFound))animation.frameOnFound=Math.min(animation.frameOnFound,value-1);if(Number.isInteger(animation.triggerFrame))animation.triggerFrame=Math.min(animation.triggerFrame,value-1);syncLinkedTarget(selected);state.scene?.updateLayerAnimation(selected,{rebuildFrames:true});refreshLayers();});
    panel.querySelector('#layer-fps').addEventListener('change',event=>{const value=Number(event.target.value);if(!Number.isFinite(value)||value<=0){event.target.value=String(animation.frameRate??8);return;}snapshot();animation.frameRate=value;state.scene?.updateLayerAnimation(selected);refreshLayers();});
    panel.querySelector('#layer-loop').addEventListener('change',event=>{snapshot();animation.loop=event.target.checked;animation.repeat=event.target.checked?-1:0;state.scene?.updateLayerAnimation(selected);refreshLayers();});
    panel.querySelector('#layer-frame-trigger').addEventListener('change',event=>{snapshot();const target=triggerTargets.find(item=>item.id===event.target.value);if(target){animation.triggerTargetId=target.id;target.required=false;}else delete animation.triggerTargetId;if(target?.interaction?.kind==='toggle')delete animation.frameOnFound;else delete animation.triggerFrame;if(!target)delete animation.frameOnFound;refreshTargets();refreshLayers();state.scene?.applyPreview();});
    panel.querySelector('#layer-frame-on-found')?.addEventListener('change',event=>{const value=event.target.value===''?null:Number(event.target.value);if(value!==null&&(!Number.isInteger(value)||value<1||value>frameCount)){event.target.value=animation.frameOnFound===undefined?'':String(animation.frameOnFound+1);return;}snapshot();if(value===null)delete animation.frameOnFound;else{animation.frameOnFound=value-1;const target=triggerTargets.find(item=>item.id===(animation.triggerTargetId??linkedTarget?.id));if(target){animation.triggerTargetId=target.id;target.required=false;}}refreshTargets();state.scene?.applyPreview();});
    panel.querySelector('#layer-trigger-frame')?.addEventListener('change',event=>{const value=event.target.value===''?null:Number(event.target.value);if(value!==null&&(!Number.isInteger(value)||value<1||value>frameCount)){event.target.value=animation.triggerFrame===undefined?'':String(animation.triggerFrame+1);return;}snapshot();if(value===null)delete animation.triggerFrame;else animation.triggerFrame=value-1;state.scene?.applyPreview();});
  }
  panel.querySelector('#make-hidden-object').addEventListener('click',()=>createTargetFromLayer(selected));
  const setTransform=(key,value)=>{if(interactionId&&activeState){selected.stateOverrides??={};selected.stateOverrides[interactionId]??={};const target=currentPage().targets.find(item=>item.interaction?.id===interactionId),stateIds=target?.interaction?.states?.map(item=>item.id)??[activeState],sync=state.syncStateTransform&&['x','y','scaleX','scaleY'].includes(key);for(const stateId of(sync?stateIds:[activeState])){selected.stateOverrides[interactionId][stateId]??={};selected.stateOverrides[interactionId][stateId][key]=value;}}else selected[key]=value;};
  const bind=(id,key,convert=value=>Number(value))=>panel.querySelector('#'+id).addEventListener('change',event=>{snapshot();setTransform(key,convert(event.target.value));if(!interactionId)syncLinkedTarget(selected);state.scene?.applyPreview();refreshTargets();refreshLayers();});
  bind('layer-x','x');bind('layer-y','y');bind('layer-sx','scaleX');bind('layer-sy','scaleY');bind('layer-rotation','rotation',value=>Number(value)*Math.PI/180);bind('layer-duration','duration');
  panel.querySelector('#layer-visible').addEventListener('change',event=>{snapshot();setTransform('visible',event.target.checked);state.scene?.applyPreview();refreshLayers();});
  panel.querySelector('#layer-up').addEventListener('click',()=>moveLayer(layers.indexOf(selected),1));
  panel.querySelector('#layer-down').addEventListener('click',()=>moveLayer(layers.indexOf(selected),-1));
}
function removeLayer(index){
  const layer=(currentPage().scene.layers??[])[index];if(!layer)return;
  if(!confirm('Delete this scene object and its linked hidden object? The uploaded asset will remain in the library.'))return;
  snapshot();currentPage().targets=currentPage().targets.filter(target=>target.layerId!==layer.id);currentPage().scene.layers=currentPage().scene.layers.filter(item=>item.id!==layer.id);
  state.selectedLayerId=null;state.selectedId=null;state.scene?.syncLayers();refreshLayers();refreshTargets();
}
function moveLayer(index,delta){const layers=currentPage().scene.layers??[];const next=index+delta;if(next<0||next>=layers.length)return;snapshot();[layers[index],layers[next]]=[layers[next],layers[index]];layers.forEach((layer,i)=>layer.depth=i+1);state.scene?.syncLayers();refreshLayers();}
async function uploadAudio(event){const file=event.target.files[0];if(!file)return;if(file.size>12*1024*1024){alert('Audio must be 12 MB or smaller.');return;}const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});try{await adminRequest('/api/admin/assets',{method:'POST',body:JSON.stringify({data,mimeType:file.type,originalName:file.name,...assetUploadContext('audio')})});await refreshAssets();}catch(error){alert(error.message);}}
function refreshAudioAssets(){const list=root.querySelector('#audio-list');if(!list)return;list.innerHTML=state.assets.filter(a=>a.mimeType.startsWith('audio/')).map(a=>'<div class="target-row"><span>♫</span><span>'+escapeHtml(a.originalName)+'</span><button data-sound="'+escapeHtml(a.id)+'">Use</button><button class="asset-delete" data-delete-asset="'+escapeHtml(a.id)+'">Delete</button></div>').join('')||'<p class="admin-hint">No sound files uploaded yet.</p>';list.querySelectorAll('[data-sound]').forEach(button=>button.addEventListener('click',()=>{const target=currentPage().targets.find(t=>t.id===state.selectedId);if(!target){alert('Select an object first.');return;}snapshot();target.interaction??={id:target.id,kind:'toggle',initialState:'off',states:[{id:'off'},{id:'on'}],action:{type:'toggle_state'}};target.interaction.sound=state.assets.find(a=>a.id===button.dataset.sound)?.url;target.interaction.soundAssetId=button.dataset.sound;alert('Sound assigned to '+target.name+'. Save the draft to keep this change.');}));list.querySelectorAll('[data-delete-asset]').forEach(button=>button.addEventListener('click',()=>deleteAsset(button.dataset.deleteAsset)));}
async function uploadFont(event){const file=event.target.files[0];if(!file)return;if(file.size>12*1024*1024){alert('Font must be 12 MB or smaller.');return;}const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});try{await adminRequest('/api/admin/assets',{method:'POST',body:JSON.stringify({data,mimeType:'font/woff2',originalName:file.name,...assetUploadContext('fonts')})});await refreshAssets();}catch(error){alert(error.message);}}
function refreshFontAssets(){const list=root.querySelector('#font-list');if(!list)return;list.innerHTML=state.assets.filter(a=>a.mimeType==='font/woff2').map(a=>'<div class="target-row"><span>Aa</span><span>'+escapeHtml(a.originalName)+'</span><button class="asset-delete" data-delete-asset="'+escapeHtml(a.id)+'">Delete</button></div>').join('')||'<p class="admin-hint">No WOFF2 fonts uploaded yet.</p>';list.querySelectorAll('[data-delete-asset]').forEach(button=>button.addEventListener('click',()=>deleteAsset(button.dataset.deleteAsset)));}
async function deleteAsset(id){
  const asset=state.assets.find(item=>item.id===id);
  if(!asset)return;
  const draftJson=JSON.stringify(state.draft);
  if(draftJson.includes(id)||draftJson.includes(asset.url)){
    alert('This asset is still used by the current draft. Remove its background or scene layer first, then save the draft before deleting it.');
    return;
  }
  if(!confirm('Delete uploaded file "'+asset.originalName+'" from the asset library?'))return;
  try{
    await adminRequest('/api/admin/assets/'+encodeURIComponent(id),{method:'DELETE'});
    await refreshAssets();
  }catch(error){
    const refs=error.details?.length?error.details.join('\\n'):'';
    alert(error.message+(refs?'\\n\\nUsed at:\\n'+refs:''));
  }
}
async function saveDraft(){
  try{await adminRequest('/api/admin/draft',{method:'PUT',body:JSON.stringify(state.draft)});state.dirty=false;state.games=(await adminRequest('/api/admin/games')).games;updateSaveState();root.querySelector('#save-state').textContent='Saved just now';}
  catch(error){alert([error.message,...(error.details??[])].join('\n'));}
}
function undo(){if(!state.history.length)return;state.future.push(clone(state.draft));state.draft=state.history.pop();state.selectedId=null;renderEditor();if(state.game)state.game.destroy(true);state.game=null;startCanvas();}
function redo(){if(!state.future.length)return;state.history.push(clone(state.draft));state.draft=state.future.pop();state.selectedId=null;renderEditor();if(state.game)state.game.destroy(true);state.game=null;startCanvas();}
function previewPage(){sessionStorage.setItem('yhm:preview',JSON.stringify({title:state.draft.title,pages:[currentPage()],start_page_id:currentPage().id}));window.open('/preview.html','_blank');}
async function boot(){
  try{await adminRequest('/api/admin/session');await bootEditor();}
  catch(error){if(error.status===401)renderLogin();else renderLogin(error.message);}
}
boot();
