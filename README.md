# STLViewer - React Native (Expo)

Port của app Android STLViewer sang React Native. Hiển thị file STL/3MF 3D.

## Build IPA bằng EAS Build

```bash
npm install -g eas-cli
eas login
eas build -p ios --profile production
```

Tải `.ipa` từ link Expo gửi về.

## Cài lên iPhone

Dùng **Sideloadly**: kéo `.ipa` vào, nhập Apple ID, Start.
