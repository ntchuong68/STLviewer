import React from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import FileListScreen from '../screens/FileListScreen'
import ViewerScreen from '../screens/ViewerScreen'

export type RootStackParamList = {
  FileList: undefined
  Viewer: { uri: string; name: string }
}

const Stack = createNativeStackNavigator<RootStackParamList>()

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#1a1a1f' } }}>
        <Stack.Screen name="FileList" component={FileListScreen} />
        <Stack.Screen name="Viewer" component={ViewerScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  )
}
