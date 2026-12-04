import { Component, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';
import { Persona } from '../core/models';
import { AvatarRenderer, AvatarState } from './avatar-renderer';

/** Animated 2D meeting avatar. Drive it with `state`, and call talk()/wordPulse() for lip-sync. */
@Component({
  selector: 'app-avatar',
  template: '',
  host: { class: 'avatar-wrap' },
})
export class AvatarComponent implements OnDestroy {
  readonly persona = input.required<Persona>();
  readonly state = input<AvatarState>('idle');

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private renderer?: AvatarRenderer;

  constructor() {
    effect(() => {
      const p = this.persona();
      this.renderer?.destroy();
      this.renderer = new AvatarRenderer(this.host.nativeElement, p);
    });
    effect(() => {
      const s = this.state();
      this.renderer?.setState(s);
    });
  }

  startTalking(): void { this.renderer?.startTalking(); }
  stopTalking(): void { this.renderer?.stopTalking(); }
  wordPulse(): void { this.renderer?.wordPulse(); }

  ngOnDestroy(): void { this.renderer?.destroy(); }
}
