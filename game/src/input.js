// Keyboard and mouse input, normalised into one control state per frame.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseDown = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.clicked = false;      // edge-triggered, cleared each frame by main
    this.pressed = new Set();  // edge-triggered keys, cleared each frame
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      this.mouseDown = true;
      this.clicked = true;
      this.updateMouse(canvas, e);
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    canvas.addEventListener('mousemove', (e) => this.updateMouse(canvas, e));
  }

  updateMouse(canvas, e) {
    const r = canvas.getBoundingClientRect();
    this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  }

  // Steering/throttle for the player kart. Mouse held = accelerate toward
  // the pointer side, so the game is fully playable with either device.
  controls() {
    const k = this.keys;
    let steer = 0, throttle = 0;
    if (k.has('a') || k.has('arrowleft')) steer -= 1;
    if (k.has('d') || k.has('arrowright')) steer += 1;
    if (k.has('w') || k.has('arrowup')) throttle += 1;
    if (k.has('s') || k.has('arrowdown')) throttle -= 1;
    if (this.mouseDown && throttle === 0) {
      throttle = 1;
      if (this.mouseX < 520) steer = -1;
      else if (this.mouseX > 760) steer = 1;
    }
    return {
      steer,
      throttle,
      drift: k.has('shift'),
      useItem: this.pressed.has(' ') || this.pressed.has('e') || this.clicked,
    };
  }

  endFrame() {
    this.clicked = false;
    this.pressed.clear();
  }
}
