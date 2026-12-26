// A single full-screen WebGL2 program at a time. Used by the viewer and tests.
class StudyRenderer {
  constructor(canvas, floating = false) {
    const gl = canvas.getContext("webgl2", { antialias: false, preserveDrawingBuffer: true });
    if (!gl) throw Error("This browser has no WebGL2 context.");
    this.gl = gl;
    this.vertex = this.compile(gl.VERTEX_SHADER, `#version 300 es
      void main() {
        gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.);
      }`);
    if (floating) {
      if (!gl.getExtension("EXT_color_buffer_float")) throw Error("Floating-point targets unavailable");
      this.target = gl.createFramebuffer();
      this.texture = gl.createTexture();
    }
  }

  compile(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw Error(log);
    }
    return shader;
  }

  load(source) {
    const gl = this.gl;
    if (gl.isContextLost()) throw Error("WebGL2 context lost");
    if (this.program) gl.useProgram(null);
    const shader = this.compile(gl.FRAGMENT_SHADER, source);
    const program = gl.createProgram();
    gl.attachShader(program, this.vertex);
    gl.attachShader(program, shader);
    gl.linkProgram(program);
    gl.deleteShader(shader);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw Error(log);
    }
    if (this.program) gl.deleteProgram(this.program);
    gl.useProgram(program);
    this.program = program;
    this.uniforms = new Map();
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); ++i) {
      const {name, type} = gl.getActiveUniform(program, i);
      this.uniforms.set(name, {type, location: gl.getUniformLocation(program, name)});
    }
  }

  draw(width, height, values, read = false) {
    const gl = this.gl;
    if (gl.isContextLost()) throw Error("WebGL2 context lost");
    if (this.program) gl.useProgram(this.program);
    if (width !== this.width || height !== this.height) {
      gl.canvas.width = width;
      gl.canvas.height = height;
      if (this.target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.target);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
          throw Error("Incomplete float framebuffer");
      }
      gl.viewport(0, 0, width, height);
      this.width = width;
      this.height = height;
    }
    for (const [key, value] of Object.entries({...values, uResolution: [width, height]})) {
      if (!this.uniforms.has(key)) continue;
      const {type, location} = this.uniforms.get(key);
      if (type === gl.FLOAT_VEC2) gl.uniform2fv(location, value);
      else if (type === gl.FLOAT_VEC3) gl.uniform3fv(location, value);
      else if (type === gl.FLOAT) gl.uniform1f(location, value);
      else gl.uniform1i(location, value);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (read) {
      const ArrayType = this.target ? Float32Array : Uint8Array;
      const pixels = new ArrayType(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, this.target ? gl.FLOAT : gl.UNSIGNED_BYTE, pixels);
      const error = gl.getError();
      if (error || gl.isContextLost()) throw Error("WebGL error " + error);
      return pixels;
    }
  }
}
export { StudyRenderer };
