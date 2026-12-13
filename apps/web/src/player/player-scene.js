import Phaser from 'phaser';
import { pointInHitArea } from '@yhm/shared';
export class PlayerScene extends Phaser.Scene {
  constructor({ page, foundTargetIds = [], onFound, onMiss, onReady }) {
    super({ key: 'PlayerScene' });
    this.page = page; this.onFound = onFound; this.onMiss = onMiss; this.onReady = onReady;
    this.foundIds = new Set(foundTargetIds); this.drag = null; this.pinchDistance = null; this.pinchZoom = null;
  }
  preload() { this.load.image('page-scene', this.page.scene.asset); }
  create() {
    const { width, height } = this.page.scene;
    this.add.image(0, 0, 'page-scene').setOrigin(0).setDisplaySize(width, height);
    this.cameras.main.setBounds(0, 0, width, height);
    this.cameras.main.setZoom(Math.min(this.scale.width / width, this.scale.height / height));
    this.cameras.main.centerOn(width / 2, height / 2);
    this.input.on('pointerdown', (pointer) => this.handlePointerDown(pointer));
    this.input.on('pointermove', (pointer) => this.handlePointerMove(pointer));
    this.input.on('pointerup', (pointer) => this.handlePointerUp(pointer));
    this.input.on('pointerupoutside', (pointer) => this.handlePointerUp(pointer));
    this.foundGraphics = this.add.graphics().setDepth(20);
    this.drawFoundMarkers();
    this.onReady?.(this);
  }
  getActivePointers() { return this.input.manager.pointers.filter((pointer) => pointer.isDown); }
  handlePointerDown(pointer) {
    const active = this.getActivePointers();
    if (active.length >= 2) { this.drag = null; this.pinchDistance = distance(active[0], active[1]); this.pinchZoom = this.cameras.main.zoom; return; }
    this.drag = { id: pointer.id, x: pointer.x, y: pointer.y, moved: false };
  }
  handlePointerMove(pointer) {
    const active = this.getActivePointers();
    if (active.length >= 2 && this.pinchDistance) {
      const nextDistance = distance(active[0], active[1]);
      if (nextDistance > 0) this.cameras.main.setZoom(Phaser.Math.Clamp(this.pinchZoom * nextDistance / this.pinchDistance, 0.55, 2.4));
      return;
    }
    if (!this.drag || this.drag.id !== pointer.id || !pointer.isDown) return;
    const deltaX = pointer.x - this.drag.x, deltaY = pointer.y - this.drag.y;
    if (Math.hypot(deltaX, deltaY) > 7) this.drag.moved = true;
    if (this.drag.moved) { this.cameras.main.scrollX -= deltaX / this.cameras.main.zoom; this.cameras.main.scrollY -= deltaY / this.cameras.main.zoom; }
    this.drag.x = pointer.x; this.drag.y = pointer.y;
  }
  handlePointerUp(pointer) {
    if (this.pinchDistance !== null) { this.pinchDistance = null; this.pinchZoom = null; return; }
    if (!this.drag || this.drag.id !== pointer.id) return;
    const wasTap = !this.drag.moved; this.drag = null;
    if (wasTap) { const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y); this.checkTarget(world.x, world.y); }
  }
  checkTarget(x, y) {
    const target = this.page.targets.find((item) => item.required !== false && !this.foundIds.has(item.id) && pointInHitArea({ x, y }, item.hitArea));
    if (!target) { this.onMiss?.(); return false; }
    this.foundIds.add(target.id); this.drawFoundMarkers(); this.onFound?.(target, this.foundIds.size); return true;
  }
  drawFoundMarkers() {
    this.foundGraphics.clear();
    for (const target of this.page.targets) {
      if (!this.foundIds.has(target.id)) continue;
      const area = target.hitArea;
      const x = area.type === 'polygon' ? area.points.reduce((sum, point) => sum + point.x, 0) / area.points.length : area.x;
      const y = area.type === 'polygon' ? area.points.reduce((sum, point) => sum + point.y, 0) / area.points.length : area.y;
      this.foundGraphics.lineStyle(5, 0x2f8064, 0.9).strokeCircle(x, y, 36);
    }
  }
  zoomBy(factor) { this.cameras.main.setZoom(Phaser.Math.Clamp(this.cameras.main.zoom * factor, 0.55, 2.4)); }
  resetView() {
    const { width, height } = this.page.scene;
    this.cameras.main.setZoom(Math.min(this.scale.width / width, this.scale.height / height));
    this.cameras.main.centerOn(width / 2, height / 2);
  }
  highlightTarget(targetId) {
    const target = this.page.targets.find((item) => item.id === targetId);
    if (!target) return;
    const area = target.hitArea;
    const x = area.type === 'polygon' ? area.points.reduce((sum, point) => sum + point.x, 0) / area.points.length : area.x;
    const y = area.type === 'polygon' ? area.points.reduce((sum, point) => sum + point.y, 0) / area.points.length : area.y;
    const ring = this.add.circle(x, y, 56, 0xf0c66e, 0.22).setDepth(30);
    this.tweens.add({ targets: ring, alpha: 0, scale: 1.6, duration: 900, onComplete: () => ring.destroy() });
  }
}
function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
