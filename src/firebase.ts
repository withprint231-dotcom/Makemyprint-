import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCA1_4QhrJCln_ajs7CCUnJa8ywJXAwK9E",
  authDomain: "make-my-print-c8173.firebaseapp.com",
  projectId: "make-my-print-c8173",
  storageBucket: "make-my-print-c8173.firebasestorage.app",
  messagingSenderId: "723423590761",
  appId: "1:723423590761:web:925b90a102c767d20a25f8"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
