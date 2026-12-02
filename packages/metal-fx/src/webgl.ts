import type { RingGeometry } from './geometry'
import type { PresetMode } from './presets'
import { FRAG_SRC, VERT_SRC } from './shader'

export interface RingRenderer {
  draw(geometry: RingGeometry, preset: PresetMode, strength: number, seconds: number): boolean
  dispose(): void
}

function compile(gl: WebGLRenderingContext, kind: number, source: string): WebGLShader {
  const shader = gl.createShader(kind)

  if (!shader) {
    throw new Error('MetalFx could not create a shader')
  }

  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    return shader
  }

  const message = gl.getShaderInfoLog(shader)

  gl.deleteShader(shader)
  throw new Error(message || 'MetalFx shader compilation failed')
}

function colorChannels(hex: string): [number, number, number] {
  const color = Number.parseInt(hex.slice(1), 16)

  return [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255]
}

export function createRingRenderer(gl: WebGLRenderingContext): RingRenderer {
  const program = gl.createProgram()

  if (!program) {
    throw new Error('MetalFx could not create a program')
  }

  const shaders: WebGLShader[] = []

  try {
    shaders.push(compile(gl, gl.VERTEX_SHADER, VERT_SRC))
    shaders.push(compile(gl, gl.FRAGMENT_SHADER, FRAG_SRC))
    for (const shader of shaders) {
      gl.attachShader(program, shader)
    }

    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'MetalFx program linking failed')
    }
  } catch (error) {
    gl.deleteProgram(program)
    throw error
  } finally {
    for (const shader of shaders) {
      gl.deleteShader(shader)
    }
  }

  const vertexBuffer = gl.createBuffer()

  if (!vertexBuffer) {
    gl.deleteProgram(program)
    throw new Error('MetalFx could not create a vertex buffer')
  }

  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

  const position = gl.getAttribLocation(program, 'a_position')

  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  const uniform = (name: string) => gl.getUniformLocation(program, `u_${name}`)
  const colors = [1, 2, 3, 4, 5].map((index) => uniform(`color${index}`))
  const resolution = uniform('resolution')
  const size = uniform('size')
  const crop = uniform('crop')
  const radius = uniform('radius')
  const ring = uniform('ring')
  const strengthUniform = uniform('strength')
  const scale = uniform('scale')
  const vignette = uniform('vignette')
  const vignetteOpacity = uniform('vigOpacity')
  const opacity = uniform('opacity')
  const time = uniform('time')

  let lastPreset: PresetMode | undefined
  let lastGeometry: RingGeometry | undefined
  let lastStrength: number | undefined

  return {
    draw(geometry, preset, strength, seconds) {
      const width = gl.drawingBufferWidth
      const height = gl.drawingBufferHeight

      if (!width || !height) {
        return false
      }

      gl.viewport(0, 0, width, height)
      gl.uniform2f(resolution, width, height)
      if (geometry !== lastGeometry) {
        gl.uniform2f(size, geometry.width, geometry.height)
        gl.uniform2f(crop, geometry.cropX, geometry.cropY)
        gl.uniform1f(radius, geometry.radius)
        gl.uniform1f(ring, geometry.thickness)
        lastGeometry = geometry
      }

      if (preset !== lastPreset) {
        preset.colors.forEach((color, index) => {
          gl.uniform3f(colors[index], ...colorChannels(color))
        })

        gl.uniform1f(scale, preset.scale)
        gl.uniform1f(vignette, preset.vignette)
        gl.uniform1f(vignetteOpacity, preset.vigOpacity)
        gl.uniform1f(opacity, preset.opacity)
        lastPreset = preset
      }

      if (strength !== lastStrength) {
        gl.uniform1f(strengthUniform, strength)
        lastStrength = strength
      }

      gl.uniform1f(time, seconds * preset.speed)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return true
    },
    dispose() {
      gl.deleteBuffer(vertexBuffer)
      gl.deleteProgram(program)
    },
  }
}
