import { getApp, getApps, initializeApp } from "firebase/app";
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from "firebase/storage";

const STORAGE_BUCKET = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function getFirebaseStorage() {
  if (!STORAGE_BUCKET) {
    throw new Error("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET is not configured");
  }
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getStorage(app, STORAGE_BUCKET);
}

export async function uploadPostImage(file: File): Promise<string> {
  const storage = getFirebaseStorage();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const fileRef = ref(storage, `posts/${Date.now()}-${safeName}`);

  const snapshot = await uploadBytes(fileRef, file, {
    contentType: file.type,
  });

  return getDownloadURL(snapshot.ref);
}

export async function deletePostImageByUrl(imageUrl?: string): Promise<void> {
  if (!imageUrl) return;
  const isFirebaseUrl =
    imageUrl.includes("firebasestorage.googleapis.com") ||
    imageUrl.includes("firebasestorage.app");
  if (!isFirebaseUrl) return;

  try {
    const storage = getFirebaseStorage();
    const fileRef = ref(storage, imageUrl);
    await deleteObject(fileRef);
  } catch {
    // Ignore if object was already deleted or inaccessible
  }
}
