// A transparent 2D canvas over the 3D view for crisp interface marks:
// health bars, construction progress and the drag-selection box.

import { healthColor } from '../colors.js';

export class Overlay {
  constructor(stage, glCanvas) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'overlay3d';
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
    glCanvas.after(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.width = 1;
    this.height = 1;
    this.dpr = 1;
  }

  resize(w, h, dpr) {
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  /**
   * @param {{x:number,y:number,w:number,pct:number,full:boolean,progress?:number,mana?:number,hero?:boolean,pips?:number,room?:number}[]} bars
   *   x/y: screen position of the bar's centre-bottom; w: width in px. `mana`
   *   (0..1) puts a thin violet bar under the health, `hero` adds a gold star,
   *   `pips` of `room` show how many passengers are on board.
   * @param {{x:number,y:number,w:number,h:number}|null} dragRect
   */
  draw(bars, dragRect) {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    for (const b of bars) {
      if (!b.full && b.pct >= 1 && b.progress === undefined) continue;
      const x = Math.round(b.x - b.w / 2);
      const y = Math.round(b.y - 5);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(x - 1, y - 1, b.w + 2, 6);
      ctx.fillStyle = healthColor(b.pct);
      ctx.fillRect(x, y, Math.max(0, b.w * b.pct), 4);
      if (b.progress !== undefined) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(x - 1, y + 6, b.w + 2, 5);
        ctx.fillStyle = '#e6b84f';
        ctx.fillRect(x, y + 7, b.w * b.progress, 3);
      }
      if (b.mana !== undefined) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(x - 1, y + 5, b.w + 2, 4);
        ctx.fillStyle = '#b07cff';
        ctx.fillRect(x, y + 5, b.w * Math.min(1, Math.max(0, b.mana)), 3);
      }
      if (b.hero) this.star(x - 7, y + 2, 6);
      for (let i = 0; i < (b.room || 0); i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(x - 1 + i * 6, y - 8, 6, 6);
        ctx.fillStyle = i < b.pips ? '#ffe08a' : '#4b4a45';
        ctx.fillRect(x + i * 6, y - 7, 4, 4);
      }
    }
    if (dragRect) {
      ctx.strokeStyle = '#7dff8a';
      ctx.fillStyle = 'rgba(125,255,138,0.08)';
      ctx.fillRect(dragRect.x, dragRect.y, dragRect.w, dragRect.h);
      ctx.strokeRect(dragRect.x + 0.5, dragRect.y + 0.5, dragRect.w, dragRect.h);
    }
  }

  star(x, y, r) {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const k = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.stroke();
    ctx.fillStyle = '#ffd24a';
    ctx.fill();
  }

  dispose() {
    this.canvas.remove();
  }
}
