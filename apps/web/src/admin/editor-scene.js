import Phaser from 'phaser';

export class EditorScene extends Phaser.Scene {
  constructor({ draft, onSelect, onChange, onSelectLayer=()=>{}, onLayerChange=()=>{}, getTool, getSelectedId, getSelectedLayerId=()=>null }) {
    super('EditorScene');
    Object.assign(this, { draft, onSelect, onChange, onSelectLayer, onLayerChange, getTool, getSelectedId, getSelectedLayerId });
    this.layerObjects = new Map();
    this.drag = null;
    this.graphics = null;
    this.vertices = [];
  }

  preload() {
    const config=this.draft.pages[0].scene;
    if(config.asset)this.load.image('editor-background',config.asset);
    (config.layers??[]).forEach((layer,index)=>{if(layer.asset){if(layer.animation)this.load.spritesheet('editor-layer-'+index,layer.asset,{frameWidth:layer.animation.frameWidth,frameHeight:layer.animation.frameHeight});else this.load.image('editor-layer-'+index,layer.asset);}});
  }

  create() {
    this.graphics = this.add.graphics();
    const config=this.draft.pages[0].scene;
    if(this.textures.exists('editor-background'))this.add.image(0,0,'editor-background').setOrigin(0).setDisplaySize(config.width,config.height).setDepth(0);
    (config.layers??[]).forEach((layer,index)=>{if(!this.textures.exists('editor-layer-'+index))return;const image=layer.animation?this.add.sprite(layer.x??0,layer.y??0,'editor-layer-'+index,0).setOrigin(0).setDepth(layer.depth??index+1):this.add.image(layer.x??0,layer.y??0,'editor-layer-'+index).setOrigin(0).setDepth(layer.depth??index+1);image.setScale(layer.scaleX??1,layer.scaleY??1).setRotation(layer.rotation??0).setVisible(layer.visible!==false);if(layer.animation){const key='editor-layer-animation-'+index;if(!this.anims.exists(key))this.anims.create({key,frames:this.anims.generateFrameNumbers('editor-layer-'+index),frameRate:layer.animation.frameRate??8,repeat:layer.animation.repeat??-1});image.play(key);}this.layerObjects.set(layer.id,image);});
    this.input.on('pointerdown', (pointer) => this.pointerDown(pointer));
    this.input.on('pointermove', (pointer) => this.pointerMove(pointer));
    this.input.on('pointerup', (pointer) => this.pointerUp(pointer));
    this.renderAreas();
  }

  pointerDown(pointer) {
    const point = { x: pointer.worldX, y: pointer.worldY };
    const tool = this.getTool();
    if (tool === 'polygon') {
      this.vertices.push(point);
      this.renderAreas();
      return;
    }
    if (tool !== 'select') {
      this.drag = { start: point, current: point, tool };
      return;
    }
    const selectedLayer=this.draft.pages[0].scene.layers.find(item=>item.id===this.getSelectedLayerId());
    const selectedLayerObject=selectedLayer&&this.layerObjects.get(selectedLayer.id);
    if(selectedLayerObject&&selectedLayerObject.getBounds().contains(point.x,point.y)){
      this.drag={start:point,current:point,layerId:selectedLayer.id,original:{x:selectedLayer.x??0,y:selectedLayer.y??0},tool:'move-layer'};
      return;
    }
    const selected = this.draft.pages[0].targets.find((item) => item.id === this.getSelectedId());
    if (selected && nearHandle(selected.hitArea, point)) {
      this.drag = { start: point, current: point, targetId: selected.id, original: structuredClone(selected.hitArea), tool: 'resize' };
      return;
    }
    const target = [...this.draft.pages[0].targets].reverse().find((item) => hit(item.hitArea, point));
    this.onSelect(target?.id ?? null);
    if (target) { this.drag = { start: point, current: point, targetId: target.id, original: structuredClone(target.hitArea), tool: 'move' }; return; }
    const layer=[...(this.draft.pages[0].scene.layers??[])].reverse().find(item=>item.visible!==false&&this.layerObjects.get(item.id)?.getBounds().contains(point.x,point.y));
    if(layer){
      const linkedTarget=this.draft.pages[0].targets.find(item=>item.layerId===layer.id);
      if(linkedTarget){this.onSelect(linkedTarget.id);return;}
      this.onSelectLayer(layer.id);
      this.drag={start:point,current:point,layerId:layer.id,original:{x:layer.x??0,y:layer.y??0},tool:'move-layer'};
    }
  }

  pointerMove(pointer) {
    if (!this.drag) return;
    this.drag.current = { x: pointer.worldX, y: pointer.worldY };
    if(this.drag.tool==='move-layer'){const object=this.layerObjects.get(this.drag.layerId);if(object)object.setPosition(this.drag.original.x+this.drag.current.x-this.drag.start.x,this.drag.original.y+this.drag.current.y-this.drag.start.y);}
    this.renderAreas();
  }

  pointerUp(pointer) {
    if (!this.drag) return;
    const drag = this.drag;
    this.drag = null;
    const end = { x: pointer.worldX, y: pointer.worldY };
    if(drag.tool==='move-layer'){const layer=this.draft.pages[0].scene.layers.find(item=>item.id===drag.layerId);if(layer){this.onLayerChange('before',layer);layer.x=drag.original.x+end.x-drag.start.x;layer.y=drag.original.y+end.y-drag.start.y;this.onLayerChange('after',layer);}this.renderAreas();return;}
    if (drag.tool === 'move' || drag.tool === 'resize') {
      const target = this.draft.pages[0].targets.find((item) => item.id === drag.targetId);
      if (target) {
        this.onChange();
        target.hitArea = drag.tool === 'move'
          ? moveArea(drag.original, end.x - drag.start.x, end.y - drag.start.y)
          : resizeArea(drag.original, end);
      }
      this.renderAreas();
      return;
    }
    const x = Math.min(drag.start.x, end.x);
    const y = Math.min(drag.start.y, end.y);
    const width = Math.abs(end.x - drag.start.x);
    const height = Math.abs(end.y - drag.start.y);
    if (width < 8 || height < 8) return;
    const hitArea = drag.tool === 'ellipse'
      ? { type: 'ellipse', x: (drag.start.x + end.x) / 2, y: (drag.start.y + end.y) / 2, radiusX: width / 2, radiusY: height / 2 }
      : { type: 'rectangle', x, y, width, height };
    this.onChange();
    const id = 'target-' + crypto.randomUUID();
    this.draft.pages[0].targets.push({ id, name: 'New object', required: true, hitArea });
    this.onSelect(id);
    this.renderAreas();
  }

  finishPolygon() {
    if (this.vertices.length < 3) return false;
    this.onChange();
    const id = 'target-' + crypto.randomUUID();
    this.draft.pages[0].targets.push({
      id, name: 'New object', required: true,
      hitArea: { type: 'polygon', points: this.vertices },
    });
    this.vertices = [];
    this.onSelect(id);
    this.renderAreas();
    return true;
  }

  focusTarget(id) {
    const target = this.draft.pages[0].targets.find(item => item.id === id);
    if (!target) return;
    const bounds = areaBounds(target.hitArea);
    const centerX = (bounds.left + bounds.right) / 2;
    const centerY = (bounds.top + bounds.bottom) / 2;
    const areaWidth = Math.max(1, bounds.right - bounds.left);
    const areaHeight = Math.max(1, bounds.bottom - bounds.top);
    const fitZoom = Math.min(this.scale.width / (areaWidth * 3), this.scale.height / (areaHeight * 3));
    this.cameras.main.setZoom(Phaser.Math.Clamp(fitZoom, 0.7, 2.2));
    this.cameras.main.centerOn(centerX, centerY);
    this.renderAreas();
  }

  renderAreas() {
    if (!this.graphics) return;
    const g = this.graphics;
    g.clear();
    const selectedLayer=this.draft.pages[0].scene.layers.find(layer=>layer.id===this.getSelectedLayerId());
    if(selectedLayer){const object=this.layerObjects.get(selectedLayer.id);if(object&&selectedLayer.visible!==false){const bounds=object.getBounds();g.lineStyle(3,0x72b7ff,0.95);g.strokeRect(bounds.x,bounds.y,bounds.width,bounds.height);}}
    for (const target of this.draft.pages[0].targets) {
      const selected = target.id === this.getSelectedId();
      g.lineStyle(selected ? 6 : 2, selected ? 0xffd166 : 0x40c8a4, 1);
      g.fillStyle(selected ? 0xffb44a : 0x40c8a4, selected ? 0.32 : 0.12);
      drawArea(g, target.hitArea);
      if (selected && target.hitArea.type === 'polygon') {
        for (const point of target.hitArea.points) {
          g.fillStyle(0xfff0b3, 1); g.fillCircle(point.x, point.y, 9);
          g.lineStyle(2, 0x6b4428, 1); g.strokeCircle(point.x, point.y, 9);
        }
      }
      if (this.drag?.targetId === target.id) {
        const preview = this.drag.tool === 'move'
          ? moveArea(this.drag.original, this.drag.current.x - this.drag.start.x, this.drag.current.y - this.drag.start.y)
          : this.drag.tool === 'resize' ? resizeArea(this.drag.original, this.drag.current) : null;
        if (preview) { g.lineStyle(3, 0xffb44a, 0.9); drawArea(g, preview); }
      }
      if (selected) {
        const bounds = areaBounds(target.hitArea);
        g.fillStyle(0xffc36b, 1);
        g.fillCircle(bounds.right, bounds.bottom, 8);
        g.lineStyle(1, 0x33271b, 1);
        g.strokeCircle(bounds.right, bounds.bottom, 8);
      }
    }
    if (this.drag && this.drag.tool !== 'move' && this.drag.tool !== 'resize') {
      const a = this.drag.start, b = this.drag.current ?? a;
      g.lineStyle(2, 0xf2bd63, 1);
      if (this.drag.tool === 'ellipse') g.strokeEllipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(a.x - b.x), Math.abs(a.y - b.y));
      else g.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    }
    if (this.vertices.length) {
      g.lineStyle(2, 0xffb44a, 1);
      g.beginPath(); g.moveTo(this.vertices[0].x, this.vertices[0].y);
      for (const point of this.vertices.slice(1)) g.lineTo(point.x, point.y);
      g.strokePath();
      for (const point of this.vertices) g.fillCircle(point.x, point.y, 5);
    }
  }
}

function areaBounds(area) {
  if (area.type === 'rectangle') return { left: area.x, top: area.y, right: area.x + area.width, bottom: area.y + area.height };
  if (area.type === 'ellipse') return { left: area.x - area.radiusX, top: area.y - area.radiusY, right: area.x + area.radiusX, bottom: area.y + area.radiusY };
  const xs = area.points.map((point) => point.x), ys = area.points.map((point) => point.y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}
function nearHandle(area, point) {
  const bounds = areaBounds(area);
  return Math.hypot(point.x - bounds.right, point.y - bounds.bottom) <= 18;
}
function drawArea(g, area) {
  if (area.type === 'rectangle') { g.fillRect(area.x, area.y, area.width, area.height); g.strokeRect(area.x, area.y, area.width, area.height); }
  if (area.type === 'ellipse') { g.fillEllipse(area.x, area.y, area.radiusX * 2, area.radiusY * 2); g.strokeEllipse(area.x, area.y, area.radiusX * 2, area.radiusY * 2); }
  if (area.type === 'polygon' && area.points.length) {
    g.beginPath(); g.moveTo(area.points[0].x, area.points[0].y);
    for (const point of area.points.slice(1)) g.lineTo(point.x, point.y);
    g.closePath(); g.fillPath(); g.strokePath();
  }
}
function hit(area, point) {
  if (area.type === 'rectangle') return point.x >= area.x && point.x <= area.x + area.width && point.y >= area.y && point.y <= area.y + area.height;
  if (area.type === 'ellipse') return ((point.x - area.x) / area.radiusX) ** 2 + ((point.y - area.y) / area.radiusY) ** 2 <= 1;
  let inside = false;
  for (let i = 0, j = area.points.length - 1; i < area.points.length; j = i++) {
    const a = area.points[i], b = area.points[j];
    if (((a.y > point.y) !== (b.y > point.y)) && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
function moveArea(area, dx, dy) {
  if (area.type === 'polygon') return { ...area, points: area.points.map((point) => ({ x: point.x + dx, y: point.y + dy })) };
  return { ...area, x: area.x + dx, y: area.y + dy };
}
function resizeArea(area, end) {
  if (area.type === 'rectangle') return { ...area, width: Math.max(8, end.x - area.x), height: Math.max(8, end.y - area.y) };
  if (area.type === 'ellipse') return { ...area, radiusX: Math.max(4, end.x - area.x), radiusY: Math.max(4, end.y - area.y) };
  const bounds = areaBounds(area), width = Math.max(8, end.x - bounds.left), height = Math.max(8, end.y - bounds.top);
  const sx = width / Math.max(1, bounds.right - bounds.left), sy = height / Math.max(1, bounds.bottom - bounds.top);
  return { ...area, points: area.points.map((point) => ({ x: bounds.left + (point.x - bounds.left) * sx, y: bounds.top + (point.y - bounds.top) * sy })) };
}
