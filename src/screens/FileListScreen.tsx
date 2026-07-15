import React, { useCallback } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, SafeAreaView } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import type { RootStackParamList } from '../navigation/AppNavigator'

type Nav = NativeStackNavigationProp<RootStackParamList>

export default function FileListScreen() {
  const navigation = useNavigation<Nav>()

  const pickFile = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true })
    if (!result.canceled && result.assets?.length) {
      const a = result.assets[0]
      navigation.navigate('Viewer', { uri: a.uri, name: a.name || 'model' })
    }
  }, [navigation])

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>STL Viewer</Text>
      </View>
      <View style={styles.center}>
        <TouchableOpacity style={styles.btn} onPress={pickFile}>
          <Text style={styles.btnIcon}>📂</Text>
          <Text style={styles.btnText}>Open STL / 3MF File</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a1a1f' },
  header: { padding: 16, paddingTop: 8, backgroundColor: '#26262b', borderBottomWidth: 1, borderBottomColor: '#333' },
  title: { color: '#eee', fontSize: 24, fontWeight: '700' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  btn: { backgroundColor: '#3a7bd5', borderRadius: 12, padding: 20, alignItems: 'center', width: '80%' },
  btnIcon: { fontSize: 32, marginBottom: 8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
})
