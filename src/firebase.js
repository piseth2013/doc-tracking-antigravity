import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// TODO: Replace the following with your app's Firebase project configuration
const firebaseConfig = {
    apiKey: "AIzaSyB5eYlefxwyko6Y8dM27atIFAT-NJl5g6g",
    authDomain: "doc-tracking-backend.firebaseapp.com",
    projectId: "doc-tracking-backend",
    storageBucket: "doc-tracking-backend.firebasestorage.app",
    messagingSenderId: "66852497564",
    appId: "1:66852497564:web:81dac408c5daf19a1d6559"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
