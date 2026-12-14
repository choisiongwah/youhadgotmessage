import Phaser from 'phaser';
import { applyDayNightOverlay } from './day-night-overlay.js';
import { pointInHitArea, createInteractionState, applyInteraction, isObjectVisible } from '@yhm/shared';

export class PlayerScene extends Phaser.Scene {
  constructor({ page, foundTargetIds = [], interactionStates = {}, onFound, onMiss, onReady, onInteraction }) {
    super({ key: 'PlayerScene' });
    Object.assign(this, { page, onFound, onMiss, onReady, onInteraction });
    this.foundIds = new Set(foundTargetIds);
    this.drag = null; this.pinchDistance = null; this.pinchZoom = null; this.objects = new Map();
    this.interactionStates = createInteractionState(page.targets.filter((t) => t.interaction).map((t) => t.interaction), interactionStates);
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
      const image = layer.animation ? this.add.sprite(transform.x ?? 0,transform.y ?? 0,'layer-'+i,0).setOrigin(0).setDepth(layer.depth ?? i) : this.add.image(transform.x ?? 0, transform.y ?? 0, 'layer-'+i).setOrigin(0).setDepth(layer.depth ?? i);
      image.setScale(transform.scaleX ?? 1, transform.scaleY ?? 1).setRotation(transform.rotation ?? 0).setVisible(transform.visible !== false);
      if(layer.animation){const key='scene-layer-animation-'+i;if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('layer-'+i),frameRate:layer.animation.frameRate??8,repeat:layer.animation.repeat??-1});image.play(key);}
      this.objects.set(layer.id, image);
    });
    
    this.createInteractiveArtwork();
    const overlayDepth=Math.max(120,110,48,...layers.map(layer=>layer.depth??0))+1;
    this.interactionOverlay=this.add.rectangle(width/2,height/2,width,height,0x101827,1).setOrigin(0.5).setAlpha(this.interactionStates['day-night']==='night'?0.34:0).setDepth(overlayDepth);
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
  resolveLayerTransform(layer){let transform={};for(const [interactionId,stateId] of Object.entries(this.interactionStates))Object.assign(transform,layer.stateOverrides?.[interactionId]?.[stateId]??{});return {...layer,...transform};}
  applyLayerStateOverrides(animate=false){
    for(const layer of this.page.scene.layers??[]){const object=this.objects.get(layer.id);if(!object)continue;const transform=this.resolveLayerTransform(layer);if(animate){this.tweens.killTweensOf(object);this.tweens.add({targets:object,x:transform.x??0,y:transform.y??0,scaleX:transform.scaleX??1,scaleY:transform.scaleY??1,angle:(transform.rotation??0)*180/Math.PI,duration:transform.duration??420,ease:transform.ease??'Cubic.easeInOut'});}else object.setPosition(transform.x??0,transform.y??0).setScale(transform.scaleX??1,transform.scaleY??1).setRotation(transform.rotation??0);object.setVisible(transform.visible!==false);}
  }
  getActivePointers(){return this.input.manager.pointers.filter(p=>p.isDown);}
  handlePointerDown(p){const active=this.getActivePointers();if(active.length>=2){this.drag=null;this.pinchDistance=distance(active[0],active[1]);this.pinchZoom=this.cameras.main.zoom;return;}this.drag={id:p.id,x:p.x,y:p.y,moved:false};}
  handlePointerMove(p){const active=this.getActivePointers();if(active.length>=2&&this.pinchDistance){const next=distance(active[0],active[1]);if(next>0)this.cameras.main.setZoom(Phaser.Math.Clamp(this.pinchZoom*next/this.pinchDistance,.55,2.4));return;}if(!this.drag||this.drag.id!==p.id||!p.isDown)return;const dx=p.x-this.drag.x,dy=p.y-this.drag.y;if(Math.hypot(dx,dy)>7)this.drag.moved=true;if(this.drag.moved){this.cameras.main.scrollX-=dx/this.cameras.main.zoom;this.cameras.main.scrollY-=dy/this.cameras.main.zoom;}this.drag.x=p.x;this.drag.y=p.y;}
  handlePointerUp(p){if(this.pinchDistance!==null){this.pinchDistance=null;this.pinchZoom=null;return;}if(!this.drag||this.drag.id!==p.id)return;const tap=!this.drag.moved;this.drag=null;if(tap){const w=this.cameras.main.getWorldPoint(p.x,p.y);this.checkTarget(w.x,w.y);}}
  checkTarget(x,y){
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    const target=this.page.targets
      .filter(t=>pointInHitArea({x,y},t.hitArea)&&isObjectVisible(t,context))
      .sort((a,b)=>hitAreaSize(a.hitArea)-hitAreaSize(b.hitArea))[0];
    if(!target){this.onMiss?.();return false;}
    if(target.interaction){this.runInteraction(target);return true;}
    if(target.required!==false&&!this.foundIds.has(target.id)){this.foundIds.add(target.id);this.refreshVisibility();this.onFound?.(target,this.foundIds.size);return true;}
    this.onMiss?.();return false;
  }
  runInteraction(target){
    const def=target.interaction;
    if(def.sound&&this.cache.audio.exists('sound-'+target.id))this.sound.play('sound-'+target.id);
    const result=applyInteraction(def,this.interactionStates[def.id],{states:this.interactionStates,foundObjectIds:[...this.foundIds]});
    if(!result.ok){this.onInteraction?.({type:'blocked',target,message:def.blockedMessage??'You cannot use this yet.'},this);return;}
    if(result.state!==undefined)this.interactionStates[def.id]=result.state;
    if(target.id==='day-night')applyDayNightOverlay(this.interactionOverlay,result.state,Math.max(120,110,48,...(this.page.scene.layers??[]).map(layer=>layer.depth??0))+1);
    this.applyLayerStateOverrides(true);
    this.updateInteractiveArtwork(true);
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
    this.refreshVisibility();this.updateInteractiveArtwork(true);this.onInteraction?.({type:'password-success',target},this);return true;
  }
  createInteractiveArtwork(){
    // Two hinged cupboard doors cover the cabinet in the background.
    this.cupboardLeft=this.add.container(600,475).setDepth(42);
    const left=this.add.graphics();
    left.fillStyle(0x986b4d,1);left.fillRoundedRect(0,0,125,175,12);
    left.lineStyle(9,0x704b36,1);left.strokeRoundedRect(0,0,125,175,12);
    left.lineStyle(5,0xd0aa79,0.8);left.strokeRect(13,14,99,145);
    left.fillStyle(0xe2c18a,1);left.fillCircle(104,88,7);
    this.cupboardLeft.add(left);
    this.cupboardRight=this.add.container(850,475).setDepth(42);
    const right=this.add.graphics();
    right.fillStyle(0x986b4d,1);right.fillRoundedRect(-125,0,125,175,12);
    right.lineStyle(9,0x704b36,1);right.strokeRoundedRect(-125,0,125,175,12);
    right.lineStyle(5,0xd0aa79,0.8);right.strokeRect(-112,14,99,145);
    right.fillStyle(0xe2c18a,1);right.fillCircle(-104,88,7);
    this.cupboardRight.add(right);

    // Brass key is a real scene object, revealed only when the cupboard opens.
    this.brassKey=this.add.container(725,555).setDepth(44);
    const key=this.add.graphics();
    key.lineStyle(12,0xe5bd58,1);key.strokeCircle(0,0,19);
    key.lineBetween(18,0,72,0);key.lineBetween(54,0,54,17);key.lineBetween(68,0,68,13);
    this.brassKey.add(key);this.brassKey.setVisible(false);

    // Drawer front slides outward and reveals the note.
    this.drawerVisual=this.add.container(405,780).setDepth(46);
    const drawer=this.add.graphics();
    drawer.fillStyle(0xa97856,1);drawer.fillRect(0,0,150,48);
    drawer.lineStyle(7,0x765139,1);drawer.strokeRect(0,0,150,48);
    drawer.fillStyle(0xe0c28b,1);drawer.fillRoundedRect(65,17,20,9,4);
    this.drawerVisual.add(drawer);
    this.letterVisual=this.add.container(470,835).setDepth(45);
    const note=this.add.graphics();
    note.fillStyle(0xf4e5c6,1);note.fillRect(0,0,105,75);
    note.lineStyle(4,0xb79b70,1);note.strokeRect(0,0,105,75);
    note.lineStyle(3,0x8c7659,1);note.lineBetween(14,20,90,20);note.lineBetween(14,34,85,34);note.lineBetween(14,48,70,48);
    this.letterVisual.add(note);this.letterVisual.setVisible(false);

    this.finalTokenVisual=this.add.container(770,900).setDepth(48);
    const token=this.add.graphics();
    token.fillStyle(0xf0ca69,1);token.fillPoints([{x:0,y:-28},{x:9,y:-9},{x:29,y:0},{x:9,y:9},{x:0,y:29},{x:-9,y:9},{x:-29,y:0},{x:-9,y:-9}],true);
    token.lineStyle(5,0x9e773a,1);token.strokeCircle(0,0,23);
    this.finalTokenVisual.add(token);this.finalTokenVisual.setVisible(false);
    this.updateInteractiveArtwork(false);
  }
  updateInteractiveArtwork(animate=false){
    const cupboardOpen=this.interactionStates.cupboard==='open';
    const drawerOpen=this.interactionStates.drawer==='open';
    const safeOpen=this.interactionStates.safe==='unlocked';
    const cupboardTransition=this.page.targets.find(target=>target.id==='cupboard')?.interaction?.transition??{duration:420,ease:'Cubic.easeInOut'};
    const applyAngle=(object,angle)=>{
      if(!object)return;
      if(animate){this.tweens.killTweensOf(object);this.tweens.add({targets:object,angle,duration:cupboardTransition.duration??420,ease:cupboardTransition.ease??'Cubic.easeInOut'});}
      else object.setAngle(angle);
    };
    applyAngle(this.cupboardLeft,cupboardOpen?-72:0);
    applyAngle(this.cupboardRight,cupboardOpen?72:0);
    this.brassKey?.setVisible(cupboardOpen && !this.foundIds.has('brass-key'));
    if(this.drawerVisual){
      if(animate){const transition=this.page.targets.find(target=>target.id==='drawer')?.interaction?.transition??{duration:300,ease:'Cubic.easeOut'};this.tweens.killTweensOf(this.drawerVisual);this.tweens.add({targets:this.drawerVisual,y:drawerOpen?835:780,duration:transition.duration??300,ease:transition.ease??'Cubic.easeOut'});}
      else this.drawerVisual.setY(drawerOpen?835:780);
    }
    this.letterVisual?.setVisible(drawerOpen);
    this.finalTokenVisual?.setVisible(safeOpen && !this.foundIds.has('final-token'));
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
    if(id==='brass-key')this.brassKey?.setVisible(false);
    if(id==='final-token')this.finalTokenVisual?.setVisible(false);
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

