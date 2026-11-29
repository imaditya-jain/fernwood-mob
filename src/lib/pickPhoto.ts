import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Alert, Linking } from "react-native";

/** Asks for permission (explaining how to fix a refusal) and lets the person take or choose a photo. Returns its uri. */
export async function pickPhoto(source: "camera" | "library", purpose: string): Promise<string | null> {
  const permission = source === "camera" ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    Alert.alert(source === "camera" ? "Camera access is off" : "Photo access is off", `Allow it in your phone's settings to ${purpose}.`, [
      { text: "Not now", style: "cancel" },
      { text: "Open settings", onPress: () => void Linking.openSettings() },
    ]);
    return null;
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.9, allowsEditing: false, exif: false };
  const picked = source === "camera" ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  return picked.canceled ? null : (picked.assets[0]?.uri ?? null);
}

/** Shrinks a camera photo before it is sent: the server needs far less than many megabytes. */
export async function shrinkPhoto(uri: string): Promise<string> {
  return (await manipulateAsync(uri, [{ resize: { width: 1600 } }], { compress: 0.85, format: SaveFormat.JPEG })).uri;
}
