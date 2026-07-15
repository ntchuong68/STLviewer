import { Model3D } from './Model3D'

export function parseSTL(buffer: ArrayBuffer, fileName: string): Model3D {
  const view = new DataView(buffer)
  const magic = new TextDecoder('US-ASCII').decode(new Uint8Array(buffer, 0, 6))
  if (magic.startsWith('solid')) return parseAscii(buffer, fileName)
  return parseBinary(view, fileName)
}

function parseAscii(buffer: ArrayBuffer, fileName: string): Model3D {
  const text = new TextDecoder('US-ASCII').decode(buffer)
  const lines = text.split('\n')
  const model = new Model3D()
  model.name = fileName
  const verts: number[] = []
  const norms: number[] = []
  const idx: number[] = []
  let currentNx = 0, currentNy = 0, currentNz = 1
  let vertexOffset = 0

  for (let line of lines) {
    line = line.trim()
    if (!line) continue
    if (line.startsWith('solid ')) {
      model.name = line.substring(6).trim() || fileName
    } else if (line.startsWith('facet normal ')) {
      const parts = line.substring(13).trim().split(/\s+/)
      if (parts.length >= 3) {
        currentNx = parseFloat(parts[0])
        currentNy = parseFloat(parts[1])
        currentNz = parseFloat(parts[2])
      }
    } else if (line.startsWith('vertex ')) {
      const parts = line.substring(7).trim().split(/\s+/)
      if (parts.length >= 3) {
        const x = parseFloat(parts[0]), y = parseFloat(parts[1]), z = parseFloat(parts[2])
        verts.push(x, y, z)
        norms.push(currentNx, currentNy, currentNz)
        if (x < model.minX) model.minX = x
        if (x > model.maxX) model.maxX = x
        if (y < model.minY) model.minY = y
        if (y > model.maxY) model.maxY = y
        if (z < model.minZ) model.minZ = z
        if (z > model.maxZ) model.maxZ = z
      }
    } else if (line === 'endloop') {
      if (verts.length >= 9) {
        idx.push(vertexOffset, vertexOffset + 1, vertexOffset + 2)
        vertexOffset += 3
      }
    }
  }

  model.vertexCount = verts.length / 3
  model.triangleCount = idx.length / 3
  model.indexCount = idx.length
  model.vertices = new Float32Array(verts)
  model.normals = new Float32Array(norms)
  model.indices = new Uint16Array(idx)
  if (model.triangleCount === 0) throw new Error('No triangles found in STL')
  model.computeBounds()
  return model
}

function parseBinary(view: DataView, fileName: string): Model3D {
  let offset = 80
  const triangleCount = view.getUint32(offset, true)
  offset += 4
  if (triangleCount <= 0 || triangleCount > 10000000) throw new Error('Invalid triangle count: ' + triangleCount)

  const model = new Model3D()
  model.name = fileName
  model.triangleCount = triangleCount
  model.vertexCount = triangleCount * 3
  model.indexCount = triangleCount * 3

  const verts = new Float32Array(triangleCount * 9)
  const norms = new Float32Array(triangleCount * 9)
  const idx = new Uint16Array(triangleCount * 3)

  for (let i = 0; i < triangleCount; i++) {
    const nx = view.getFloat32(offset, true); offset += 4
    const ny = view.getFloat32(offset, true); offset += 4
    const nz = view.getFloat32(offset, true); offset += 4
    const off = i * 9
    for (let j = 0; j < 3; j++) {
      const x = view.getFloat32(offset, true); offset += 4
      const y = view.getFloat32(offset, true); offset += 4
      const z = view.getFloat32(offset, true); offset += 4
      verts[off + j * 3] = x
      verts[off + j * 3 + 1] = y
      verts[off + j * 3 + 2] = z
      norms[off + j * 3] = nx
      norms[off + j * 3 + 1] = ny
      norms[off + j * 3 + 2] = nz
      if (x < model.minX) model.minX = x
      if (x > model.maxX) model.maxX = x
      if (y < model.minY) model.minY = y
      if (y > model.maxY) model.maxY = y
      if (z < model.minZ) model.minZ = z
      if (z > model.maxZ) model.maxZ = z
    }
    offset += 2
    idx[i * 3] = i * 3; idx[i * 3 + 1] = i * 3 + 1; idx[i * 3 + 2] = i * 3 + 2
  }

  model.vertices = verts
  model.normals = norms
  model.indices = idx
  model.computeBounds()
  return model
}
