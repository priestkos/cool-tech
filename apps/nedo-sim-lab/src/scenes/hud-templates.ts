/** Upstream HUD markup (ids must match example main.ts). */
export const ATELIER_HUD = `
<details id="panel" class="scene-panel" open>
  <summary>
    <span class="name">Atelier Nocturne</span>
    <span class="toggle" aria-hidden="true">+</span>
  </summary>
  <div class="body">
    <p id="panel-msg" hidden></p>
    <div class="ctl"><div class="row"><span>Fabric</span></div><div id="swatches"></div></div>
    <div class="ctl"><div class="row"><label for="wind">Wind</label></div><input id="wind" type="range" min="0" max="100" value="0" /></div>
    <div class="ctl"><div class="row"><label for="turn">Turntable</label></div><input id="turn" type="range" min="0" max="100" value="25" /></div>
    <div class="buttons">
      <button id="gust" class="act wide primary" type="button">Gust</button>
      <button id="reset" class="act" type="button">Reset</button>
      <button id="pause" class="act" type="button">Pause</button>
    </div>
    <span id="status"></span>
  </div>
</details>
<div id="stats">— fps</div>
`

export const GELEE_HUD = `
<details id="panel" class="scene-panel" open>
  <summary>
    <span class="name">Gelée</span>
    <span class="toggle" aria-hidden="true">+</span>
  </summary>
  <div class="body">
    <p id="panel-msg" hidden></p>
    <div class="ctl"><div class="row"><label for="firmness">Firmness</label><output id="firmness-val">1.00×</output></div><input id="firmness" type="range" min="-100" max="100" value="0" /></div>
    <div class="ctl"><div class="row"><label for="wobble">Wobble</label><output id="wobble-val">supple</output></div><input id="wobble" type="range" min="0" max="100" value="50" /></div>
    <div class="ctl"><div class="row"><label for="gravity">Gravity</label><output id="gravity-val">1.00 g</output></div><input id="gravity" type="range" min="5" max="150" value="100" /></div>
    <div class="buttons">
      <button id="jolt-btn" class="act wide primary" type="button">Jolt</button>
      <button id="replate-btn" class="act" type="button">Reset</button>
      <button id="pause-btn" class="act" type="button">Pause</button>
    </div>
  </div>
</details>
<div id="stats">— fps</div>
<div id="veil"></div>
`