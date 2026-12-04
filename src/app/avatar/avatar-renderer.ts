// 2D animated SVG avatar renderer: blinks, looks around, nods while listening, moves the mouth while speaking.
import { Persona, PersonaLook } from '../core/models';

export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking';

const NS = 'http://www.w3.org/2000/svg';
let uid = 0;

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

function hairBack(style: PersonaLook['hairStyle'], color: string): string {
  if (style === 'long') return `<path d="M42 122 Q36 46 100 44 Q164 46 158 122 L164 212 Q146 222 132 198 L68 198 Q54 222 36 212 Z" fill="${color}"/>`;
  if (style === 'bun') return `<circle cx="100" cy="46" r="21" fill="${color}"/>`;
  return '';
}

function hairFront(style: PersonaLook['hairStyle'], color: string): string {
  if (style === 'long') return `<path d="M47 112 Q50 54 100 53 Q150 54 153 112 Q146 84 122 76 Q108 90 70 86 Q54 92 47 112 Z" fill="${color}"/>`;
  if (style === 'bun') return `<path d="M48 110 Q48 58 100 56 Q152 58 152 110 Q146 80 100 74 Q54 80 48 110 Z" fill="${color}"/>`;
  return `<path d="M47 112 Q42 52 100 50 Q158 52 153 112 Q150 84 132 78 Q112 70 84 76 Q58 80 47 112 Z" fill="${color}"/>`;
}

export class AvatarRenderer {
  private state: AvatarState = 'idle';
  private mouthOpen = 0; private mouthTarget = 0; private mouthWide = 0;
  private talking = false; private nextMouthAt = 0;
  private nextBlink = performance.now() + 1500; private blinkUntil = 0;
  private look = { x: 0, y: 0 }; private lookTarget = { x: 0, y: 0 }; private nextLook = 0;
  private nodUntil = 0;
  private raf = 0;
  private el!: {
    head: SVGGElement; body: SVGGElement; brows: SVGGElement; eyes: SVGGElement[]; irises: SVGGElement[];
    inner: SVGPathElement; clip: SVGPathElement; line: SVGPathElement; teeth: SVGRectElement; tongue: SVGEllipseElement;
  };

  constructor(container: HTMLElement, private persona: Persona) {
    this.render(container);
    this.raf = requestAnimationFrame(this.loop);
  }

  private render(container: HTMLElement): void {
    const L = this.persona.look; const id = `av${++uid}`;
    const skinDark = shade(L.skin, -0.12);
    container.innerHTML = `
<svg viewBox="0 0 200 240" xmlns="${NS}" class="avatar-svg" aria-label="${this.persona.name}">
  <defs>
    <clipPath id="${id}-mouth"><path class="mouth-shape"/></clipPath>
  </defs>
  <g class="av-body">
    <path d="M14 240 Q20 200 70 194 L130 194 Q180 200 186 240 Z" fill="${L.shirt}"/>
    <path d="M84 194 L100 214 L116 194 Z" fill="${shade(L.shirt, 0.25)}"/>
    <rect x="86" y="160" width="28" height="40" rx="10" fill="${skinDark}"/>
  </g>
  <g class="av-head">
    ${hairBack(L.hairStyle, L.hair)}
    <ellipse cx="49" cy="124" rx="8" ry="12" fill="${skinDark}"/>
    <ellipse cx="151" cy="124" rx="8" ry="12" fill="${skinDark}"/>
    <ellipse cx="100" cy="118" rx="52" ry="62" fill="${L.skin}"/>
    ${L.beard ? `<path d="M50 125 Q54 178 100 182 Q146 178 150 125 Q146 160 120 162 Q100 154 80 162 Q54 160 50 125 Z" fill="${L.hair}" opacity="0.55"/>` : ''}
    <ellipse cx="72" cy="140" rx="9" ry="5" fill="#ff8a8a" opacity="0.18"/>
    <ellipse cx="128" cy="140" rx="9" ry="5" fill="#ff8a8a" opacity="0.18"/>
    ${hairFront(L.hairStyle, L.hair)}
    <g class="av-brows" stroke="${shade(L.hair, 0.05)}" stroke-width="3.2" stroke-linecap="round" fill="none">
      <path class="brow-l" d="M70 101 Q80 96 90 100"/>
      <path class="brow-r" d="M110 100 Q120 96 130 101"/>
    </g>
    <g class="av-eye eye-l"><ellipse cx="80" cy="117" rx="9" ry="6.5" fill="#fff"/>
      <g class="iris"><circle cx="80" cy="117" r="4.6" fill="${L.eyes}"/><circle cx="80" cy="117" r="2.1" fill="#111"/><circle cx="81.6" cy="115.4" r="1.2" fill="#fff"/></g></g>
    <g class="av-eye eye-r"><ellipse cx="120" cy="117" rx="9" ry="6.5" fill="#fff"/>
      <g class="iris"><circle cx="120" cy="117" r="4.6" fill="${L.eyes}"/><circle cx="120" cy="117" r="2.1" fill="#111"/><circle cx="121.6" cy="115.4" r="1.2" fill="#fff"/></g></g>
    ${L.glasses ? `<g fill="none" stroke="#222" stroke-width="2.2"><rect x="66" y="106" width="28" height="21" rx="7"/><rect x="106" y="106" width="28" height="21" rx="7"/><path d="M94 115 Q100 111 106 115"/></g>` : ''}
    <path d="M100 122 Q95 138 99 143 Q103 145 107 141" fill="none" stroke="${skinDark}" stroke-width="2.4" stroke-linecap="round"/>
    <g class="av-mouth">
      <path class="mouth-inner" fill="#5b1f24"/>
      <g clip-path="url(#${id}-mouth)">
        <rect class="teeth" x="80" y="150" width="40" height="6" fill="#fff"/>
        <ellipse class="tongue" cx="100" cy="170" rx="9" ry="5" fill="#d86a6f"/>
      </g>
      <path class="mouth-line" fill="none" stroke="${L.lips}" stroke-width="3" stroke-linecap="round"/>
    </g>
  </g>
</svg>`;
    const q = <T extends Element>(s: string) => container.querySelector(s) as T;
    const all = <T extends Element>(s: string) => [...container.querySelectorAll(s)] as T[];
    this.el = {
      head: q('.av-head'), body: q('.av-body'), brows: q('.av-brows'),
      eyes: all('.av-eye'), irises: all('.iris'),
      inner: q('.mouth-inner'), clip: q('.mouth-shape'), line: q('.mouth-line'), teeth: q('.teeth'), tongue: q('.tongue'),
    };
    this.drawMouth(0, 0);
  }

  private drawMouth(open: number, wide: number): void {
    const cy = 156, w = 24 + wide * 8 - open * 4, h = open * 15;
    const x1 = 100 - w / 2, x2 = 100 + w / 2;
    if (h < 1) {
      const smile = this.state === 'thinking' ? 1 : 5;
      this.el.line.setAttribute('d', `M${x1} ${cy} Q100 ${cy + smile} ${x2} ${cy}`);
      this.el.inner.setAttribute('d', ''); this.el.clip.setAttribute('d', '');
      this.el.teeth.style.display = 'none'; this.el.tongue.style.display = 'none';
      return;
    }
    const d = `M${x1} ${cy} Q100 ${cy - 3 - h * 0.15} ${x2} ${cy} Q100 ${cy + h * 1.9 + 3} ${x1} ${cy} Z`;
    this.el.inner.setAttribute('d', d); this.el.clip.setAttribute('d', d); this.el.line.setAttribute('d', d);
    this.el.teeth.style.display = ''; this.el.tongue.style.display = '';
    this.el.teeth.setAttribute('y', String(cy - 3));
    this.el.tongue.setAttribute('cy', String(cy + h * 1.6));
  }

  setState(state: AvatarState): void {
    this.state = state;
    if (state === 'thinking') this.lookTarget = { x: 2.5, y: -2.5 };
    else this.lookTarget = { x: 0, y: 0 };
    if (state === 'listening') this.nod();
  }

  nod(): void { this.nodUntil = performance.now() + 700; }

  startTalking(): void { this.talking = true; this.setState('speaking'); }
  stopTalking(): void { this.talking = false; this.mouthTarget = 0; }
  /** Called on each spoken word boundary for snappier lip-sync. */
  wordPulse(): void { this.mouthTarget = 0.65 + Math.random() * 0.35; this.mouthWide = Math.random(); this.nextMouthAt = performance.now() + 110; }

  private loop = (t: number): void => {
    // Blink
    if (t > this.nextBlink) { this.blinkUntil = t + 130; this.nextBlink = t + 2200 + Math.random() * 3500; }
    const blink = t < this.blinkUntil ? 0.1 : 1;
    // Eye movement
    if (this.state !== 'thinking' && t > this.nextLook) {
      this.lookTarget = Math.random() < 0.6 ? { x: 0, y: 0 } : { x: (Math.random() - 0.5) * 4, y: (Math.random() - 0.5) * 2 };
      this.nextLook = t + 1200 + Math.random() * 2500;
    }
    this.look.x += (this.lookTarget.x - this.look.x) * 0.12;
    this.look.y += (this.lookTarget.y - this.look.y) * 0.12;
    // Mouth
    if (this.talking && t > this.nextMouthAt) {
      this.mouthTarget = Math.random() < 0.18 ? 0.05 : 0.25 + Math.random() * 0.6;
      this.mouthWide = Math.random();
      this.nextMouthAt = t + 70 + Math.random() * 90;
    }
    this.mouthOpen += (this.mouthTarget - this.mouthOpen) * 0.35;
    this.drawMouth(this.mouthOpen < 0.04 ? 0 : this.mouthOpen, this.mouthWide);
    // Head motion
    const sway = Math.sin(t / 1400) * (this.talking ? 2.2 : 1.1);
    let nodY = 0;
    if (t < this.nodUntil) nodY = Math.sin(((this.nodUntil - t) / 700) * Math.PI * 2) * 3;
    const tilt = this.state === 'listening' ? 3 : this.state === 'thinking' ? -2.5 : 0;
    const bob = this.talking ? Math.sin(t / 180) * 0.8 : 0;
    this.el.head.setAttribute('transform', `rotate(${sway + tilt} 100 170) translate(0 ${nodY + bob})`);
    this.el.body.setAttribute('transform', `translate(0 ${Math.sin(t / 1900) * 0.8})`);
    const browLift = this.state === 'listening' ? -2.5 : this.state === 'thinking' ? -1.5 : this.talking ? -Math.max(0, this.mouthOpen - 0.6) * 4 : 0;
    this.el.brows.setAttribute('transform', `translate(0 ${browLift})`);
    this.el.eyes.forEach(e => e.setAttribute('transform', `translate(0 ${117 * (1 - blink)}) scale(1 ${blink})`));
    this.el.irises.forEach(i => i.setAttribute('transform', `translate(${this.look.x} ${this.look.y})`));
    this.raf = requestAnimationFrame(this.loop);
  };

  destroy(): void { cancelAnimationFrame(this.raf); }
}
