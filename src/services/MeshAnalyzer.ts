import { Model3D } from './Model3D'

export interface Hole {
  cx: number; cy: number; cz: number
  nx: number; ny: number; nz: number
  diameter: number
  vertexCount: number
  points: number[][]
}

export class MeshAnalyzer {
  model: Model3D
  holes: Hole[] = []
  thickMin = 0; thickMax = 0; thickAvg = 0
  thickValid = false

  constructor(model: Model3D) { this.model = model }

  analyze() {
    this.findHoles()
    this.measureThickness()
  }

  private findHoles() {
    const idx = this.model.indices, triCount = this.model.triangleCount
    const edgeMap = new Map<string, { a: number; b: number; count: number }>()
    const key = (a: number, b: number) => Math.min(a, b) + '_' + Math.max(a, b)

    for (let i = 0; i < triCount; i++) {
      const i0 = idx[i*3], i1 = idx[i*3+1], i2 = idx[i*3+2]
      this.addEdge(edgeMap, i0, i1); this.addEdge(edgeMap, i1, i2); this.addEdge(edgeMap, i2, i0)
    }

    const boundaryEdges: { a: number; b: number }[] = []
    for (const e of edgeMap.values()) { if (e.count === 1) boundaryEdges.push(e) }
    if (boundaryEdges.length === 0) return

    const used = new Array(boundaryEdges.length).fill(false)
    const loops: number[][] = []
    for (let i = 0; i < boundaryEdges.length; i++) {
      if (used[i]) continue
      const loop: number[] = []
      const e = boundaryEdges[i]; loop.push(e.a, e.b); used[i] = true
      let found: boolean
      do {
        found = false
        const last = loop[loop.length - 1]
        for (let j = 0; j < boundaryEdges.length; j++) {
          if (used[j]) continue
          const ej = boundaryEdges[j]
          if (ej.a === last) { loop.push(ej.b); used[j] = true; found = true; break }
          else if (ej.b === last) { loop.push(ej.a); used[j] = true; found = true; break }
        }
      } while (found)
      if (loop.length >= 6) loops.push(loop)
    }

    const verts = this.model.vertices
    for (const loop of loops) {
      const hole: Hole = { cx:0,cy:0,cz:0, nx:0,ny:0,nz:0, diameter:0, vertexCount: loop.length, points: [] }
      for (const vi of loop) hole.points.push([verts[vi*3], verts[vi*3+1], verts[vi*3+2]])
      this.fitCircle(hole)
      if (hole.diameter > 0) this.holes.push(hole)
    }
  }

  private addEdge(map: Map<string, { a: number; b: number; count: number }>, a: number, b: number) {
    const k = Math.min(a, b) + '_' + Math.max(a, b)
    const v = map.get(k)
    if (!v) map.set(k, { a: Math.min(a,b), b: Math.max(a,b), count: 1 })
    else v.count++
  }

  private fitCircle(hole: Hole) {
    const pts = hole.points, n = pts.length
    if (n < 6) return
    let cx = 0, cy = 0, cz = 0
    for (const p of pts) { cx += p[0]; cy += p[1]; cz += p[2] }
    cx /= n; cy /= n; cz /= n
    const half = Math.floor(n / 2)
    const p0 = pts[0], pm = pts[half], pn = pts[n - 1]
    let ax = pm[0]-p0[0], ay = pm[1]-p0[1], az = pm[2]-p0[2]
    let bx = pn[0]-pm[0], by = pn[1]-pm[1], bz = pn[2]-pm[2]
    let nnx = ay*bz - az*by, nny = az*bx - ax*bz, nnz = ax*by - ay*bx
    let nl = Math.sqrt(nnx*nnx + nny*nny + nnz*nnz)
    if (nl > 0) { nnx /= nl; nny /= nl; nnz /= nl }

    let avgDist = 0
    for (const p of pts) {
      const dx = p[0]-cx, dy = p[1]-cy, dz = p[2]-cz
      const dp = dx*nnx + dy*nny + dz*nnz
      avgDist += Math.sqrt((dx-dp*nnx)**2 + (dy-dp*nny)**2 + (dz-dp*nnz)**2)
    }
    avgDist /= n

    let ref = [0,0,1]
    if (Math.abs(nnz) > 0.99) ref = [1,0,0]
    let ux = ref[1]*nnz - ref[2]*nny, uy = ref[2]*nnx - ref[0]*nnz, uz = ref[0]*nny - ref[1]*nnx
    let ul = Math.sqrt(ux*ux + uy*uy + uz*uz)
    if (ul < 1e-10) { ref = [0,0,1]; ul = 1 }
    ux /= ul; uy /= ul; uz /= ul
    const vx = nny*uz - nnz*uy, vy = nnz*ux - nnx*uz, vz = nnx*uy - nny*ux

    let sumU=0,sumV=0,sumUU=0,sumUV=0,sumVV=0,sumRU=0,sumRV=0
    for (const p of pts) {
      const dx = p[0]-cx, dy = p[1]-cy, dz = p[2]-cz
      const u = dx*ux+dy*uy+dz*uz, v = dx*vx+dy*vy+dz*vz, r = Math.sqrt(u*u+v*v)
      sumU+=u; sumV+=v; sumUU+=u*u; sumUV+=u*v; sumVV+=v*v; sumRU+=r*u; sumRV+=r*v
    }
    const A = sumUU-sumU*sumU/n, B = sumUV-sumU*sumV/n, C = sumVV-sumV*sumV/n
    const D = sumRU-avgDist*sumU, E = sumRV-avgDist*sumV, det = 2*(A*C-B*B)
    if (Math.abs(det) < 1e-15) return
    const dcx = (C*D - B*E)/det, dcy = (A*E - B*D)/det
    cx += dcx*ux + dcy*vx; cy += dcx*uy + dcy*vy; cz += dcx*uz + dcy*vz

    let radius = 0
    for (const p of pts) {
      const dx = p[0]-cx, dy = p[1]-cy, dz = p[2]-cz
      const dp = dx*nnx + dy*nny + dz*nnz
      radius += Math.sqrt((dx-dp*nnx)**2 + (dy-dp*nny)**2 + (dz-dp*nnz)**2)
    }
    radius /= n
    hole.cx = cx; hole.cy = cy; hole.cz = cz
    hole.nx = nnx; hole.ny = nny; hole.nz = nnz
    hole.diameter = radius * 2
  }

  private measureThickness() {
    const verts = this.model.vertices, idx = this.model.indices
    const triCount = this.model.triangleCount
    const sampleCount = Math.min(2000, Math.max(500, Math.floor(triCount / 10)))
    const thicknesses: number[] = []

    for (let s = 0; s < sampleCount; s++) {
      const ti = Math.floor(Math.random() * triCount)
      const i0 = idx[ti*3], i1 = idx[ti*3+1], i2 = idx[ti*3+2]
      const ax=verts[i0*3],ay=verts[i0*3+1],az=verts[i0*3+2]
      const bx=verts[i1*3],by=verts[i1*3+1],bz=verts[i1*3+2]
      const cx=verts[i2*3],cy=verts[i2*3+1],cz=verts[i2*3+2]
      let r1=Math.random(),r2=Math.random()
      if (r1+r2>1) { r1=1-r1; r2=1-r2 }
      const px=ax+r1*(bx-ax)+r2*(cx-ax), py=ay+r1*(by-ay)+r2*(cy-ay), pz=az+r1*(bz-az)+r2*(cz-az)
      const ux=bx-ax,uy=by-ay,uz=bz-az, vx=cx-ax,vy=cy-ay,vz=cz-az
      let nnx=uy*vz-uz*vy, nny=uz*vx-ux*vz, nnz=ux*vy-uy*vx
      let nl=Math.sqrt(nnx*nnx+nny*nny+nnz*nnz)
      if (nl<1e-10) continue
      nnx/=nl; nny/=nl; nnz/=nl
      const maxDist=this.model.size*2
      const t=this.rayIntersect(px,py,pz,nnx,nny,nnz,maxDist)
      if (t>0 && t<maxDist) thicknesses.push(t)
    }
    if (thicknesses.length>=10) {
      this.thickValid=true; this.thickMin=Infinity; this.thickMax=-Infinity
      let sum=0
      for (const t of thicknesses) { if (t<this.thickMin) this.thickMin=t; if (t>this.thickMax) this.thickMax=t; sum+=t }
      this.thickAvg=sum/thicknesses.length
    }
  }

  private rayIntersect(ox:number,oy:number,oz:number, dx:number,dy:number,dz:number, maxT:number): number {
    const verts=this.model.vertices, idx=this.model.indices, triCount=this.model.triangleCount
    let bestT=maxT; const eps=1e-8
    for (let i=0; i<triCount; i++) {
      const i0=idx[i*3],i1=idx[i*3+1],i2=idx[i*3+2]
      const ax=verts[i0*3],ay=verts[i0*3+1],az=verts[i0*3+2]
      const bx=verts[i1*3],by=verts[i1*3+1],bz=verts[i1*3+2]
      const cx=verts[i2*3],cy=verts[i2*3+1],cz=verts[i2*3+2]
      const e1x=bx-ax,e1y=by-ay,e1z=bz-az, e2x=cx-ax,e2y=cy-ay,e2z=cz-az
      const hx=dy*e2z-dz*e2y, hy=dz*e2x-dx*e2z, hz=dx*e2y-dy*e2x
      const det=e1x*hx+e1y*hy+e1z*hz
      if (det>-eps && det<eps) continue
      const invDet=1/det
      const sx=ox-ax,sy=oy-ay,sz=oz-az
      const u=(sx*hx+sy*hy+sz*hz)*invDet
      if (u<0||u>1) continue
      const qx=sy*e1z-sz*e1y, qy=sz*e1x-sx*e1z, qz=sx*e1y-sy*e1x
      const v=(dx*qx+dy*qy+dz*qz)*invDet
      if (v<0||u+v>1) continue
      const t=(e2x*qx+e2y*qy+e2z*qz)*invDet
      if (t>eps && t<bestT) bestT=t
    }
    return bestT<maxT ? bestT : -1
  }
}
