import Phaser from 'phaser';
import { pointInHitArea, createInteractionState, applyInteraction, isObjectVisible } from '@yhm/shared';

export class PlayerScene extends Phaser.Scene {
  constructor({ page, foundTargetIds = [], interactionStates = {}, onFound, onMiss, onReady, onInteraction }) {
    super({ key: 'PlayerScene' });
    Object.assign(this, { page, onFound, onMiss, onReady, onInteraction });
    this.foundIds = new Set(foundTargetIds);
    this.drag = null; this.pinchDistance = null; this.pinchZoom = null; this.objects = new Map();
    const definitions=page.targets.flatMap(target=>target.interaction?[target.interaction]:target.dropTarget?[{id:target.id,initialState:target.dropTarget.initialState??'waiting',states:[{id:target.dropTarget.initialState??'waiting'},{id:target.dropTarget.successState??'placed'}]}]:[]);
    this.interactionStates = createInteractionState(definitions, interactionStates);
    this.interactionStates.__triggeredTargetIds = Array.isArray(interactionStates.__triggeredTargetIds) ? interactionStates.__triggeredTargetIds : [];
    this.interactionStates.__dragDropPositions = interactionStates.__dragDropPositions && typeof interactionStates.__dragDropPositions==='object' ? interactionStates.__dragDropPositions : {};
    this.interactionStates.__dragDropConsumedLayerIds = Array.isArray(interactionStates.__dragDropConsumedLayerIds) ? interactionStates.__dragDropConsumedLayerIds : [];
    this.interactionStates.__erasedLayerIds = Array.isArray(interactionStates.__erasedLayerIds) ? interactionStates.__erasedLayerIds : [];
    this.erasedLayerIds = new Set(this.interactionStates.__erasedLayerIds);
    this.erasers = new Map();
  }
  preload() {
    const layers = [...(this.page.scene.layers ?? [])].sort((a,b) => (a.depth ?? 0) - (b.depth ?? 0));
    if(this.page.scene.asset)this.load.image('page-scene',this.page.scene.asset);
    layers.forEach((layer,i) => { if (layer.asset) { if(layer.animation)this.load.spritesheet('layer-'+i,layer.asset,{frameWidth:layer.animation.frameWidth,frameHeight:layer.animation.frameHeight});else this.load.image('layer-'+i, layer.asset); } });
    this.page.targets.forEach(t=>{if(t.interaction?.sound)this.load.audio('sound-'+t.id,t.interaction.sound);});
  }
  create() {
    const { width, height } = this.page.scene;
    const layers = [...(this.page.scene.layers ?? [])].sort((a,b) => (a.depth ?? 0) - (b.depth ?? 0));
    if(this.textures.exists('page-scene'))this.add.image(0,0,'page-scene').setOrigin(0).setDisplaySize(width,height).setDepth(0);
    if (layers.length) layers.forEach((layer,i) => {
      if (!layer.asset || !this.textures.exists('layer-'+i)) return;
      const transform=this.resolveLayerTransform(layer);
      const textureKey=layer.erasable&&!this.erasedLayerIds.has(layer.id)?this.createErasableTexture(layer,i):'layer-'+i;
      const image = layer.animation ? this.add.sprite(transform.x ?? 0,transform.y ?? 0,textureKey,this.getLayerFrame(layer)).setOrigin(0).setDepth(layer.depth ?? i) : this.add.image(transform.x ?? 0, transform.y ?? 0, textureKey).setOrigin(0).setDepth(layer.depth ?? i);
      image.setScale(transform.scaleX ?? 1, transform.scaleY ?? 1).setRotation(transform.rotation ?? 0).setVisible(transform.visible !== false&&!this.erasedLayerIds.has(layer.id));
      if(layer.animation)this.syncLayerAnimation(layer,image,i);
      this.objects.set(layer.id, image);
    });
    
    // Interaction hotspots remain invisible in normal play; only the artwork is shown.
    this.cameras.main.setBounds(0,0,width,height);
    this.resetView();
    // Phaser updates the camera viewport on resize. Preserve zoom and scroll so a
    // responsive layout change does not snap the player's current pan position.
    this.input.on('pointerdown',p=>this.handlePointerDown(p));
    this.input.on('pointermove',p=>this.handlePointerMove(p));
    this.input.on('pointerup',p=>this.handlePointerUp(p));
    this.input.on('pointerupoutside',p=>this.handlePointerUp(p));
    this.debugHitGraphics=this.add.graphics().setDepth(120).setVisible(false);
    this.refreshVisibility(); this.onReady?.(this);
  }
  createErasableTexture(layer,index){
    const source=this.textures.get('layer-'+index).getSourceImage(),width=source.width,height=source.height,key='erasable-layer-'+layer.id,texture=this.textures.createCanvas(key,width,height),ctx=texture.getContext();
    ctx.drawImage(source,0,0,width,height);texture.refresh();
    const image=ctx.getImageData(0,0,width,height),step=Math.max(10,Math.ceil(Math.sqrt(width*height/10000))),samples=[];
    for(let y=Math.floor(step/2);y<height;y+=step)for(let x=Math.floor(step/2);x<width;x+=step)if(image.data[(y*width+x)*4+3]>8)samples.push({x,y,erased:false});
    this.erasers.set(layer.id,{texture,ctx,width,height,samples,erasedCount:0,total:samples.length});
    return key;
  }
  findErasableLayer(x,y){const layers=[...(this.page.scene.layers??[])].sort((a,b)=>(b.depth??0)-(a.depth??0));return layers.find(layer=>layer.erasable&&!this.erasedLayerIds.has(layer.id)&&this.objects.get(layer.id)?.visible&&this.objects.get(layer.id)?.getBounds().contains(x,y))??null;}
  worldToLayerPoint(object,x,y){const dx=x-object.x,dy=y-object.y,cos=Math.cos(object.rotation),sin=Math.sin(object.rotation);return{x:(dx*cos+dy*sin)/object.scaleX,y:(-dx*sin+dy*cos)/object.scaleY};}
  eraseStroke(layerId,from,to){
    const layer=this.page.scene.layers.find(item=>item.id===layerId),eraser=this.erasers.get(layerId),object=this.objects.get(layerId);if(!layer||!eraser||!object||this.erasedLayerIds.has(layerId))return;
    const a=this.worldToLayerPoint(object,from.x,from.y),b=this.worldToLayerPoint(object,to.x,to.y),radius=(layer.erasable.brushSize??44)/2,dx=b.x-a.x,dy=b.y-a.y,lengthSquared=dx*dx+dy*dy;
    eraser.ctx.save();eraser.ctx.globalCompositeOperation='destination-out';eraser.ctx.lineCap='round';eraser.ctx.lineJoin='round';eraser.ctx.lineWidth=radius*2;eraser.ctx.beginPath();eraser.ctx.moveTo(a.x,a.y);eraser.ctx.lineTo(b.x,b.y);if(lengthSquared===0)eraser.ctx.lineTo(a.x+0.01,a.y);eraser.ctx.stroke();eraser.ctx.restore();eraser.texture.refresh();
    for(const sample of eraser.samples){if(sample.erased)continue;const t=lengthSquared?Math.max(0,Math.min(1,((sample.x-a.x)*dx+(sample.y-a.y)*dy)/lengthSquared)):0,px=a.x+t*dx,py=a.y+t*dy;if((sample.x-px)**2+(sample.y-py)**2<=radius*radius){sample.erased=true;eraser.erasedCount++;}}
    const ratio=eraser.total?eraser.erasedCount/eraser.total:1;if(ratio>=(layer.erasable.completion??0.9)){this.erasedLayerIds.add(layerId);this.interactionStates.__erasedLayerIds=[...this.erasedLayerIds];object.setVisible(false);this.onInteraction?.({type:'erase-complete',layer},this);}
  }
  resolveLayerTransform(layer){let transform={};for(const [interactionId,stateId] of Object.entries(this.interactionStates))Object.assign(transform,layer.stateOverrides?.[interactionId]?.[stateId]??{});const position=this.interactionStates.__dragDropPositions?.[layer.id],consumed=this.interactionStates.__dragDropConsumedLayerIds.includes(layer.id);return {...layer,...transform,...(position?{x:position.x,y:position.y}:{}),...(consumed?{visible:false}:{})};}
  getLayerStateFrame(layer){for(const [interactionId,stateId] of Object.entries(this.interactionStates)){const frame=layer.stateOverrides?.[interactionId]?.[stateId]?.frame;if(Number.isInteger(frame))return frame;}return null;}
  getLayerInteractionFrame(layer){const target=this.page.targets.find(item=>item.id===layer.animation?.triggerTargetId);if(target?.interaction?.kind==='toggle'&&this.interactionStates[target.interaction.id]!==target.interaction.initialState&&Number.isInteger(layer.animation.triggerFrame))return layer.animation.triggerFrame;return null;}
  getLayerFoundFrame(layer){const targetId=layer.animation?.triggerTargetId??this.page.targets.find(item=>item.id===layer.targetId||item.layerId===layer.id)?.id;const triggered=this.foundIds.has(targetId)||this.interactionStates.__triggeredTargetIds.includes(targetId);return targetId&&triggered&&Number.isInteger(layer.animation?.frameOnFound)?layer.animation.frameOnFound:null;}
  getLayerFrame(layer){return this.getLayerInteractionFrame(layer)??this.getLayerFoundFrame(layer)??this.getLayerStateFrame(layer)??layer.frame??0;}
  syncLayerAnimation(layer,object,index){
    const key='scene-layer-animation-'+index,animation=layer.animation,forcedFrame=this.getLayerInteractionFrame(layer)!==null||this.getLayerStateFrame(layer)!==null||this.getLayerFoundFrame(layer)!==null;
    if((animation.loop??(animation.repeat<0))&&!forcedFrame){
      if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('layer-'+index,{start:0,end:(animation.frameCount??1)-1}),frameRate:animation.frameRate??8,repeat:-1});
      if(!object.anims.isPlaying||object.anims.currentAnim?.key!==key)object.play(key);
    }else{object.anims.stop();object.setFrame(this.getLayerFrame(layer));}
  }
  applyLayerStateOverrides(animate=false){
    const layers=[...(this.page.scene.layers??[])].sort((a,b)=>(a.depth??0)-(b.depth??0));
    for(const [index,layer] of layers.entries()){const object=this.objects.get(layer.id);if(!object)continue;const transform=this.resolveLayerTransform(layer);if(animate){this.tweens.killTweensOf(object);this.tweens.add({targets:object,x:transform.x??0,y:transform.y??0,scaleX:transform.scaleX??1,scaleY:transform.scaleY??1,angle:(transform.rotation??0)*180/Math.PI,duration:transform.duration??420,ease:transform.ease??'Cubic.easeInOut'});}else object.setPosition(transform.x??0,transform.y??0).setScale(transform.scaleX??1,transform.scaleY??1).setRotation(transform.rotation??0);object.setVisible(transform.visible!==false&&!this.erasedLayerIds.has(layer.id));if(layer.animation)this.syncLayerAnimation(layer,object,index);}
  }
  getActivePointers(){return this.input.manager.pointers.filter(p=>p.isDown);}
  handlePointerDown(p){const active=this.getActivePointers();if(active.length>=2){if(this.drag?.kind==='object')this.objects.get(this.drag.layerId)?.setPosition(this.drag.original.x,this.drag.original.y);this.drag=null;this.pinchDistance=distance(active[0],active[1]);this.pinchZoom=this.cameras.main.zoom;return;}const world=this.cameras.main.getWorldPoint(p.x,p.y),erasable=this.findErasableLayer(world.x,world.y);if(erasable){this.drag={kind:'erase',id:p.id,layerId:erasable.id,lastWorld:world};this.eraseStroke(erasable.id,world,world);return;}const layer=this.findDraggableLayer(world.x,world.y);if(layer){const object=this.objects.get(layer.id);this.drag={kind:'object',id:p.id,layerId:layer.id,startWorld:world,offset:{x:world.x-object.x,y:world.y-object.y},original:{x:object.x,y:object.y},moved:false};return;}this.drag={kind:'pan',id:p.id,x:p.x,y:p.y,moved:false};}
  handlePointerMove(p){const active=this.getActivePointers();if(active.length>=2&&this.pinchDistance){const next=distance(active[0],active[1]);if(next>0)this.cameras.main.setZoom(Phaser.Math.Clamp(this.pinchZoom*next/this.pinchDistance,.55,2.4));return;}if(!this.drag||this.drag.id!==p.id||!p.isDown)return;if(this.drag.kind==='erase'){const world=this.cameras.main.getWorldPoint(p.x,p.y);this.eraseStroke(this.drag.layerId,this.drag.lastWorld,world);this.drag.lastWorld=world;return;}if(this.drag.kind==='object'){const world=this.cameras.main.getWorldPoint(p.x,p.y);if(distance(world,this.drag.startWorld)>8/this.cameras.main.zoom)this.drag.moved=true;if(this.drag.moved)this.objects.get(this.drag.layerId)?.setPosition(world.x-this.drag.offset.x,world.y-this.drag.offset.y);return;}const dx=p.x-this.drag.x,dy=p.y-this.drag.y;if(Math.hypot(dx,dy)>7)this.drag.moved=true;if(this.drag.moved){this.cameras.main.scrollX-=dx/this.cameras.main.zoom;this.cameras.main.scrollY-=dy/this.cameras.main.zoom;}this.drag.x=p.x;this.drag.y=p.y;}
  handlePointerUp(p){if(this.pinchDistance!==null){this.pinchDistance=null;this.pinchZoom=null;return;}if(!this.drag||this.drag.id!==p.id)return;const drag=this.drag;this.drag=null;if(drag.kind==='erase')return;const world=this.cameras.main.getWorldPoint(p.x,p.y);if(drag.kind==='object'){if(drag.moved)this.finishObjectDrop(drag.layerId,world.x,world.y,drag.original);else this.checkTarget(world.x,world.y);return;}if(!drag.moved)this.checkTarget(world.x,world.y);}
  findDraggableLayer(x,y){const layers=[...(this.page.scene.layers??[])].sort((a,b)=>(b.depth??0)-(a.depth??0));return layers.find(layer=>layer.draggable&&this.objects.get(layer.id)?.visible&&this.objects.get(layer.id)?.getBounds().contains(x,y))??null;}
  finishObjectDrop(layerId,x,y,original){
    const layer=this.page.scene.layers?.find(item=>item.id===layerId),object=this.objects.get(layerId);if(!layer||!object)return;
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    const target=this.page.targets.filter(item=>item.dropTarget&&isObjectVisible(item,context)&&(item.dropTarget.acceptsLayerIds??[]).includes(layerId)&&pointInHitArea({x,y},item.hitArea)).sort((a,b)=>hitAreaSize(a.hitArea)-hitAreaSize(b.hitArea))[0];
    if(!target){if(layer.restoreAfterFailedDrop!==false)object.setPosition(original.x,original.y);else{this.interactionStates.__dragDropPositions[layerId]={x:object.x,y:object.y};this.onInteraction?.({type:'drag-moved',layer},this);}this.onMiss?.();return;}
    const center=hitAreaCenter(target.hitArea),position={x:center.x-object.displayWidth/2,y:center.y-object.displayHeight/2,targetId:target.id};
    const previousTarget=this.page.targets.find(item=>item.id===this.interactionStates.__dragDropPositions[layerId]?.targetId&&item.dropTarget);
    if(previousTarget&&previousTarget.id!==target.id)this.interactionStates[previousTarget.id]=previousTarget.dropTarget.initialState??'waiting';
    this.interactionStates.__dragDropPositions[layerId]=position;
    if(!this.interactionStates.__dragDropConsumedLayerIds.includes(layerId))this.interactionStates.__dragDropConsumedLayerIds.push(layerId);
    this.interactionStates[target.id]=target.dropTarget.successState??'placed';
    this.applyLayerStateOverrides();this.refreshVisibility();this.onInteraction?.({type:'changed',target,state:this.interactionStates[target.id]},this);
  }
  checkTarget(x,y){
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    const target=this.page.targets
      .filter(t=>pointInHitArea({x,y},t.hitArea)&&isObjectVisible(t,context))
      .sort((a,b)=>hitAreaSize(a.hitArea)-hitAreaSize(b.hitArea))[0];
    if(!target){this.onMiss?.();return false;}
    if(target.interaction){this.runInteraction(target);return true;}
    if(target.required!==false&&!this.foundIds.has(target.id)){this.foundIds.add(target.id);this.applyLayerStateOverrides();this.refreshVisibility();this.onFound?.(target,this.foundIds.size);return true;}
    if(target.required===false){const triggerLayer=this.page.scene.layers?.find(layer=>layer.animation?.triggerTargetId===target.id&&Number.isInteger(layer.animation.frameOnFound));if(triggerLayer){if(!this.interactionStates.__triggeredTargetIds.includes(target.id))this.interactionStates.__triggeredTargetIds.push(target.id);this.applyLayerStateOverrides();this.onInteraction?.({type:'changed',target,state:'triggered'},this);return true;}}
    this.onMiss?.();return false;
  }
  runInteraction(target){
    const def=target.interaction;
    if(def.sound&&this.cache.audio.exists('sound-'+target.id))this.sound.play('sound-'+target.id);
    if(def.action?.type==='password'&&this.interactionStates[def.id]===def.password?.successState){this.onInteraction?.({type:'password-success',target},this);return;}
    const result=applyInteraction(def,this.interactionStates[def.id],{states:this.interactionStates,foundObjectIds:[...this.foundIds]});
    if(!result.ok){this.onInteraction?.({type:'blocked',target,message:def.blockedMessage??'You cannot use this yet.'},this);return;}
    if(result.state!==undefined)this.interactionStates[def.id]=result.state;
    this.applyLayerStateOverrides(true);
    if(result.modal){this.onInteraction?.({type:'inspect',target,modal:result.modal},this);}
    else if(result.password){this.onInteraction?.({type:'password',target,password:result.password},this);}
    else this.onInteraction?.({type:'changed',target,state:result.state},this);
    this.refreshVisibility();
  }
  submitPassword(targetId,value){
    const target=this.page.targets.find(t=>t.id===targetId),config=target?.interaction?.password;
    if(!config)return false;
    if(String(value)!==String(config.expected)){this.onInteraction?.({type:'password-error',target,message:config.failureMessage??'Incorrect code.'},this);return false;}
    this.interactionStates[target.interaction.id]=config.successState??'unlocked';
    this.applyLayerStateOverrides(true);
    this.refreshVisibility();this.onInteraction?.({type:'password-success',target},this);return true;
  }
  refreshVisibility(){
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    for(const target of this.page.targets){
      const visible=isObjectVisible(target,context);
      const interactionVisual=this.objects.get(target.id);
      if(interactionVisual)interactionVisual.setVisible(visible);
      if(target.layerId){
        const layer=this.page.scene.layers?.find(item=>item.id===target.layerId);
        const layerVisual=this.objects.get(target.layerId);
        const transform=layer?this.resolveLayerTransform(layer):{};
        if(layerVisual)layerVisual.setVisible(visible&&transform.visible!==false&&!this.foundIds.has(target.id));
      }
    }
    if(this.debugHitGraphics?.visible)this.drawDebugHitAreas();
  }
  hideFoundTarget(id) {
    const target=this.page.targets.find(item=>item.id===id);
    if(target?.layerId)this.objects.get(target.layerId)?.setVisible(false);
  }
  setDebugHitAreas(enabled){this.debugHitGraphics?.setVisible(Boolean(enabled));if(enabled)this.drawDebugHitAreas();}
  drawDebugHitAreas(){
    if(!this.debugHitGraphics)return;
    const g=this.debugHitGraphics;g.clear();
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    for(const target of this.page.targets){
      const visible=isObjectVisible(target,context);
      g.lineStyle(4,target.required===false?0x55a6d8:0xf06b45,visible?0.95:0.3);
      g.fillStyle(target.required===false?0x55a6d8:0xf06b45,0.12);
      drawDebugArea(g,target.hitArea);
    }
  }
  zoomBy(f){this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom*f,.55,2.4));}
  resetView(){
    const {width,height}=this.page.scene;
    // Cover the wide player viewport with the portrait illustration; drag to explore the cropped vertical area.
    const zoom=Math.max(this.scale.width/width,this.scale.height/height);
    this.cameras.main.setZoom(zoom);
    this.cameras.main.centerOn(width/2,height/2);
  }
  highlightTarget(id){const target=this.page.targets.find(t=>t.id===id);if(!target)return;const a=target.hitArea,{x,y}=hitAreaCenter(a);const ring=this.add.circle(x,y,56,0xf0c66e,.22).setDepth(110);this.tweens.add({targets:ring,alpha:0,scale:1.6,duration:900,onComplete:()=>ring.destroy()});}
}
function drawDebugArea(g,area){
  if(area.type==='rectangle'){g.fillRect(area.x,area.y,area.width,area.height);g.strokeRect(area.x,area.y,area.width,area.height);return;}
  if(area.type==='ellipse'){g.fillEllipse(area.x,area.y,area.radiusX*2,area.radiusY*2);g.strokeEllipse(area.x,area.y,area.radiusX*2,area.radiusY*2);return;}
  if(area.type==='polygon'&&area.points?.length){g.beginPath();g.moveTo(area.points[0].x,area.points[0].y);for(const p of area.points.slice(1))g.lineTo(p.x,p.y);g.closePath();g.fillPath();g.strokePath();for(const p of area.points)g.fillCircle(p.x,p.y,6);}
}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}

function hitAreaSize(area){
  if(area.type==='rectangle')return area.width*area.height;
  if(area.type==='ellipse')return Math.PI*area.radiusX*area.radiusY;
  if(area.type==='polygon'){
    const points=area.points??[];let sum=0;
    for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];sum+=a.x*b.y-b.x*a.y;}
    return Math.abs(sum/2);
  }
  return Number.POSITIVE_INFINITY;
}

function hitAreaCenter(area){
  if(area.type==='rectangle')return {x:area.x+area.width/2,y:area.y+area.height/2};
  if(area.type==='ellipse')return {x:area.x,y:area.y};
  if(area.type==='polygon'){
    const points=area.points??[];
    return {x:points.reduce((sum,p)=>sum+p.x,0)/points.length,y:points.reduce((sum,p)=>sum+p.y,0)/points.length};
  }
  return {x:0,y:0};
}

