import {
  onAuthStateChanged,
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "./firebase.js";

const form = document.querySelector("#login-form");
const message = document.querySelector("#login-message");
const submitButton = form.querySelector('button[type="submit"]');

document.querySelector("#current-year").textContent = new Date().getFullYear();

onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace("dashboard.html");
  }
}, (error) => {
  console.error("Could not check the sign-in state:", error);
  message.textContent = "We couldn't verify your sign-in. Please refresh and try again.";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message.textContent = "";
  submitButton.disabled = true;

  const email = form.elements.email.value.trim();
  const password = form.elements.password.value;

  try {
    await signInWithEmailAndPassword(auth, email, password);
    window.location.replace("dashboard.html");
  } catch (error) {
    console.error("Sign-in failed:", error);
    message.textContent = error.code === "auth/invalid-credential" ||
      error.code === "auth/wrong-password" ||
      error.code === "auth/user-not-found"
      ? "That email and password combination wasn't recognized."
      : error.code === "auth/too-many-requests"
        ? "Too many attempts. Please wait a moment before trying again."
        : "Sign-in failed. Check your connection and try again.";
  } finally {
    submitButton.disabled = false;
  }
});
