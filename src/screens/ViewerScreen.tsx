import React, { useEffect, useState } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView, ActivityIndicator, StatusBar } from 'react-native'
import { useRoute, useNavigation } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { RootStackParamList } from '../navigation/AppNavigator'
import * as FileSystem from 'expo-file-system'
import ModelViewer from '../components/ModelViewer'
import { Model3D } from '../services/Model3D'
import { parseSTL } from '../services/STLParser'
import { parse3MF } from '../services/MF3Parser'
import { MeshAnalyzer, Hole } from '../services/MeshAnalyzer'

type Route = RouteProp<RootStackParamList, 'Viewer'>

const COLORS: [string, [number, number, number]][] = [
  ['Gray', [0.7,0.7,0.75]], ['White', [1,1,1]], ['Blue', [0.44,0.44,1]],
  ['Green', [0.3,0.6,1]], ['Red', [1,0.3,0.3]], ['Yellow', [1,0.8,0.1]],
  ['Orange', [1,0.5,0.1]], ['Purple', [0.7,0.3,0.9]], ['Cyan', [0.2,0.8,0.8]],
  ['Pink', [1,0.6,0.8]],
]

export default function ViewerScreen() {
  const route = useRoute<Route>()
  const navigation = useNavigation()
  const { uri, name } = route.params

  const [model, setModel] = useState<Model3D | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [colorIdx, setColorIdx] = useState(0)
  const [showDim, setShowDim] = useState(false)
  const [showAnalysis, setShowAnalysis] = useState(false)
  const [holes, setHoles] = useState<Hole[]>([])
  const [thickV, setThickV] = useState(false)
  const [thickMin, setThickMin] = useState(0)
  const [thickMax, setThickMax] = useState(0)
  const [thickAvg, setThickAvg] = useState(0)

  useEffect(() => { loadModel() }, [uri])

  async function loadModel() {
    setLoading(true); setError('')
    try {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 })
      const str = atob(b64)
      const bytes = new Uint8Array(str.length)
      for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i)

      const m = name.toLowerCase().endsWith('.3mf')
        ? parse3MF(bytes.buffer, name) : parseSTL(bytes.buffer, name)
      setModel(m); setColorIdx(0)

      const analyzer = new MeshAnalyzer(m)
      setTimeout(() => {
        analyzer.analyze()
        setHoles(analyzer.holes); setThickV(analyzer.thickValid)
        setThickMin(analyzer.thickMin); setThickMax(analyzer.thickMax); setThickAvg(analyzer.thickAvg)
        if (analyzer.holes.length > 0 || analyzer.thickValid) setShowAnalysis(true)
      }, 100)
    } catch (e: any) { setError(e.message || 'Failed to load model') }
    finally { setLoading(false) }
  }

  if (error) return (
    <SafeAreaView style={styles.container}>
      <View style={styles.errBox}><Text style={styles.errTitle}>Error</Text><Text style={styles.errText}>{error}</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}><Text style={styles.backBtnText}>Back</Text></TouchableOpacity>
      </View>
    </SafeAreaView>
  )

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}><Text style={styles.backBtnText}>← Back</Text></TouchableOpacity>
        {model && <Text style={styles.info}>{model.name} | {model.triangleCount} tris</Text>}
      </View>

      <ModelViewer model={model} color={COLORS[colorIdx][1]} showDimensions={showDim} showAnalysis={showAnalysis}
        holes={holes} thickValid={thickV} thickMin={thickMin} thickMax={thickMax} thickAvg={thickAvg} />

      {model && <View style={styles.sizeBar}><Text style={styles.sizeText}>{model.getSizeString()}</Text></View>}

      <View style={styles.controls}>
        <TouchableOpacity style={styles.ctrl} onPress={() => setColorIdx((p)=>(p+1)%COLORS.length)}>
          <Text style={styles.ctrlIcon}>🎨</Text><Text style={styles.ctrlLabel}>Color</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.ctrl, showDim && styles.active]} onPress={() => setShowDim(!showDim)}>
          <Text style={styles.ctrlIcon}>📐</Text><Text style={styles.ctrlLabel}>Dim</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.ctrl, showAnalysis && styles.active]} onPress={() => setShowAnalysis(!showAnalysis)}>
          <Text style={styles.ctrlIcon}>🔍</Text><Text style={styles.ctrlLabel}>Analysis</Text></TouchableOpacity>
      </View>

      {loading && <View style={styles.loading}><ActivityIndicator size="large" color="#50b3ff" /><Text style={styles.loadingText}>Loading...</Text></View>}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:'#1a1a1f' },
  topBar: { flexDirection:'row', alignItems:'center', padding:12, backgroundColor:'#26262b', borderBottomWidth:1, borderBottomColor:'#333' },
  backBtnText: { color:'#50b3ff', fontSize:16, marginRight:12 },
  info: { color:'#aaa', fontSize:12, flex:1 },
  sizeBar: { backgroundColor:'rgba(0,0,0,0.6)', padding:6, alignItems:'center' },
  sizeText: { color:'#50b3ff', fontSize:13 },
  controls: { flexDirection:'row', justifyContent:'space-evenly', padding:12, backgroundColor:'#26262b', borderTopWidth:1, borderTopColor:'#333' },
  ctrl: { alignItems:'center', padding:8, borderRadius:8 },
  active: { backgroundColor:'rgba(80,179,255,0.2)' },
  ctrlIcon: { fontSize:22 }, ctrlLabel: { color:'#aaa', fontSize:11, marginTop:2 },
  errBox: { flex:1, justifyContent:'center', alignItems:'center', padding:24 },
  errTitle: { color:'#e53935', fontSize:20, fontWeight:'700', marginBottom:8 },
  errText: { color:'#aaa', fontSize:14, textAlign:'center', marginBottom:20 },
  backBtn: { backgroundColor:'#3a7bd5', borderRadius:8, padding:12, paddingHorizontal:24 },
  loading: { ...StyleSheet.absoluteFillObject, justifyContent:'center', alignItems:'center', backgroundColor:'rgba(0,0,0,0.7)' },
  loadingText: { color:'#aaa', marginTop:12, fontSize:14 },
})
