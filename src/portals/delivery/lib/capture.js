// Proof-of-delivery helpers: shrink a photo before upload, and read the phone's location.

const MAX_SIDE = 1600; // px, longest side
const MAX_BYTES = 2.5 * 1024 * 1024; // the API accepts up to 3 MB; stay under it

/** A camera photo (File) as a JPEG data URL, at most MAX_SIDE px and under MAX_BYTES. */
export async function compressPhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error("Choose a photo.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("That photo couldn't be read. Take it again."));
      i.src = url;
    });
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.75, 0.6, 0.45, 0.3]) {
      const data = canvas.toDataURL("image/jpeg", quality);
      if (dataUrlBytes(data) <= MAX_BYTES) return data;
    }
    throw new Error("The photo is too large. Take it again, a little further away.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const dataUrlBytes = (dataUrl) => Math.floor(((dataUrl.split(",")[1] || "").length * 3) / 4);

/** { lat, lng, accuracy } from the browser, or throws a message the agent can act on. */
export function currentLocation({ timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("This browser can't share your location."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? "Location is blocked. Allow location for this site in your browser settings, then try again."
              : "Couldn't get your location. Move to an open spot and try again.",
          ),
        ),
      { enableHighAccuracy: true, timeout, maximumAge: 30000 },
    );
  });
}

export function mapsLink({ address, location }) {
  if (location?.lat != null && location?.lng != null) return `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`;
  if (address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return null;
}
