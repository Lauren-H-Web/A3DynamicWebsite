import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  onValue,
  push,
  ref,
  remove,
  set
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { auth, database } from "./firebase.js";

const form = document.querySelector("#spot-form");
const formMessage = document.querySelector("#form-message");
const dashboardStatus = document.querySelector("#dashboard-status");
const managedList = document.querySelector("#managed-list");
const countPill = document.querySelector("#spot-count");
const saveButton = document.querySelector("#save-spot");
const cancelButton = document.querySelector("#cancel-edit");
const spotsRef = ref(database, "spots");
let spots = [];
let currentUser = null;
let stopListening = null;

document.querySelector("#current-year").textContent = new Date().getFullYear();

function setFormMessage(message) {
  formMessage.textContent = message;
}

function resetForm() {
  form.reset();
  form.elements.id.value = "";
  document.querySelector("#form-kicker").textContent = "Add to the collection";
  document.querySelector("#form-title").textContent = "A new spot";
  saveButton.innerHTML = 'Save spot <span aria-hidden="true">→</span>';
  cancelButton.hidden = true;
  setFormMessage("");
}

function editSpot(spot) {
  form.elements.id.value = spot.id;
  form.elements.name.value = spot.name || "";
  form.elements.location.value = spot.location || "";
  form.elements.hoursOpen.value = spot.hoursOpen || "";
  form.elements.trailLength.value = spot.trailLength || "";
  form.elements.image.value = spot.image || "";
  form.elements.lat.value = spot.lat ?? "";
  form.elements.lng.value = spot.lng ?? "";
  document.querySelector("#form-kicker").textContent = "Update your collection";
  document.querySelector("#form-title").textContent = "Edit this spot";
  saveButton.innerHTML = 'Save changes <span aria-hidden="true">→</span>';
  cancelButton.hidden = false;
  setFormMessage("");
  form.elements.name.focus();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function createManagedSpot(spot) {
  const item = document.createElement("article");
  item.className = "managed-spot";

  const copy = document.createElement("div");
  copy.className = "managed-spot-copy";
  const title = document.createElement("h3");
  title.textContent = spot.name || "Untitled spot";
  const location = document.createElement("p");
  location.textContent = spot.location || "Location not provided";
  copy.append(title, location);

  const actions = document.createElement("div");
  actions.className = "managed-spot-actions";
  const editButton = document.createElement("button");
  editButton.className = "small-action";
  editButton.type = "button";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => editSpot(spot));
  const deleteButton = document.createElement("button");
  deleteButton.className = "small-action small-action-danger";
  deleteButton.type = "button";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", async () => {
    if (!window.confirm(`Delete "${spot.name || "this spot"}"? This cannot be undone.`)) return;
    deleteButton.disabled = true;
    try {
      await remove(ref(database, `spots/${spot.id}`));
      if (form.elements.id.value === spot.id) resetForm();
    } catch (error) {
      console.error("Could not delete spot:", error);
      dashboardStatus.textContent = "The spot could not be deleted. Check your connection and database permissions.";
      dashboardStatus.hidden = false;
      deleteButton.disabled = false;
    }
  });
  actions.append(editButton, deleteButton);
  item.append(copy, actions);
  return item;
}

function renderSpots() {
  spots.sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  countPill.textContent = `${spots.length} ${spots.length === 1 ? "spot" : "spots"}`;
  managedList.replaceChildren(...spots.map(createManagedSpot));
  dashboardStatus.textContent = spots.length === 0
    ? "Your collection is empty. Add your first spot using the form."
    : "";
  dashboardStatus.hidden = spots.length > 0;
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }
  currentUser = user;
  if (stopListening) return;
  stopListening = onValue(spotsRef, (snapshot) => {
    const records = snapshot.val() || {};
    spots = Object.entries(records).map(([id, spot]) => ({ id, ...spot }));
    renderSpots();
  }, (error) => {
    console.error("Could not load managed spots:", error);
    dashboardStatus.textContent = "We couldn't load your spots. Check your database rules and connection.";
    dashboardStatus.hidden = false;
  });
}, (error) => {
  console.error("Could not check the sign-in state:", error);
  dashboardStatus.textContent = "We couldn't verify your sign-in. Refresh the page to try again.";
  dashboardStatus.hidden = false;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!currentUser) return;
  setFormMessage("");
  saveButton.disabled = true;

  const latValue = form.elements.lat.value.trim();
  const lngValue = form.elements.lng.value.trim();
  if ((latValue && !lngValue) || (!latValue && lngValue)) {
    setFormMessage("Enter both latitude and longitude to add a map link.");
    saveButton.disabled = false;
    return;
  }

  const spot = {
    name: form.elements.name.value.trim(),
    location: form.elements.location.value.trim(),
    hoursOpen: form.elements.hoursOpen.value.trim(),
    trailLength: form.elements.trailLength.value.trim(),
    image: form.elements.image.value.trim(),
    lat: latValue ? Number(latValue) : null,
    lng: lngValue ? Number(lngValue) : null
  };
  const spotId = form.elements.id.value;

  try {
    if (spotId) {
      await set(ref(database, `spots/${spotId}`), spot);
    } else {
      const newSpotRef = push(spotsRef);
      await set(newSpotRef, spot);
    }
    resetForm();
  } catch (error) {
    console.error("Could not save spot:", error);
    setFormMessage("The spot could not be saved. Check your connection and database permissions.");
  } finally {
    saveButton.disabled = false;
  }
});

cancelButton.addEventListener("click", resetForm);

document.querySelector("#sign-out").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await signOut(auth);
    window.location.replace("login.html");
  } catch (error) {
    console.error("Could not sign out:", error);
    dashboardStatus.textContent = "Could not sign out. Please try again.";
    dashboardStatus.hidden = false;
    button.disabled = false;
  }
});
