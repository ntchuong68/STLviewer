import { Model3D } from './Model3D'

export function parse3MF(buffer: ArrayBuffer, fileName: string): Model3D {
  const view = new DataView(buffer)
  let offset = 0

  const entries: { name: string; data: Uint8Array }[] = []
  while (offset < buffer.byteLength - 30) {
    const sig = view.getUint32(offset, true)
    if (sig !== 0x04034b50) break
    offset += 4; offset += 2
    offset += 4
    const compSize = view.getUint32(offset, true); offset += 4
    const uncompSize = view.getUint32(offset, true); offset += 4
    const nameLen = view.getUint16(offset, true); offset += 2
    const extraLen = view.getUint16(offset, true); offset += 2
    offset -= 26

    const nameBytes = new Uint8Array(buffer, offset, nameLen)
    const entryName = new TextDecoder().decode(nameBytes)
    offset += nameLen + extraLen

    let data: Uint8Array
    if (compSize === uncompSize) {
      data = new Uint8Array(buffer, offset, uncompSize)
    } else {
      data = inflate(new Uint8Array(buffer, offset, compSize), uncompSize)
    }
    offset += compSize
    entries.push(entries)
  }

  let modelData: Uint8Array | null = null
  for (const entry of entries) {
    if (entry.name.endsWith('.model')) { modelData = entry.data; break }
  }
  if (!modelData) throw new Error('No .model file found in 3MF archive')
  return parseModelXml(modelData, fileName)
}

function inflate(data: Uint8Array, expectedSize: number): Uint8Array {
  const result = new Uint8Array(expectedSize)
  let src = 0, dst = 0
  while (src < data.length && dst < expectedSize) {
    const header = data[src++]
    if (header < 0x80) {
      result[dst++] = data[src++]
    } else {
      src++
      const len = ((header & 0x7f) << 8 | data[src++]) + 3
      const dist = ((data[src++] << 8) | data[src++]) + 1
      for (let i = 0; i < len && dst < expectedSize; i++) {
        result[dst] = result[dst - dist]
        dst++
      }
    }
  }
  return result
}

function parseModelXml(data: Uint8Array, fileName: string): Model3D {
  const xml = new TextDecoder('UTF-8').decode(data)
  const model = new Model3D()
  model.name = fileName
  const verts: number[] = []
  const triIdx: number[] = []

  const vertexRe = /<vertex[^>]*\/?>/g
  const triRe = /<triangle[^>]*\/?>/g
  let m: RegExpExecArray | null

  while ((m = vertexRe.exec(xml)) !== null) {
    const x = parseAttr(m[0], 'x')
    const y = parseAttr(m[0], 'y')
    const z = parseAttr(m[0], 'z')
    if (x != null && y != null && z != null) {
      verts.push(x, y, z)
      if (x < model.minX) model.minX = x
      if (x > model.maxX) model.maxX = x
      if (y < model.minY) model.minY = y
      if (y > model.maxY) model.maxY = y
      if (z < model.minZ) model.minZ = z
      if (z > model.maxZ) model.maxZ = z
    }
  }
  while ((m = triRe.exec(xml)) !== null) {
    const v1 = parseIntAttr(m[0], 'v1')
    const v2 = parseIntAttr(m[0], 'v2')
    const v3 = parseIntAttr(m[0], 'v3')
    if (v1 != null && v2 != null && v3 != null) triIdx.push(v1, v2, v3)
  }

  const vc = verts.length / 3
  const tc = triIdx.length / 3
  if (tc === 0) throw new Error('No triangles found in 3MF')

  const vertices = new Float32Array(verts)
  const normals = new Float32Array(verts.length)

  for (let i = 0; i < tc; i++) {
    const i0 = triIdx[i * 3], i1 = triIdx[i * 3 + 1], i2 = triIdx[i * 3 + 2]
    const ax = vertices[i0*3], ay = vertices[i0*3+1], az = vertices[i0*3+2]
    const bx = vertices[i1*3], by = vertices[i1*3+1], bz = vertices[i1*3+2]
    const cx = vertices[i2*3], cy = vertices[i2*3+1], cz = vertices[i2*3+2]
    const ux = bx-ax, uy = by-ay, uz = bz-az
    const vx = cx-ax, vy = cy-ay, vz = cz-az
    let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx
    const len = Math.sqrt(nx*nx + ny*ny + nz*nz)
    if (len > 0) { nx /= len; ny /= len; nz /= len }
    normals[i0*3] += nx; normals[i0*3+1] += ny; normals[i0*3+2] += nz
    normals[i1*3] += nx; normals[i1*3+1] += ny; normals[i1*3+2] += nz
    normals[i2*3] += nx; normals[i2*3+1] += ny; normals[i2*3+2] += nz
  }
  for (let i = 0; i < vc; i++) {
    let nx = normals[i*3], ny = normals[i*3+1], nz = normals[i*3+2]
    const len = Math.sqrt(nx*nx + ny*ny + nz*nz)
    if (len > 0) { normals[i*3] /= len; normals[i*3+1] /= len; normals[i*3+2] /= len }
  }

  model.vertices = vertices; model.normals = normals
  model.vertexCount = vc; model.triangleCount = tc
  model.indexCount = triIdx.length
  model.indices = new Uint16Array(triIdx)
  model.computeBounds()
  return model
}

function parseAttr(tag: string, name: string): number | null {
  const re = new RegExp(`${name}\\s*=\\s*"([^"]*)"`)
  const m = re.exec(tag)
  return m ? parseFloat(m[1]) : null
}
function parseIntAttr(tag: string, name: string): number | null {
  const re = new RegExp(`${name}\\s*=\\s*"([^"]*)"`)
  const m = re.exec(tag)
  return m ? parseInt(m[1], 10) : null
}
