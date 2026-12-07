// input.js — one place that listens: keyboard state with per-frame edge
// detection, canvas pointer (clicks for the star map, aim for the ship),
// and a touch joystick so the game plays on a phone as well as a desktop.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.edges = new Set();
    this.pointer = { x: 0, y: 0, inside: false };
    this.clicks = [];
    this.joy = { active: false, id: null, ax: 0, ay: 0, dx: 0, dy: 0 };

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.edges.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left;
      this.pointer.y = e.clientY - r.top;
      this.pointer.inside = true;
      if (this.joy.active && e.pointerId === this.joy.id) {
        const dx = e.clientX - this.joy.ax;
        const dy = e.clientY - this.joy.ay;
        const len = Math.hypot(dx, dy) || 1;
        const cap = Math.min(len, 52);
        this.joy.dx = (dx / len) * (cap / 52);
        this.joy.dy = (dy / len) * (cap / 52);
      }
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (e.pointerType === 'touch' && x < r.width * 0.45 && y > r.height * 0.4) {
        this.joy.active = true;
        this.joy.id = e.pointerId;
        this.joy.ax = e.clientX;
        this.joy.ay = e.clientY;
        this.joy.dx = 0;
        this.joy.dy = 0;
      } else {
        this.clicks.push({ x, y });
      }
    });
    const endJoy = (e) => {
      if (this.joy.active && e.pointerId === this.joy.id) {
        this.joy.active = false;
        this.joy.dx = 0;
        this.joy.dy = 0;
      }
    };
    canvas.addEventListener('pointerup', endJoy);
    canvas.addEventListener('pointercancel', endJoy);
    canvas.addEventListener('pointerleave', () => { this.pointer.inside = false; });
  }

  down(code) {
    return this.keys.has(code);
  }

  // True only on the frame the key went down; call endFrame() after the
  // update so an edge is never read twice.
  pressed(code) {
    return this.edges.has(code);
  }

  thrustVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA') || this.down('ArrowLeft')) x -= 1;
    if (this.down('KeyD') || this.down('ArrowRight')) x += 1;
    if (this.down('KeyW') || this.down('ArrowUp')) y -= 1;
    if (this.down('KeyS') || this.down('ArrowDown')) y += 1;
    if (this.joy.active && (this.joy.dx !== 0 || this.joy.dy !== 0)) {
      return { x: this.joy.dx, y: this.joy.dy };
    }
    const len = Math.hypot(x, y);
    if (len > 0) { x /= len; y /= len; }
    return { x, y };
  }

  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  endFrame() {
    this.edges.clear();
  }
}
