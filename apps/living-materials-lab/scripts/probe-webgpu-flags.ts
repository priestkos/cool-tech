import { chromium } from "playwright"
import { chromiumExecutable } from "./software-chromium-args.ts"

const FLAG_SETS: { name: string; args: string[] }[] = [
  {
    name: "swiftshader-default",
    args: [
      "--no-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--enable-unsafe-webgpu",
      "--disable-gpu-sandbox",
    ],
  },
  {
    name: "swiftshader-vulkan",
    args: [
      "--no-sandbox",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--enable-unsafe-webgpu",
      "--enable-features=Vulkan",
      "--disable-gpu-sandbox",
    ],
  },
  {
    name: "dawn-swiftshader",
    args: [
      "--no-sandbox",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--enable-unsafe-webgpu",
      "--use-cmd-decoder=passthrough",
      "--disable-gpu-sandbox",
    ],
  },
  {
    name: "webgpu-compatibility",
    args: [
      "--no-sandbox",
      "--enable-unsafe-webgpu",
      "--enable-features=AllowWebGPUCompatibilityMode",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  },
]

const TEST_HTML = `data:text/html,${encodeURIComponent(`
<!doctype html><canvas id=c width=320 height=240></canvas><pre id=o></pre>
<script type=module>
const out = document.getElementById('o');
try {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) { out.textContent = 'no adapter'; }
  else {
    const device = await adapter.requestDevice();
    const ctx = c.getContext('webgpu');
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({ device, format });
    const module = device.createShaderModule({ code: '@vertex fn vs(@builtin(vertex_index) i: u32)->@builtin(position) vec4f { const p=array(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3)); return vec4f(p[i],0,1);} @fragment fn fs()->@location(0) vec4f { return vec4f(0.2,0.6,1.0,1.0);}' });
    const pipe = device.createRenderPipeline({ layout:'auto', vertex:{module, entryPoint:'vs'}, fragment:{module, entryPoint:'fs', targets:[{format}]}});
    const enc = device.createCommandEncoder();
    const pass = enc.beginRenderPass({ colorAttachments:[{ view: ctx.getCurrentTexture().createView(), clearValue:{r:0,g:0,b:0,a:1}, loadOp:'clear', storeOp:'store'}]});
    pass.setPipeline(pipe); pass.draw(3); pass.end();
    device.queue.submit([enc.finish()]);
    await device.queue.onSubmittedWorkDone();
    const pixels = new Uint8Array(4); await ctx.getCurrentTexture().read?(0):0;
    out.textContent = 'ok adapter='+JSON.stringify(adapter.info||{});
  }
} catch (e) { out.textContent = 'err '+e; }
</script>
`)}`

for (const set of FLAG_SETS) {
  const browser = await chromium.launch({ executablePath: chromiumExecutable, headless: true, args: set.args })
  const page = await browser.newPage()
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto(TEST_HTML)
  await page.waitForTimeout(2000)
  const text = await page.locator("#o").innerText()
  await browser.close()
  console.log(JSON.stringify({ name: set.name, result: text, errors: errors.slice(0, 3) }))
}