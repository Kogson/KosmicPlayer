// Shows the video of this tab in KosmicPlayer while its popup is open.
const WIDTH = 408, HEIGHT = 230; // the same as in the popup
const LIMITS = [144, 240, 360, 480, 720, 1080];
const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
let busy = false, latest, clock = -1, movedAt = 0;
// The most that YouTube may load, from KosmicPlayer's settings. Nothing is limited before the player was open once.
let limit;
chrome.storage.local.get("limit").then(saved => { limit ??= saved.limit; });

// The video you hear, or the one that played last, so the tab keeps reporting while the next song still loads.
function findVideo() {
  const playing = [...document.querySelectorAll("video")].filter(v => !v.paused);
  latest = playing.find(v => !v.muted) ?? playing[0] ?? latest;
  return latest?.isConnected ? latest : undefined;
}

function state(video) {
  if (video.paused) return "paused";
  const now = performance.now();
  if (video.currentTime !== clock) [clock, movedAt] = [video.currentTime, now];
  // Firefox can take seconds to notice that a video ran dry, so a clock that stands still counts too.
  const stuck = video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA || now - movedAt > 400;
  return stuck ? "loading" : "playing";
}

// Sharpens with the help of a blur: whatever stands out from the blurred picture stands out twice as much.
function sharpener() {
  const id = "kosmicplayer-sharpener";
  if (!document.getElementById(id)) {
    const add = (parent, name, settings) => {
      const element = document.createElementNS("http://www.w3.org/2000/svg", name);
      for (const key in settings) element.setAttribute(key, settings[key]);
      return parent.appendChild(element);
    };
    const filter = add(add(document.documentElement, "svg", { width: 0, height: 0, style: "position: absolute" }),
      "filter", { id, "color-interpolation-filters": "sRGB" });
    add(filter, "feGaussianBlur", { in: "SourceGraphic", stdDeviation: 0.8, result: "blurred" });
    add(filter, "feComposite", { in: "SourceGraphic", in2: "blurred", operator: "arithmetic", k2: 2.1, k3: -1.1 });
  }
  return `url(#${id})`;
}

function draw(video) {
  const fit = Math.min(WIDTH / video.videoWidth, HEIGHT / video.videoHeight);
  const scale = Math.min(1, fit); // the popup enlarges small videos: less work than sending them large
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const over = fit > 1 ? 3 : 0; // the blur has nothing to go by at the very edge, so that part is left out
  if (over) pen.filter = sharpener();
  pen.drawImage(video, -over, -over, canvas.width + 2 * over, canvas.height + 2 * over);
  return canvas.toDataURL("image/jpeg", 0.9); // a text, because Chrome's messages cannot carry anything else
}

// The first report has no picture and asks whether the popup is open and wants this tab. Drawing the video before
// that would keep Firefox from resting it in background tabs. The popup's answers set the pace.
async function show(video) {
  let picture;
  while (video) {
    const reply = await chrome.runtime.sendMessage({
      title: navigator.mediaSession.metadata?.title ?? "",
      position: video.currentTime, // Firefox itself loses track when a video repeats
      state: state(video),
      picture,
    });
    if (LIMITS.includes(reply?.limit) && reply.limit !== limit) {
      limit = reply.limit;
      chrome.storage.local.set({ limit });
    }
    video = findVideo();
    if (!reply?.wanted || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    if (picture && state(video) !== "playing") return;
    picture = draw(video);
  }
}

setInterval(() => {
  const video = findVideo();
  if (!video) return;
  // quality.js hears this. It is a script of its own because only that way it can use YouTube's functions.
  if (limit) video.dispatchEvent(new CustomEvent("kosmicplayer-limit", { bubbles: true, detail: limit }));
  if (busy) return;
  busy = true;
  show(video).catch(() => {}).finally(() => { busy = false; }); // fails after the extension was updated or removed
}, 500);
