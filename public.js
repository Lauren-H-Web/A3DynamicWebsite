import { onValue, ref } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { database } from "./firebase.js";

const spotList = document.querySelector("#spots-list");
const statusMessage = document.querySelector("#spots-status");
const searchInput = document.querySelector("#spot-search");
let spots = [];

document.querySelector("#current-year").textContent = new Date().getFullYear();

function safeImageUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function createSpotCard(spot) {
  const article = document.createElement("article");
  article.className = "spot-card";

  const imageFrame = document.createElement("div");
  imageFrame.className = "spot-image-frame";
  if (spot.image) {
    const imageUrl = safeImageUrl(spot.image);
    if (imageUrl) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = `View of ${spot.name}`;
      image.loading = "lazy";
      image.addEventListener("error", () => {
        image.remove();
        imageFrame.classList.add("image-unavailable");
      }, { once: true });
      imageFrame.append(image);
    } else {
      imageFrame.classList.add("image-unavailable");
    }
  } else {
    imageFrame.classList.add("image-unavailable");
  }
  article.append(imageFrame);

  const body = document.createElement("div");
  body.className = "spot-card-body";
  const location = document.createElement("p");
  location.className = "spot-location";
  location.textContent = spot.location || "Location not provided";
  const name = document.createElement("h3");
  name.textContent = spot.name || "Untitled spot";
  body.append(location, name);

  const details = document.createElement("div");
  details.className = "spot-details";
  if (spot.hoursOpen) {
    const hours = document.createElement("p");
    hours.append(document.createTextNode(`Hours Open: ${spot.hoursOpen}`));
    details.append(hours);
  }
 if (spot.trailLength) {
    const trail = document.createElement("p");
    trail.append(document.createTextNode(`Trail Length: ${spot.trailLength}`));
    details.append(trail);
}
 if (spot.lngValue) {
    const lng = document.createElement("p");
    lng.append(document.createTextNode(`Longitude: ${spot.lngValue}`));
    details.append(lng);
}
  if (Number.isFinite(spot.lat) && Number.isFinite(spot.lng)) {
    const mapLink = document.createElement("a");
    mapLink.className = "map-link";
    mapLink.href = `https://www.google.com/maps?q=${spot.lat},${spot.lng}`;
    mapLink.target = "_blank";
    mapLink.rel = "noopener noreferrer";
    mapLink.textContent = "Open map";
    details.append(mapLink);
  }
  body.append(details);
  article.append(body);
  return article;
}

function renderSpots() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const visibleSpots = spots.filter((spot) =>
    [spot.name, spot.location].some((value) =>
      String(value || "").toLocaleLowerCase().includes(query)
    )
  );
  spotList.replaceChildren(...visibleSpots.map(createSpotCard));

  if (spots.length === 0) {
    statusMessage.textContent = "No spots have been added yet. Check back soon.";
    statusMessage.hidden = false;
  } else if (visibleSpots.length === 0) {
    statusMessage.textContent = "No spots match that search. Try another name or location.";
    statusMessage.hidden = false;
  } else {
    statusMessage.hidden = true;
  }
}

searchInput.addEventListener("input", renderSpots);

onValue(ref(database, "spots"), (snapshot) => {
  const records = snapshot.val() || {};
  spots = Object.entries(records)
    .map(([id, spot]) => ({
      id,
      ...spot,
      lat: spot.lat === "" || spot.lat == null ? NaN : Number(spot.lat),
      lng: spot.lng === "" || spot.lng == null ? NaN : Number(spot.lng)
    }))
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || "")));
  renderSpots();
}, (error) => {
  console.error("Could not load spots:", error);
  statusMessage.textContent = "We couldn't load the spots right now. Please try again later.";
  statusMessage.hidden = false;
  spotList.replaceChildren();
});
