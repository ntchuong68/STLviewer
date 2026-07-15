import React, { useRef, useState, useEffect } from 'react'
import { View, StyleSheet, PanResponder, Text } from 'react-native'
import { GLView } from 'expo-gl'
import { Renderer } from 'expo-three'
import * as THREE from 'three'
import { Model3D } from '../services/Model3D'
import { Hole } from '../services/MeshAnalyzer'

interface Props {
  model: Model3D | null
  color: [number, number, number]
  showDimensions: boolean
  showAnalysis: boolean
  holes: Hole[]
  thickValid: boolean
  thickMin: number; thickMax: number; thickAvg: number
}

export default function ModelViewer({
  model, color, showDimensions, showAnalysis,
  holes, thickValid, thickMin, thickMax, thickAvg,
}: Props) {
  const [ready, setReady] = useState(false)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<any>(null)
  const meshRef = useRef<THREE.Mesh | null>(null)
  const bboxRef = useRef<THREE.LineSegments | null>(null)
  const rotX = useRef(0.26); const rotY = useRef(-0.52)
  const zoom = useRef(1); const panX = useRef(0); const panY = useRef(0)
  const prevPos = useRef({ x: 0, y: 0 })
  const animRef = useRef<number>(0)

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => { prevPos.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY } },
    onPanResponderMove: (e, gs) => {
      const dx = e.nativeEvent.pageX - prevPos.current.x
      const dy = e.nativeEvent.pageY - prevPos.current.y
      prevPos.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY }
      if (gs.numberActiveTouches === 1) { rotY.current += dx * 0.01; rotX.current += dy * 0.01 }
      else { panX.current += dx * 0.005; panY.current -= dy * 0.005 }
    },
  })).current

  const onContextCreate = (gl: any) => {
    const renderer = new Renderer({ gl })
    renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight)
    renderer.setClearColor(0x26262b)
    rendererRef.current = renderer

    const scene = new THREE.Scene()
    sceneRef.current = scene
    const camera = new THREE.PerspectiveCamera(45, gl.drawingBufferWidth / gl.drawingBufferHeight, 0.1, 100)
    camera.position.set(0, 0, 5)
    cameraRef.current = camera

    scene.add(new THREE.AmbientLight(0x888888))
    const dl = new THREE.DirectionalLight(0xffffff, 1)
    dl.position.set(0.5, -0.7, 1); scene.add(dl)
    setReady(true)

    const animate = () => {
      animRef.current = requestAnimationFrame(animate)
      renderer.render(scene, camera)
      gl.endFrameEXP()
    }
    animate()
  }

  useEffect(() => { return () => cancelAnimationFrame(animRef.current) }, [])

  useEffect(() => {
    const scene = sceneRef.current, camera = cameraRef.current
    if (!scene || !camera || !model) return
    if (meshRef.current) { scene.remove(meshRef.current); meshRef.current.geometry.dispose() }
    if (bboxRef.current) { scene.remove(bboxRef.current); bboxRef.current.geometry.dispose() }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(model.vertices), 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(model.normals), 3))
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(model.indices), 1))

    const mat = new THREE.MeshPhongMaterial({
      color: new THREE.Color(color[0], color[1], color[2]),
      side: THREE.DoubleSide, specular: new THREE.Color(0x222222), shininess: 30,
    })
    const mesh = new THREE.Mesh(geo, mat)
    meshRef.current = mesh
    const scale = 1 / model.size
    mesh.position.set(-model.centerX * scale, -model.centerY * scale, -model.centerZ * scale)
    mesh.scale.set(scale, scale, scale)
    scene.add(mesh)

    const bgeo = new THREE.BufferGeometry()
    const corners = new Float32Array([
      model.minX,model.minY,model.minZ, model.maxX,model.minY,model.minZ,
      model.maxX,model.minY,model.maxZ, model.minX,model.minY,model.maxZ,
      model.minX,model.maxY,model.minZ, model.maxX,model.maxY,model.minZ,
      model.maxX,model.maxY,model.maxZ, model.minX,model.maxY,model.maxZ,
    ])
    const edges = new Uint16Array([0,1,1,2,2,3,3,0, 4,5,5,6,6,7,7,4, 0,4,1,5,2,6,3,7])
    bgeo.setAttribute('position', new THREE.BufferAttribute(corners, 3))
    bgeo.setIndex(new THREE.BufferAttribute(edges, 1))
    const bbox = new THREE.LineSegments(bgeo, new THREE.LineBasicMaterial({ color: 0x50b3ff }))
    bbox.position.copy(mesh.position); bbox.scale.copy(mesh.scale)
    bbox.visible = showDimensions
    bboxRef.current = bbox; scene.add(bbox)

    rotX.current = 0.26; rotY.current = -0.52; zoom.current = 1; panX.current = 0; panY.current = 0
  }, [model])

  useEffect(() => { if (bboxRef.current) bboxRef.current.visible = showDimensions }, [showDimensions])
  useEffect(() => {
    if (!meshRef.current) return
    const mat = meshRef.current.material as THREE.MeshPhongMaterial
    mat.color.setRGB(color[0], color[1], color[2])
  }, [color])

  useEffect(() => {
    if (!rendererRef.current || !cameraRef.current || !meshRef.current) return
    const cam = cameraRef.current
    const scale = model ? 1/model.size : 1
    const eyeZ = 5 / zoom.current
    cam.position.set(panX.current*0.01, -panY.current*0.01, eyeZ)
    cam.lookAt(panX.current*0.01, -panY.current*0.01, 0)
    meshRef.current.rotation.x = rotX.current
    meshRef.current.rotation.y = rotY.current
  })

  return (
    <View style={styles.container} {...pan.panHandlers}>
      <GLView style={styles.gl} onContextCreate={onContextCreate} />
      {showAnalysis && (
        <View style={styles.bar}>
          <Text style={styles.barText}>
            Holes: {holes?.length || 0}
            {thickValid ? `  |  Wall: ${thickMin.toFixed(1)}-${thickMax.toFixed(1)} avg ${thickAvg.toFixed(1)}mm` : ''}
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#26262b' },
  gl: { flex: 1 },
  bar: { position: 'absolute', bottom: 8, left: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 8, padding: 10 },
  barText: { color: '#ffcc66', fontSize: 13, textAlign: 'center' },
})
