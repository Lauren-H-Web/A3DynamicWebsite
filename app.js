import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getDatabase,
  onValue,
  push,
  ref,
  remove,
  set,
  update
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const configIsReady = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.length > 0 && !value.startsWith("YOUR_")
);
const loginScreen = document.querySelector("#login-screen");
const cmsScreen = document.querySelector("#cms-screen");
const loginForm = document.querySelector("#login-form");
const loginMessage = document.querySelector("#login-message");
const globalMessage = document.querySelector("#global-message");
const spotForm = document.querySelector("#spot-form");
const detailsForm = document.querySelector("#details-form");
const spotsList = document.querySelector("#spots-list");
const detailsList = document.querySelector("#details-list");
const detailsSpotSelect = document.querySelector("#details-spot");
const detailsFields = document.querySelector("#details-fields");
const spotSearch = document.querySelector("#spot-search");
const detailsSearch = document.querySelector("#details-search");
const spotRecords = new Map();
let activeDetailsId = "";

let auth;
let database;
let stopSpotsListener;
let messageTimer;

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
  element.classList.add("is-visible");
  if (element === globalMessage) {
    window.clearTimeout(messageTimer);
    messageTimer = window.setTimeout(() => element.classList.remove("is-visible"), 5000);
  }
}

function firebaseErrorMessage(error) {
  const messages = {
    "auth/invalid-credential": "The email or password is incorrect.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/operation-not-allowed": "Email/Password sign-in is not enabled. Enable it in Firebase Authentication settings.",
    "auth/unauthorized-domain": "This site domain is not authorized. Add it under Firebase Authentication settings.",
    "auth/invalid-api-key": "The Firebase API key is invalid. Copy the web app configuration from the Firebase console.",
    "auth/too-many-requests": "Too many attempts. Please wait and try again.",
    "auth/network-request-failed": "Network error. Check your connection and try again.",
    "PERMISSION_DENIED": "Firebase denied this request. Check your Realtime Database rules."
  };
  return messages[error.code] || error.message || "Something went wrong. Please try again.";
}

function recordEntries(snapshot) {
  const value = snapshot.val() || {};
  return Object.entries(value).map(([id, record]) => ({ id, ...record }));
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function makeActionButton(action, id, label, title) {
  const button = makeElement("button", "text-button", label);
  button.type = "button";
  button.dataset.action = action;
  button.dataset.id = id;
  button.title = title;
  return button;
}

function safeImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function renderSpots() {
  const query = spotSearch.value.trim().toLocaleLowerCase();
  const spots = [...spotRecords.values()].filter((spot) =>
    [spot.name, spot.location].some((value) => String(value || "").toLocaleLowerCase().includes(query))
  );
  spotsList.replaceChildren();
  document.querySelector("#spot-count").textContent =
    `${spotRecords.size} ${spotRecords.size === 1 ? "SPOT" : "SPOTS"}`;
  const spotsEmpty = document.querySelector("#spots-empty");
  spotsEmpty.hidden = spots.length > 0;
  spotsEmpty.textContent = spotRecords.size
    ? "No spots match your search."
    : "No spots yet. Add your first Canadian nature spot using the form.";

  for (const spot of spots) {
    const item = makeElement("article", "record-card");
    const imageUrl = safeImageUrl(spot.image);
    if (imageUrl) {
      const image = makeElement("img", "record-image");
      image.src = imageUrl;
      image.alt = "";
      image.loading = "lazy";
      image.onerror = () => image.remove();
      item.append(image);
    } else {
      item.append(makeElement("div", "record-image image-placeholder", "✳"));
    }

    const details = makeElement("div", "record-details");
    details.append(makeElement("h3", "", spot.name || "Unnamed spot"));
    details.append(makeElement("p", "record-subtitle record-location", spot.location || "Location not set"));
    item.append(details);

    const actions = makeElement("div", "record-actions");
    actions.append(makeActionButton("view-details", spot.id, "Details", "View details for this spot"));
    actions.append(makeActionButton("edit-spot", spot.id, "Edit", "Edit this spot"));
    actions.append(makeActionButton("delete-spot", spot.id, "Delete", "Delete this spot"));
    item.append(actions);
    spotsList.append(item);
  }

  const currentId = detailsSpotSelect.value;
  detailsSpotSelect.replaceChildren(new Option("Select a spot", ""));
  [...spotRecords.values()]
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")))
    .forEach((spot) => detailsSpotSelect.add(new Option(spot.name || "Unnamed spot", spot.id)));
  if (spotRecords.has(currentId)) {
    detailsSpotSelect.value = currentId;
    if (activeDetailsId === currentId) {
      const activeSpot = spotRecords.get(currentId);
      detailsLocation.textContent = activeSpot.location || "Location not set";
    }
  } else if (activeDetailsId) {
    activeDetailsId = "";
    detailsForm.reset();
    detailsLocation.textContent = "Choose a spot to see its location.";
    detailsFields.disabled = true;
  }
  renderDetails();
}

const detailsLocation = document.querySelector("#details-location");

function renderDetails() {
  const query = detailsSearch.value.trim().toLocaleLowerCase();
  const spots = [...spotRecords.values()].filter((spot) =>
    [spot.name, spot.location, spot.hoursOpen, spot.trailLength, spot.keyPoints]
      .some((value) => String(value || "").toLocaleLowerCase().includes(query))
  );
  detailsList.replaceChildren();
  document.querySelector("#details-count").textContent =
    `${spotRecords.size} ${spotRecords.size === 1 ? "SPOT" : "SPOTS"}`;
  const detailsEmpty = document.querySelector("#details-empty");
  detailsEmpty.hidden = spots.length > 0;
  detailsEmpty.textContent = spotRecords.size
    ? "No spot details match your search."
    : "Add a spot on the List of Spots page to start adding visitor details.";

  for (const spot of spots) {
    const item = makeElement("article", "record-card detail-record");
    const details = makeElement("div", "record-details");
    details.append(makeElement("h3", "", spot.name || "Unnamed spot"));
    details.append(makeElement("p", "record-subtitle record-location", spot.location || "Location not set"));

    const visitorInfo = [
      spot.hoursOpen && `Hours open: ${spot.hoursOpen}`,
      spot.trailLength && `Trail length: ${spot.trailLength}`
    ].filter(Boolean);
    if (visitorInfo.length) {
      details.append(makeElement("p", "detail-metadata", visitorInfo.join(" · ")));
    }

    const keyPoints = String(spot.keyPoints || "").split("\n").map((point) => point.trim()).filter(Boolean);
    if (keyPoints.length) {
      const list = makeElement("ul", "detail-key-points");
      keyPoints.forEach((point) => list.append(makeElement("li", "", point)));
      details.append(list);
    } else {
      details.append(makeElement("p", "detail-metadata", "No key points added yet."));
    }
    item.append(details);

    const actions = makeElement("div", "record-actions");
    actions.append(makeActionButton("edit-details", spot.id, "Edit details", "Edit visitor details for this spot"));
    item.append(actions);
    detailsList.append(item);
  }
}

function startDatabaseListeners() {
  stopSpotsListener?.();
  stopSpotsListener = onValue(ref(database, "spots"), (snapshot) => {
    spotRecords.clear();
    recordEntries(snapshot).forEach((spot) => spotRecords.set(spot.id, spot));
    renderSpots();
  }, (error) => showMessage(globalMessage, firebaseErrorMessage(error), true));
}

function resetSpotForm() {
  spotForm.reset();
  document.querySelector("#spot-id").value = "";
  document.querySelector("#spot-form-title").textContent = "Add a spot";
  document.querySelector("#spot-submit").textContent = "Add spot";
  document.querySelector("#spot-cancel").hidden = true;
}

function beginSpotEdit(id) {
  const spot = spotRecords.get(id);
  if (!spot) return;
  document.querySelector("#spot-id").value = spot.id;
  document.querySelector("#spot-name").value = spot.name || "";
  document.querySelector("#spot-location").value = spot.location || "";
  document.querySelector("#spot-image").value = spot.image || "";
  document.querySelector("#spot-form-title").textContent = "Edit a spot";
  document.querySelector("#spot-submit").textContent = "Save changes";
  document.querySelector("#spot-cancel").hidden = false;
  document.querySelector("#spot-form-title").scrollIntoView({ behavior: "smooth", block: "center" });
}

function loadSpotDetails(id) {
  const spot = spotRecords.get(id);
  activeDetailsId = spot?.id || "";
  detailsSpotSelect.value = activeDetailsId;
  detailsFields.disabled = !spot;
  detailsLocation.textContent = spot
    ? spot.location || "Location not set"
    : "Choose a spot to see its location.";
  document.querySelector("#spot-hours").value = spot?.hoursOpen || "";
  document.querySelector("#spot-trail-length").value = spot?.trailLength || "";
  document.querySelector("#spot-key-points").value = spot?.keyPoints || "";
}

function setActiveView(viewName) {
  document.querySelectorAll(".content-view").forEach((view) => {
    view.hidden = view.id !== `${viewName}-view`;
  });
  document.querySelectorAll(".nav-button").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === viewName);
  });
  document.querySelector("#breadcrumb-current").textContent =
    viewName === "spots" ? "LIST OF SPOTS" : "MORE DETAILS";
}

if (!configIsReady) {
  showMessage(loginMessage, "Add your Firebase web app settings, including the exact Realtime Database URL, to firebase-config.js to connect this CMS.", true);
  loginForm.querySelector("button[type='submit']").disabled = true;
} else {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  database = getDatabase(app);

  onAuthStateChanged(auth, (user) => {
    loginScreen.hidden = Boolean(user);
    cmsScreen.hidden = !user;
    if (user) {
      document.querySelector("#account-email").textContent = user.email || "Administrator";
      startDatabaseListeners();
    } else {
      stopSpotsListener?.();
      spotRecords.clear();
      spotsList.replaceChildren();
      detailsList.replaceChildren();
      activeDetailsId = "";
      detailsForm.reset();
      detailsFields.disabled = true;
    }
  }, (error) => showMessage(loginMessage, firebaseErrorMessage(error), true));

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(loginForm);
    const button = loginForm.querySelector("button[type='submit']");
    button.disabled = true;
    loginMessage.classList.remove("is-visible");
    try {
      await signInWithEmailAndPassword(auth, data.get("email"), data.get("password"));
      loginForm.reset();
    } catch (error) {
      showMessage(loginMessage, firebaseErrorMessage(error), true);
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector("#sign-out").addEventListener("click", async () => {
    try {
      await signOut(auth);
    } catch (error) {
      showMessage(globalMessage, firebaseErrorMessage(error), true);
    }
  });

  spotForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(spotForm);
    const id = data.get("id");
    const spot = {
      name: data.get("name").trim(),
      location: data.get("location").trim(),
      image: data.get("image").trim()
    };
    try {
      const recordRef = id ? ref(database, `spots/${id}`) : push(ref(database, "spots"));
      if (id) await update(recordRef, spot);
      else await set(recordRef, spot);
      resetSpotForm();
      showMessage(globalMessage, id ? "Spot updated." : "Spot added.");
    } catch (error) {
      showMessage(globalMessage, firebaseErrorMessage(error), true);
    }
  });

  detailsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const spot = spotRecords.get(activeDetailsId);
    if (!spot) {
      showMessage(globalMessage, "Select a spot before saving its details.", true);
      return;
    }
    const data = new FormData(detailsForm);
    const details = {
      hoursOpen: data.get("hoursOpen").trim(),
      trailLength: data.get("trailLength").trim(),
      keyPoints: data.get("keyPoints").trim()
    };
    try {
      await update(ref(database, `spots/${spot.id}`), details);
      showMessage(globalMessage, "Spot details saved.");
    } catch (error) {
      showMessage(globalMessage, firebaseErrorMessage(error), true);
    }
  });

  spotsList.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const spot = spotRecords.get(button.dataset.id);
    if (!spot) return;
    if (button.dataset.action === "edit-spot") {
      beginSpotEdit(spot.id);
      return;
    }
    if (button.dataset.action === "view-details") {
      loadSpotDetails(spot.id);
      setActiveView("details");
      document.querySelector("#details-form-title").scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!window.confirm(`Delete ${spot.name || "this spot"} and all its details? This cannot be undone.`)) return;
    try {
      await remove(ref(database, `spots/${spot.id}`));
      if (activeDetailsId === spot.id) loadSpotDetails("");
      showMessage(globalMessage, "Spot deleted.");
    } catch (error) {
      showMessage(globalMessage, firebaseErrorMessage(error), true);
    }
  });

  detailsList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action='edit-details']");
    if (!button) return;
    loadSpotDetails(button.dataset.id);
    document.querySelector("#details-form-title").scrollIntoView({ behavior: "smooth", block: "center" });
  });

  document.querySelectorAll(".nav-button").forEach((button) => {
    button.addEventListener("click", () => setActiveView(button.dataset.view));
  });
  detailsSpotSelect.addEventListener("change", () => loadSpotDetails(detailsSpotSelect.value));
}

spotSearch.addEventListener("input", renderSpots);
detailsSearch.addEventListener("input", renderDetails);
document.querySelector("#spot-cancel").addEventListener("click", resetSpotForm);
