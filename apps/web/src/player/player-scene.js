import Phaser from 'phaser';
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
      const image = layer.animation ? this.add.sprite(layer.x ?? 0,layer.y ?? 0,'layer-'+i,0).setOrigin(0).setDepth(layer.depth ?? i) : this.add.image(layer.x ?? 0, layer.y ?? 0, 'layer-'+i).setOrigin(0).setDepth(layer.depth ?? i);
      image.setScale(layer.scaleX ?? 1, layer.scaleY ?? 1).setRotation(layer.rotation ?? 0).setVisible(layer.visible !== false);
      if(layer.animation){const key='scene-layer-animation-'+i;if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('layer-'+i),frameRate:layer.animation.frameRate??8,repeat:layer.animation.repeat??-1});image.play(key);}
      this.objects.set(layer.id, image);
    });
    
    this.interactionOverlay=this.add.rectangle(width/2,height/2,width,height,0x101827,this.interactionStates['day-night']==='night'?0.34:0).setOrigin(0.5).setDepth(90);
    this.page.targets.filter(t=>t.interaction).forEach(target=>{
      const a=target.hitArea;
      const x=a.type==='polygon'?a.points.reduce((sum,p)=>sum+p.x,0)/a.points.length:a.type==='rectangle'?a.x+a.width/2:a.x;
      const y=a.type==='polygon'?a.points.reduce((sum,p)=>sum+p.y,0)/a.points.length:a.type==='rectangle'?a.y+a.height/2:a.y;
      const label=this.add.text(x,y,this.interactionLabel(target),{fontFamily:'Arial',fontSize:'20px',fontStyle:'bold',color:'#fff8e8',align:'center',backgroundColor:'#382d22cc',padding:{x:9,y:6},wordWrap:{width:190}}).setOrigin(0.5).setDepth(60);
      this.objects.set(target.id,label);
    });
    this.cameras.main.setBounds(0,0,width,height);
    this.cameras.main.setZoom(Math.min(this.scale.width/width,this.scale.height/height));
    this.cameras.main.centerOn(width/2,height/2);
    this.input.on('pointerdown',p=>this.handlePointerDown(p));
    this.input.on('pointermove',p=>this.handlePointerMove(p));
    this.input.on('pointerup',p=>this.handlePointerUp(p));
    this.input.on('pointerupoutside',p=>this.handlePointerUp(p));
    this.foundGraphics=this.add.graphics().setDepth(100);
    this.drawFoundMarkers(); this.refreshVisibility(); this.onReady?.(this);
  }
  getActivePointers(){return this.input.manager.pointers.filter(p=>p.isDown);}
  handlePointerDown(p){const active=this.getActivePointers();if(active.length>=2){this.drag=null;this.pinchDistance=distance(active[0],active[1]);this.pinchZoom=this.cameras.main.zoom;return;}this.drag={id:p.id,x:p.x,y:p.y,moved:false};}
  handlePointerMove(p){const active=this.getActivePointers();if(active.length>=2&&this.pinchDistance){const next=distance(active[0],active[1]);if(next>0)this.cameras.main.setZoom(Phaser.Math.Clamp(this.pinchZoom*next/this.pinchDistance,.55,2.4));return;}if(!this.drag||this.drag.id!==p.id||!p.isDown)return;const dx=p.x-this.drag.x,dy=p.y-this.drag.y;if(Math.hypot(dx,dy)>7)this.drag.moved=true;if(this.drag.moved){this.cameras.main.scrollX-=dx/this.cameras.main.zoom;this.cameras.main.scrollY-=dy/this.cameras.main.zoom;}this.drag.x=p.x;this.drag.y=p.y;}
  handlePointerUp(p){if(this.pinchDistance!==null){this.pinchDistance=null;this.pinchZoom=null;return;}if(!this.drag||this.drag.id!==p.id)return;const tap=!this.drag.moved;this.drag=null;if(tap){const w=this.cameras.main.getWorldPoint(p.x,p.y);this.checkTarget(w.x,w.y);}}
  checkTarget(x,y){
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    const target=[...this.page.targets].reverse().find(t=>pointInHitArea({x,y},t.hitArea)&&isObjectVisible(t,context));
    if(!target){this.onMiss?.();return false;}
    if(target.interaction){this.runInteraction(target);return true;}
    if(target.required!==false&&!this.foundIds.has(target.id)){this.foundIds.add(target.id);this.drawFoundMarkers();this.refreshVisibility();this.onFound?.(target,this.foundIds.size);return true;}
    this.onMiss?.();return false;
  }
  runInteraction(target){
    const def=target.interaction;
    if(def.sound&&this.cache.audio.exists('sound-'+target.id))this.sound.play('sound-'+target.id);
    const result=applyInteraction(def,this.interactionStates[def.id],{states:this.interactionStates,foundObjectIds:[...this.foundIds]});
    if(!result.ok){this.onInteraction?.({type:'blocked',target,message:def.blockedMessage??'You cannot use this yet.'},this);return;}
    if(result.state!==undefined)this.interactionStates[def.id]=result.state;
    const visual=this.objects.get(target.id);if(visual?.setText)visual.setText(this.interactionLabel(target));
    if(target.id==='day-night')this.interactionOverlay.setFillStyle(0x101827,result.state === 'night' ? 0.34 : 0);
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
    const visual=this.objects.get(target.id);if(visual?.setText)visual.setText(this.interactionLabel(target));
    this.refreshVisibility();this.onInteraction?.({type:'password-success',target},this);return true;
  }
  interactionLabel(target){const def=target.interaction;const state=this.interactionStates[def.id]??def.initialState??'';return target.name+' · '+String(state).toUpperCase();}
  refreshVisibility(){
    const context={states:this.interactionStates,foundObjectIds:[...this.foundIds]};
    for(const target of this.page.targets){
      const visible=isObjectVisible(target,context);
      const interactionVisual=this.objects.get(target.id);
      if(interactionVisual)interactionVisual.setVisible(visible);
      if(target.layerId){
        const layer=this.page.scene.layers?.find(item=>item.id===target.layerId);
        const layerVisual=this.objects.get(target.layerId);
        if(layerVisual)layerVisual.setVisible(visible&&layer?.visible!==false&&!this.foundIds.has(target.id));
      }
    }
  }
  drawFoundMarkers(){if(!this.foundGraphics)return;this.foundGraphics.clear();for(const target of this.page.targets){if(!this.foundIds.has(target.id))continue;const a=target.hitArea,x=a.type==='polygon'?a.points.reduce((s,p)=>s+p.x,0)/a.points.length:a.x,y=a.type==='polygon'?a.points.reduce((s,p)=>s+p.y,0)/a.points.length:a.y;this.foundGraphics.lineStyle(5,0x2f8064,.9).strokeCircle(x,y,36);}}
  zoomBy(f){this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom*f,.55,2.4));}
  resetView(){const {width,height}=this.page.scene;this.cameras.main.setZoom(Math.min(this.scale.width/width,this.scale.height/height));this.cameras.main.centerOn(width/2,height/2);}
  highlightTarget(id){const target=this.page.targets.find(t=>t.id===id);if(!target)return;const a=target.hitArea,x=a.type==='polygon'?a.points.reduce((s,p)=>s+p.x,0)/a.points.length:a.x,y=a.type==='polygon'?a.points.reduce((s,p)=>s+p.y,0)/a.points.length:a.y;const ring=this.add.circle(x,y,56,0xf0c66e,.22).setDepth(110);this.tweens.add({targets:ring,alpha:0,scale:1.6,duration:900,onComplete:()=>ring.destroy()});}
}
function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
