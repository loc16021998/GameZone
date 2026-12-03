/**
 * Minimal Web Audio + vibration fakes for tests (happy-dom has neither).
 * The fake AudioParam is STRICT like real browsers: exponential ramps to ≤ 0 or non-finite values throw,
 * so a broken sound recipe fails the tests instead of failing silently on a phone.
 */
export class FakeParam {
  value = 0;
  calls: string[] = [];
  private check(v: number, name: string) {
    if (!Number.isFinite(v)) throw new TypeError(`${name}: non-finite ${v}`);
  }
  setValueAtTime(v: number, t: number) {
    this.check(v, 'setValueAtTime');
    this.check(t, 'time');
    this.value = v;
    this.calls.push('set');
    return this;
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.check(v, 'linearRamp');
    this.check(t, 'time');
    this.value = v;
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.check(v, 'exponentialRamp');
    this.check(t, 'time');
    if (v <= 0) throw new RangeError(`exponentialRamp to ${v}`);
    this.value = v;
    return this;
  }
  setTargetAtTime(v: number, t: number, k: number) {
    this.check(v, 'setTarget');
    this.check(t, 'time');
    this.check(k, 'timeConstant');
    this.value = v;
    return this;
  }
}

class FakeNode {
  connected: FakeNode[] = [];
  disconnected = false;
  constructor(readonly ctx: FakeAudioContext, readonly kind: string) {
    ctx.nodes.push(this);
  }
  connect<T>(n: T): T {
    this.connected.push(n as unknown as FakeNode);
    return n;
  }
  disconnect() {
    this.disconnected = true;
  }
}

class FakeSource extends FakeNode {
  onended: (() => void) | null = null;
  started = false;
  at = -1;
  stopped = false;
  type = 'sine';
  buffer: unknown = null;
  frequency = new FakeParam();
  start(t = 0) {
    if (!Number.isFinite(t)) throw new TypeError('start time');
    this.started = true;
    this.at = t;
  }
  stop(t = 0) {
    if (!Number.isFinite(t)) throw new TypeError('stop time');
    this.stopped = true;
  }
  end() {
    this.onended?.();
  }
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  /** make the next constructor throw (e.g. "too many AudioContexts") */
  static failNext = false;
  state: 'suspended' | 'running' | 'interrupted' | 'closed' = 'suspended';
  currentTime = 0;
  sampleRate = 8000;
  nodes: FakeNode[] = [];
  resumes = 0;
  destination: FakeNode;

  constructor() {
    if (FakeAudioContext.failNext) {
      FakeAudioContext.failNext = false;
      throw new Error('blocked');
    }
    this.destination = new FakeNode(this, 'destination');
    FakeAudioContext.instances.push(this);
  }
  resume() {
    this.resumes++;
    if (this.state !== 'closed') this.state = 'running';
    return Promise.resolve();
  }
  suspend() {
    this.state = 'suspended';
    return Promise.resolve();
  }
  createGain() {
    const n = new FakeNode(this, 'gain') as FakeNode & { gain: FakeParam };
    n.gain = new FakeParam();
    return n;
  }
  createOscillator() {
    return new FakeSource(this, 'osc');
  }
  createBufferSource() {
    return new FakeSource(this, 'buffer');
  }
  createBiquadFilter() {
    const n = new FakeNode(this, 'filter') as FakeNode & { frequency: FakeParam; type: string };
    n.frequency = new FakeParam();
    n.type = 'lowpass';
    return n;
  }
  createBuffer(_ch: number, len: number) {
    const d = new Float32Array(len);
    return { length: len, getChannelData: () => d };
  }
  /** sources (oscillators + noise) created so far */
  get sources(): FakeSource[] {
    return this.nodes.filter((n): n is FakeSource => n instanceof FakeSource);
  }
  get oscillators() {
    return this.nodes.filter((n) => n.kind === 'osc').length;
  }
  /** fire onended on every source (frees the engine's voice count) */
  endAll() {
    for (const s of this.sources) s.end();
  }
}

export const fakeAudioCtor = FakeAudioContext as unknown as typeof AudioContext;

/** A fake navigator with vibrate(): records every pattern; can be told to throw or to refuse. */
export class FakeVibrate {
  calls: (number | number[])[] = [];
  mode: 'ok' | 'throw' | 'refuse' = 'ok';
  vibrate = (p: number | number[]) => {
    if (this.mode === 'throw') throw new Error('NotAllowedError');
    this.calls.push(p);
    return this.mode === 'ok';
  };
  /** patterns sent, without the cancel (0) calls */
  get patterns() {
    return this.calls.filter((p) => p !== 0);
  }
}
