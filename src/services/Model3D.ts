export class Model3D {
  vertices: Float32Array = new Float32Array()
  normals: Float32Array = new Float32Array()
  indices: Uint16Array = new Uint16Array()
  triangleCount = 0
  vertexCount = 0
  indexCount = 0
  name = ''

  minX = Infinity; maxX = -Infinity
  minY = Infinity; maxY = -Infinity
  minZ = Infinity; maxZ = -Infinity

  centerX = 0; centerY = 0; centerZ = 0
  size = 1

  computeBounds() {
    this.centerX = (this.minX + this.maxX) / 2
    this.centerY = (this.minY + this.maxY) / 2
    this.centerZ = (this.minZ + this.maxZ) / 2
    this.size = Math.max(this.maxX - this.minX, Math.max(this.maxY - this.minY, this.maxZ - this.minZ))
    if (this.size < 0.001) this.size = 1
  }

  getSizeString(): string {
    const w = this.maxX - this.minX
    const h = this.maxY - this.minY
    const d = this.maxZ - this.minZ
    return `${w.toFixed(1)} x ${h.toFixed(1)} x ${d.toFixed(1)} mm`
  }
}
