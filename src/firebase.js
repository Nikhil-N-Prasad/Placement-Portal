// Import the functions you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";   // ✅ ADD THIS
import { getFirestore } from "firebase/firestore"; // ✅ (for students)

// Your Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyCjuUiMK1yKUkGDoCouQrRqWmSVNv32VpE",
  authDomain: "placement-system-e2e0c.firebaseapp.com",
  projectId: "placement-system-e2e0c",
  storageBucket: "placement-system-e2e0c.firebasestorage.app",
  messagingSenderId: "739649004018",
  appId: "1:739649004018:web:05de0e9e244b341e2fcb6b",
  measurementId: "G-SK3HRLX85K"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// ✅ EXPORT AUTH (THIS FIXES YOUR ERROR)
export const auth = getAuth(app);

// ✅ OPTIONAL: Firestore (you said you're using it)
export const db = getFirestore(app);