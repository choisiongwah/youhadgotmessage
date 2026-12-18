import Phaser from 'phaser';
import { createInteractionState, isObjectVisible } from '@yhm/shared';

export class EditorScene extends Phaser.Scene {
  constructor({ draft, onSelect, onChange, onSelectLayer=()=>{}, onLayerChange=()=>{}, onZoomChange=()=>{}, getTool, getSelectedId, getSelectedLayerId=()=>null, getPreviewStates=()=>({}), getPreviewLighting=()=> 'day', getPreviewInteractionId=()=>null }) {
    super('EditorScene');
    Object.assign(this,{draft,onSelect,onChange,onSelectLayer,onLayerChange,onZoomChange,getTool,getSelectedId,getSelectedLayerId,getPreviewStates,getPreviewLighting,getPreviewInteractionId});
    this.layerObjects=new Map();this.drag=null;this.graphics=null;this.vertices=[];
    this.interactionStates=createInteractionState((draft.pages[0].targets??[]).filter(t=>t.interaction).map(t=>t.interaction));
  }
  preload(){
    const scene=this.draft.pages[0].scene;
    if(scene.asset)this.load.image('editor-background',scene.asset);
    (scene.layers??[]).forEach((layer,i)=>{if(layer.asset){if(layer.animation)this.load.spritesheet('editor-layer-'+i,layer.asset,{frameWidth:layer.animation.frameWidth,frameHeight:layer.animation.frameHeight});else this.load.image('editor-layer-'+i,layer.asset);}});
  }
  create(){
    this.graphics=this.add.graphics().setDepth(100000);
    const scene=this.draft.pages[0].scene;
    if(this.textures.exists('editor-background'))this.add.image(0,0,'editor-background').setOrigin(0).setDisplaySize(scene.width,scene.height).setDepth(0);
    (scene.layers??[]).forEach((layer,i)=>{
      if(!this.textures.exists('editor-layer-'+i))return;
      const object=layer.animation?this.add.sprite(layer.x??0,layer.y??0,'editor-layer-'+i,0).setOrigin(0).setDepth(layer.depth??i+1):this.add.image(layer.x??0,layer.y??0,'editor-layer-'+i).setOrigin(0).setDepth(layer.depth??i+1);
      object.setScale(layer.scaleX??1,layer.scaleY??1).setRotation(layer.rotation??0).setVisible(layer.visible!==false);
      if(layer.animation){const key='editor-layer-animation-'+i;if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('editor-layer-'+i),frameRate:layer.animation.frameRate??8,repeat:layer.animation.repeat??-1});object.play(key);}
      this.layerObjects.set(layer.id,object);
    });
    this.createDemoArtwork();
    this.previewOverlay=this.add.rectangle(scene.width/2,scene.height/2,scene.width,scene.height,0x101827,1).setOrigin(.5).setDepth(99999);
    this.applyPreview();
    this.input.on('pointerdown',p=>this.pointerDown(p));
    this.input.on('pointermove',p=>this.pointerMove(p));
    this.input.on('pointerup',p=>this.pointerUp(p));
    this.input.on('pointerupoutside',p=>this.pointerUp(p));
    this.input.on('wheel',(pointer,over,deltaX,deltaY)=>this.zoomAtPointer(pointer,deltaY));
    this.onZoomChange(this.cameras.main.zoom);
    this.renderAreas();
  }
  createDemoArtwork(){
    if(this.draft.id!=='demo-hidden-room')return;
    const left=this.add.container(600,475).setDepth(42),lg=this.add.graphics();
    lg.fillStyle(0x986b4d,1);lg.fillRoundedRect(0,0,125,175,12);lg.lineStyle(9,0x704b36,1);lg.strokeRoundedRect(0,0,125,175,12);lg.lineStyle(5,0xd0aa79,.8);lg.strokeRect(13,14,99,145);lg.fillStyle(0xe2c18a,1);lg.fillCircle(104,88,7);left.add(lg);
    const right=this.add.container(850,475).setDepth(42),rg=this.add.graphics();
    rg.fillStyle(0x986b4d,1);rg.fillRoundedRect(-125,0,125,175,12);rg.lineStyle(9,0x704b36,1);rg.strokeRoundedRect(-125,0,125,175,12);rg.lineStyle(5,0xd0aa79,.8);rg.strokeRect(-112,14,99,145);rg.fillStyle(0xe2c18a,1);rg.fillCircle(-104,88,7);right.add(rg);
    const key=this.add.container(725,555).setDepth(44),kg=this.add.graphics();kg.lineStyle(12,0xe5bd58,1);kg.strokeCircle(0,0,19);kg.lineBetween(18,0,72,0);kg.lineBetween(54,0,54,17);kg.lineBetween(68,0,68,13);key.add(kg);
    const drawer=this.add.container(405,780).setDepth(46),dg=this.add.graphics();dg.fillStyle(0xa97856,1);dg.fillRect(0,0,150,48);dg.lineStyle(7,0x765139,1);dg.strokeRect(0,0,150,48);dg.fillStyle(0xe0c28b,1);dg.fillRoundedRect(65,17,20,9,4);drawer.add(dg);
    const letter=this.add.container(470,835).setDepth(45),ng=this.add.graphics();ng.fillStyle(0xf4e5c6,1);ng.fillRect(0,0,105,75);ng.lineStyle(4,0xb79b70,1);ng.strokeRect(0,0,105,75);ng.lineStyle(3,0x8c7659,1);ng.lineBetween(14,20,90,20);ng.lineBetween(14,34,85,34);ng.lineBetween(14,48,70,48);letter.add(ng);
    const token=this.add.container(770,900).setDepth(48),tg=this.add.graphics();tg.fillStyle(0xf0ca69,1);tg.fillPoints([{x:0,y:-28},{x:9,y:-9},{x:29,y:0},{x:9,y:9},{x:0,y:29},{x:-9,y:9},{x:-29,y:0},{x:-9,y:-9}],true);tg.lineStyle(5,0x9e773a,1);tg.strokeCircle(0,0,23);token.add(tg);
    this.demoArtwork={left,right,key,drawer,letter,token};
  }
  setPreview(states,lighting){this.previewStates=states??{};this.previewLighting=lighting??'day';this.applyPreview(true);this.renderAreas();}
  zoomBy(factor){
    if(!this.cameras?.main)return;
    const camera=this.cameras.main,center=camera.getWorldPoint(camera.x+camera.width/2,camera.y+camera.height/2);
    camera.setZoom(Phaser.Math.Clamp(camera.zoom*factor,.5,4));
    camera.setScroll(center.x-camera.width/(2*camera.zoom),center.y-camera.height/(2*camera.zoom));
    this.onZoomChange(camera.zoom);
  }
  zoomAtPointer(pointer,deltaY){
    if(!this.cameras?.main)return;
    const camera=this.cameras.main,world=camera.getWorldPoint(pointer.x,pointer.y);
    camera.setZoom(Phaser.Math.Clamp(camera.zoom*(deltaY<0?1.12:1/1.12),.5,4));
    camera.setScroll(world.x-(pointer.x-camera.x)/camera.zoom,world.y-(pointer.y-camera.y)/camera.zoom);
    this.onZoomChange(camera.zoom);
  }
  resetCamera(){if(!this.cameras?.main)return;this.cameras.main.setZoom(1).setScroll(0,0);this.onZoomChange(1);}
  applyPreview(animate=false){
    const states={...this.interactionStates,...this.getPreviewStates(),...(this.previewStates??{})};
    for(const target of this.draft.pages[0].targets??[])if(target.interaction&&states[target.interaction.id]===undefined)states[target.interaction.id]=target.interaction.initialState??target.interaction.states?.[0]?.id;
    const stateChanged=Object.entries(states).some(([id,value])=>this.previewStateSnapshot?.[id]!==value);
    this.previewStateSnapshot=states;
    for(const layer of this.draft.pages[0].scene.layers??[]){const object=this.layerObjects.get(layer.id);if(!object)continue;let transform={};for(const [interactionId,stateId] of Object.entries(states))Object.assign(transform,layer.stateOverrides?.[interactionId]?.[stateId]??{});const x=transform.x??layer.x??0,y=transform.y??layer.y??0,sx=transform.scaleX??layer.scaleX??1,sy=transform.scaleY??layer.scaleY??1,rotation=transform.rotation??layer.rotation??0;if(animate&&stateChanged){this.tweens.killTweensOf(object);this.tweens.add({targets:object,x,y,scaleX:sx,scaleY:sy,angle:rotation*180/Math.PI,duration:transform.duration??layer.duration??420,ease:transform.ease??'Cubic.easeInOut'});}else object.setPosition(x,y).setScale(sx,sy).setRotation(rotation);object.setVisible((transform.visible??layer.visible)!==false);}
    const open=states.cupboard==='open',drawerOpen=states.drawer==='open',safeOpen=states.safe==='unlocked';
    if(this.demoArtwork){const leftAngle=open?-72:0,rightAngle=open?72:0,drawerY=drawerOpen?835:780;const cupboardTransition=this.draft.pages[0].targets.find(target=>target.id==='cupboard')?.interaction?.transition??{duration:420,ease:'Cubic.easeInOut'},drawerTransition=this.draft.pages[0].targets.find(target=>target.id==='drawer')?.interaction?.transition??{duration:300,ease:'Cubic.easeOut'};if(animate&&stateChanged){for(const object of [this.demoArtwork.left,this.demoArtwork.right,this.demoArtwork.drawer])this.tweens.killTweensOf(object);this.tweens.add({targets:this.demoArtwork.left,angle:leftAngle,duration:cupboardTransition.duration??420,ease:cupboardTransition.ease??'Cubic.easeInOut'});this.tweens.add({targets:this.demoArtwork.right,angle:rightAngle,duration:cupboardTransition.duration??420,ease:cupboardTransition.ease??'Cubic.easeInOut'});this.tweens.add({targets:this.demoArtwork.drawer,y:drawerY,duration:drawerTransition.duration??300,ease:drawerTransition.ease??'Cubic.easeOut'});}else{this.demoArtwork.left.setAngle(leftAngle);this.demoArtwork.right.setAngle(rightAngle);this.demoArtwork.drawer.setY(drawerY);}this.demoArtwork.key.setVisible(open);this.demoArtwork.letter.setVisible(drawerOpen);this.demoArtwork.token.setVisible(safeOpen);}
    const night=(this.previewLighting??this.getPreviewLighting())==='night'||states['day-night']==='night';if(animate&&stateChanged&&this.previewOverlay)this.tweens.add({targets:this.previewOverlay,alpha:night?.34:0,duration:220});else this.previewOverlay?.setAlpha(night?.34:0);
  }
  pointerDown(pointer){
    const point={x:pointer.worldX,y:pointer.worldY},tool=this.getTool();
    if(tool==='polygon'){this.vertices.push(point);this.renderAreas();return;}
    if(tool!=='select'){this.drag={start:point,current:point,tool};return;}
    const layers=this.draft.pages[0].scene.layers??[];
    const selectedLayer=layers.find(l=>l.id===this.getSelectedLayerId());
    const selectedObject=selectedLayer&&this.layerObjects.get(selectedLayer.id);
    if(selectedLayer&&selectedObject){
      const handle=resizeHandleFromBounds(selectedObject.getBounds(),point);
      if(handle){this.drag={kind:'layer',mode:'resize',handle,start:point,current:point,layerId:selectedLayer.id,original:{x:selectedObject.x,y:selectedObject.y,scaleX:selectedObject.scaleX,scaleY:selectedObject.scaleY,bounds:plainBounds(selectedObject.getBounds())}};return;}
      if(selectedObject.getBounds().contains(point.x,point.y)){this.drag={kind:'layer',mode:'move',start:point,current:point,layerId:selectedLayer.id,original:{x:selectedObject.x,y:selectedObject.y}};return;}
    }
    const layer=[...layers].reverse().find(l=>l.visible!==false&&this.layerObjects.get(l.id)?.getBounds().contains(point.x,point.y));
    if(layer){this.onSelectLayer(layer.id);this.drag={kind:'layer',mode:'move',start:point,current:point,layerId:layer.id,original:{x:this.layerObjects.get(layer.id).x,y:this.layerObjects.get(layer.id).y}};return;}
    const selected=this.draft.pages[0].targets.find(t=>t.id===this.getSelectedId());
    if(selected){
      const vertex=selected.hitArea.type==='polygon'?nearVertex(selected.hitArea,point):null;
      const handle=resizeHandle(selected.hitArea,point);
      if(vertex!==null){this.drag={kind:'target',mode:'vertex',start:point,current:point,targetId:selected.id,vertex,original:structuredClone(selected.hitArea)};return;}
      if(handle){this.drag={kind:'target',mode:'resize',handle,start:point,current:point,targetId:selected.id,original:structuredClone(selected.hitArea)};return;}
      if(hit(selected.hitArea,point)){this.drag={kind:'target',mode:'move',start:point,current:point,targetId:selected.id,original:structuredClone(selected.hitArea)};return;}
    }
    const target=this.draft.pages[0].targets.filter(t=>hit(t.hitArea,point)).sort((a,b)=>distanceToAreaCenter(a.hitArea,point)-distanceToAreaCenter(b.hitArea,point))[0];
    if(target){this.onSelect(target.id);this.drag={kind:'target',mode:'move',start:point,current:point,targetId:target.id,original:structuredClone(target.hitArea)};return;}
    this.onSelect(null);this.onSelectLayer(null);
    this.drag={kind:'pan',start:point,current:point,screenX:pointer.x,screenY:pointer.y,scrollX:this.cameras.main.scrollX,scrollY:this.cameras.main.scrollY};
  }
  pointerMove(pointer){
    if(!this.drag)return;
    this.drag.current={x:pointer.worldX,y:pointer.worldY};
    const dx=this.drag.current.x-this.drag.start.x,dy=this.drag.current.y-this.drag.start.y;
    if(this.drag.kind==='pan'){
      const camera=this.cameras.main;camera.setScroll(this.drag.scrollX-(pointer.x-this.drag.screenX)/camera.zoom,this.drag.scrollY-(pointer.y-this.drag.screenY)/camera.zoom);
      this.renderAreas();return;
    }
    if(this.drag.kind==='layer'){
      const layer=this.draft.pages[0].scene.layers.find(l=>l.id===this.drag.layerId),object=this.layerObjects.get(this.drag.layerId);
      if(!layer||!object)return;
      if(this.drag.mode==='move')object.setPosition(this.drag.original.x+dx,this.drag.original.y+dy);
      else resizeLayerObject(object,this.drag.original,this.drag.handle,this.drag.current);
    }
    this.renderAreas();
  }
  pointerUp(pointer){
    if(!this.drag)return;
    const drag=this.drag;this.drag=null;const end={x:pointer.worldX,y:pointer.worldY};
    const dx=end.x-drag.start.x,dy=end.y-drag.start.y;
    if(drag.kind==='target'){
      const target=this.draft.pages[0].targets.find(t=>t.id===drag.targetId);
      if(target){this.onChange();if(drag.mode==='move')target.hitArea=moveArea(drag.original,dx,dy);else if(drag.mode==='vertex'){const points=[...drag.original.points];points[drag.vertex]={x:end.x,y:end.y};target.hitArea={...drag.original,points};}else target.hitArea=resizeAreaFromHandle(drag.original,drag.handle,end);}
    }else if(drag.kind==='layer'){
      const layer=this.draft.pages[0].scene.layers.find(l=>l.id===drag.layerId),object=this.layerObjects.get(drag.layerId);
      if(layer&&object){this.onLayerChange('before',layer);const interactionId=this.getPreviewInteractionId();const activeState=interactionId?this.previewStates[interactionId]:null;let target=layer;if(interactionId&&activeState){layer.stateOverrides??={};layer.stateOverrides[interactionId]??={};layer.stateOverrides[interactionId][activeState]??={};target=layer.stateOverrides[interactionId][activeState];}if(drag.mode==='move'){target.x=drag.original.x+dx;target.y=drag.original.y+dy;}else{const sx=object.scaleX,sy=object.scaleY;target.x=object.x;target.y=object.y;target.scaleX=sx;target.scaleY=sy;}this.onLayerChange('after',layer);}
    }else if(drag.kind==='pan'){
      this.renderAreas();return;
    }else{
      const x=Math.min(drag.start.x,end.x),y=Math.min(drag.start.y,end.y),w=Math.abs(dx),h=Math.abs(dy);
      if(w>=8&&h>=8){const hitArea=drag.tool==='ellipse'?{type:'ellipse',x:(drag.start.x+end.x)/2,y:(drag.start.y+end.y)/2,radiusX:w/2,radiusY:h/2}:{type:'rectangle',x,y,width:w,height:h};this.onChange();const id='target-'+crypto.randomUUID();this.draft.pages[0].targets.push({id,name:'New object',required:true,hitArea});this.onSelect(id);}
    }
    this.renderAreas();
  }
  finishPolygon(){
    if(this.vertices.length<3)return false;
    this.onChange();const id='target-'+crypto.randomUUID();
    this.draft.pages[0].targets.push({id,name:'New object',required:true,hitArea:{type:'polygon',points:this.vertices}});
    this.vertices=[];this.onSelect(id);this.renderAreas();return true;
  }
  focusTarget(id){
    const target=this.draft.pages[0].targets.find(t=>t.id===id);if(!target)return;
    const b=areaBounds(target.hitArea),w=Math.max(1,b.right-b.left),h=Math.max(1,b.bottom-b.top);
    this.cameras.main.setZoom(Phaser.Math.Clamp(Math.min(this.scale.width/(w*3),this.scale.height/(h*3)),.7,2.2));
    this.cameras.main.centerOn((b.left+b.right)/2,(b.top+b.bottom)/2);this.renderAreas();
  }
  renderAreas(){
    if(!this.graphics)return;const g=this.graphics;g.clear();
    const selectedLayer=this.draft.pages[0].scene.layers.find(l=>l.id===this.getSelectedLayerId());
    if(selectedLayer){const obj=this.layerObjects.get(selectedLayer.id);if(obj&&selectedLayer.visible!==false){const b=obj.getBounds();drawSelectionBox(g,b,0x72b7ff);}}
    for(const target of this.draft.pages[0].targets){
      const selected=target.id===this.getSelectedId();
      const visible=isObjectVisible(target,{states:this.previewStateSnapshot??this.interactionStates,foundObjectIds:[]});
      g.lineStyle(selected?1:0.75,selected?0xffd166:0x38b99a,selected?1:visible?.38:.12);
      g.fillStyle(selected?0xffb44a:0x40c8a4,selected?.2:visible?.035:.012);drawArea(g,target.hitArea);
      if(selected){
        const b=areaBounds(target.hitArea);for(const p of Object.values(handles(b)))drawHandle(g,p.x,p.y,0xffd166);
        if(target.hitArea.type==='polygon')for(const p of target.hitArea.points)drawHandle(g,p.x,p.y,0xfff0b3);
      }
    }
    if(this.drag?.kind==='target'){
      const a=this.drag.original,d=this.drag.current,dx=d.x-this.drag.start.x,dy=d.y-this.drag.start.y;
      const preview=this.drag.mode==='move'?moveArea(a,dx,dy):this.drag.mode==='vertex'?{...a,points:a.points.map((p,i)=>i===this.drag.vertex?d:p)}:resizeAreaFromHandle(a,this.drag.handle,d);
      g.lineStyle(3,0xffffff,.95);drawArea(g,preview);
    }
    if(this.drag?.kind==='layer'){const obj=this.layerObjects.get(this.drag.layerId);if(obj)drawSelectionBox(g,obj.getBounds(),0x72b7ff);}
    if(this.drag&&this.drag.kind==='draw'){const a=this.drag.start,b=this.drag.current;g.lineStyle(2,0xf2bd63,1);g.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y));}
    if(this.vertices.length){g.lineStyle(2,0xffb44a,1);g.beginPath();g.moveTo(this.vertices[0].x,this.vertices[0].y);for(const p of this.vertices.slice(1))g.lineTo(p.x,p.y);g.strokePath();for(const p of this.vertices)drawHandle(g,p.x,p.y,0xffb44a);}
  }
}
function distanceToAreaCenter(a,p){const b=areaBounds(a);return Math.hypot((b.left+b.right)/2-p.x,(b.top+b.bottom)/2-p.y);}
function areaBounds(a){if(a.type==='rectangle')return{left:a.x,top:a.y,right:a.x+a.width,bottom:a.y+a.height};if(a.type==='ellipse')return{left:a.x-a.radiusX,top:a.y-a.radiusY,right:a.x+a.radiusX,bottom:a.y+a.radiusY};const xs=a.points.map(p=>p.x),ys=a.points.map(p=>p.y);return{left:Math.min(...xs),top:Math.min(...ys),right:Math.max(...xs),bottom:Math.max(...ys)};}
function hit(a,p){if(a.type==='rectangle')return p.x>=a.x&&p.x<=a.x+a.width&&p.y>=a.y&&p.y<=a.y+a.height;if(a.type==='ellipse')return((p.x-a.x)/a.radiusX)**2+((p.y-a.y)/a.radiusY)**2<=1;let inside=false;for(let i=0,j=a.points.length-1;i<a.points.length;j=i++){const x=a.points[i],y=a.points[j];if((x.y>p.y)!==(y.y>p.y)&&p.x<(y.x-x.x)*(p.y-x.y)/(y.y-x.y)+x.x)inside=!inside;}return inside;}
function moveArea(a,dx,dy){return a.type==='polygon'?{...a,points:a.points.map(p=>({x:p.x+dx,y:p.y+dy}))}:{...a,x:a.x+dx,y:a.y+dy};}
function nearVertex(a,p){const i=a.points.findIndex(v=>Math.hypot(v.x-p.x,v.y-p.y)<=14);return i<0?null:i;}
function handles(b){const cx=(b.left+b.right)/2,cy=(b.top+b.bottom)/2;return{nw:{x:b.left,y:b.top},n:{x:cx,y:b.top},ne:{x:b.right,y:b.top},e:{x:b.right,y:cy},se:{x:b.right,y:b.bottom},s:{x:cx,y:b.bottom},sw:{x:b.left,y:b.bottom},w:{x:b.left,y:cy}};}
function resizeHandle(a,p){return resizeHandleFromBounds(areaBounds(a),p);}
function resizeHandleFromBounds(b,p){for(const [name,v] of Object.entries(handles(b)))if(Math.hypot(v.x-p.x,v.y-p.y)<=15)return name;return null;}
function resizeAreaFromHandle(a,name,p){const b=areaBounds(a),h=handles(b),v=h[name];let left=b.left,right=b.right,top=b.top,bottom=b.bottom;if(name.includes('w'))left=p.x;if(name.includes('e'))right=p.x;if(name.includes('n'))top=p.y;if(name.includes('s'))bottom=p.y;const width=Math.max(8,right-left),height=Math.max(8,bottom-top),sx=width/Math.max(1,b.right-b.left),sy=height/Math.max(1,b.bottom-b.top);const nx=name.includes('w')?b.right-width:b.left,ny=name.includes('n')?b.bottom-height:b.top;if(a.type==='polygon')return{...a,points:a.points.map(q=>({x:nx+(q.x-b.left)*sx,y:ny+(q.y-b.top)*sy}))};if(a.type==='ellipse')return{...a,x:(nx+nx+width)/2,y:(ny+ny+height)/2,radiusX:width/2,radiusY:height/2};return{...a,x:nx,y:ny,width,height};}
function drawArea(g,a){if(a.type==='rectangle'){g.fillRect(a.x,a.y,a.width,a.height);g.strokeRect(a.x,a.y,a.width,a.height);}else if(a.type==='ellipse'){g.fillEllipse(a.x,a.y,a.radiusX*2,a.radiusY*2);g.strokeEllipse(a.x,a.y,a.radiusX*2,a.radiusY*2);}else if(a.type==='polygon'&&a.points.length){g.beginPath();g.moveTo(a.points[0].x,a.points[0].y);for(const p of a.points.slice(1))g.lineTo(p.x,p.y);g.closePath();g.fillPath();g.strokePath();}}
function drawHandle(g,x,y,color){g.fillStyle(color,1);g.fillCircle(x,y,1.5);}
function drawSelectionBox(g,b,color){g.lineStyle(.75,color,.95);g.strokeRect(b.left,b.top,b.right-b.left,b.bottom-b.top);for(const p of Object.values(handles(b)))drawHandle(g,p.x,p.y,color);}
function plainBounds(b){return{left:b.left,top:b.top,right:b.right,bottom:b.bottom};}
function resizeLayerObject(obj,original,handle,p){
  const b=original.bounds;let left=b.left,right=b.right,top=b.top,bottom=b.bottom;
  if(handle.includes('w'))left=Math.min(p.x,b.right-8);
  if(handle.includes('e'))right=Math.max(p.x,b.left+8);
  if(handle.includes('n'))top=Math.min(p.y,b.bottom-8);
  if(handle.includes('s'))bottom=Math.max(p.y,b.top+8);
  obj.setPosition(left,top);
  obj.setScale(original.scaleX*(right-left)/Math.max(1,b.right-b.left),original.scaleY*(bottom-top)/Math.max(1,b.bottom-b.top));
}
