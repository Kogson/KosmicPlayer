// ==UserScript==
// @name        Now Playing video
// @description Shows the YouTube video that is playing in KosmicPlayer on this PC, and limits its quality
// @version     7
// @match       https://www.youtube.com/*
// @match       https://music.youtube.com/*
// @noframes
// @run-at      document-start
// @inject-into content
// @grant       GM_xmlhttpRequest
// @grant       GM_getValue
// @grant       GM_setValue
// @connect     127.0.0.1
// ==/UserScript==
// The name is KosmicPlayer's old one: with another name, Firefox would run this script and the old one side by side.

const LEVELS = [[1080, "hd1080"], [720, "hd720"], [480, "large"], [360, "medium"], [240, "small"], [144, "tiny"]];

// The popup reads its address from this line. The last part is a secret, so other websites cannot send it pictures.
const POPUP = "http://127.0.0.1:27815/SECRET";
const WIDTH = 408, HEIGHT = 230; // the same as in the popup
const canvas = document.createElement("canvas"), pen = canvas.getContext("2d");
let busy = false, latest, clock = -1, movedAt = 0;
// The most that YouTube may load, from KosmicPlayer's settings. A quality picked in YouTube's own menu stays for that video.
let limit = GM_getValue("limit", 480), fresh = false;
let song = "", picked = false, tries = 0, triedAt = -Infinity;

// YouTube starts the next song with its own idea of quality, so this looks again and again.
function limitQuality(video) {
  // The player around this very video: YouTube can keep an older, hidden one on the page with the same id.
  const player = video.closest(".html5-video-player")?.wrappedJSObject; // with YouTube's own functions
  const id = player?.getVideoData?.()?.video_id;
  if (!id) return;
  if (id !== song) [song, picked, tries, triedAt] = [id, false, 0, -Infinity];
  const now = performance.now();
  const size = Math.min(video.videoWidth, video.videoHeight); // upright videos are named after their width
  if (size && size <= limit) tries = 0; // it worked, and a repeated song may need it again
  if (!fresh && (picked || size <= limit || tries >= 5 || now - triedAt < 3000)) return;
  const offered = player.getAvailableQualityLevels();
  const level = LEVELS.find(([height, name]) => height <= limit && offered.includes(name))?.[1];
  if (!level) return;
  player.setPlaybackQualityRange(level, level); // YouTube ignored a range from "tiny" up to this level
  [fresh, tries, triedAt] = [false, tries + 1, now];
}

// The player tells its setting in every answer. A new one also counts for the video that is playing, up or down.
function setLimit(headers) {
  const next = Number(/^x-limit: *(\d+)/im.exec(headers)?.[1]);
  if (next === limit || !LEVELS.some(([height]) => height === next)) return;
  [limit, fresh, picked, tries, triedAt] = [next, true, false, 0, -Infinity];
  GM_setValue("limit", next);
}

document.addEventListener("click", event => {
  if (event.isTrusted && event.target.closest?.(".ytp-settings-menu")) picked = true;
}, true);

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

// Without a picture this only reports and asks whether the popup is open and wants this tab. Drawing the video
// before that would keep Firefox from resting it in background tabs.
function send(video, picture) {
  const stop = () => { busy = false; };
  GM_xmlhttpRequest({
    method: "POST",
    url: POPUP,
    data: picture,
    headers: {
      "X-Title": encodeURIComponent(navigator.mediaSession.metadata?.title ?? ""),
      "X-Position": String(video.currentTime), // Firefox itself loses track when a video repeats
      "X-State": state(video),
      "X-Quality": `${video.videoWidth}x${video.videoHeight}, try ${tries}, ${document.querySelectorAll(".html5-video-player").length} players`, // only to check the limit
    },
    anonymous: true,
    timeout: 3000,
    onload: reply => {
      setLimit(reply.responseHeaders);
      const next = findVideo();
      if (reply.status !== 200 || !next || next.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return stop();
      if (picture && state(next) !== "playing") return stop();
      const fit = Math.min(WIDTH / next.videoWidth, HEIGHT / next.videoHeight);
      const scale = Math.min(1, fit); // the popup enlarges small videos: less work than sending them large
      canvas.width = Math.round(next.videoWidth * scale);
      canvas.height = Math.round(next.videoHeight * scale);
      const over = fit > 1 ? 3 : 0; // the blur has nothing to go by at the very edge, so that part is left out
      if (over) pen.filter = sharpener();
      pen.drawImage(next, -over, -over, canvas.width + 2 * over, canvas.height + 2 * over);
      canvas.toBlob(blob => blob ? send(next, blob) : stop(), "image/jpeg", 0.9);
    },
    onerror: stop,
    ontimeout: stop,
  });
}

setInterval(() => {
  const video = findVideo();
  if (video) limitQuality(video);
  if (busy || !video) return;
  busy = true;
  send(video);
}, 500);
