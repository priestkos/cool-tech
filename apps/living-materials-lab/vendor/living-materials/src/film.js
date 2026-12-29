// Every stage can be filmed: makeFilm(stage) gives a page the window.film the capture tools in rig/ look for.

/**
 * @param {import('./stage.js').Stage} stage made with { autoplay: false, resize: false } on a canvas of the wanted size
 * @param {{duration?:number, samples?:number, live?:boolean, onStep?:(t:number,dt:number,i:number)=>any}} [options]
 *   samples: pictures averaged per frame · live: film the real-time picture instead, exactly as visitors see it
 */
export async function makeFilm(stage, { duration = 6, samples = 16, live = false, onStep = null } = {}) {
  stage.stop();
  await stage.settled();
  const view = document.createElement('canvas'), g = view.getContext('2d', { alpha: false });
  view.width = stage.canvas.width;
  view.height = stage.canvas.height;
  const film = {
    duration, canvas: view, ready: true, stage,
    async step(i, dt) {
      if (onStep) await onStep(i * dt, dt, i);
      await stage.settled();
      if (i === 0) stage.step(1 / 120); // the first picture needs a state
      else stage.step(dt);
      if (live) {
        stage._live(stage.context.getCurrentTexture().createView(), stage.passes.final);
        g.drawImage(stage.canvas, 0, 0);
      }
      if (live || i % 8 === 0) await stage.device.queue.onSubmittedWorkDone();
      await Promise.resolve();
    },
    async render() {
      if (live) return;
      const p = await stage.capture({ samples, pixels: true });
      g.putImageData(new ImageData(p.data, p.width, p.height), 0, 0);
    },
  };
  globalThis.film = film;
  return film;
}

/** The usual page set-up: size and options from the address bar (?w=1280&h=720&samples=16&live=1&quality=high). */
export function filmOptions(query = location.search) {
  const Q = new URLSearchParams(query), n = (k, d) => (Q.has(k) ? +Q.get(k) : d);
  return { Q, capture: Q.has('capture'), width: n('w', 1280), height: n('h', 720), samples: n('samples', 16), live: Q.get('live') === '1', quality: Q.get('quality') || 'high' };
}
