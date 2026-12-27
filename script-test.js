// Runs the browser script with a pretend YouTube: node script-test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");

function page(stored = {}) {
  const levels = { hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
  let id = "song", now = 0, tick, click, answer = "", asked = 0;
  const video = { paused: false, isConnected: true, currentTime: 0, readyState: 4, videoWidth: 1920, videoHeight: 1080 };
  const show = height => Object.assign(video, { videoWidth: height * 16 / 9, videoHeight: height });
  video.closest = () => ({ wrappedJSObject: {
    getVideoData: () => ({ video_id: id }),
    getAvailableQualityLevels: () => Object.keys(levels),
    setPlaybackQualityRange: (low, high) => { assert.equal(low, high); asked++; show(levels[high]); },
  } });
  vm.runInNewContext(fs.readFileSync(`${__dirname}/kosmicplayer-video.user.js`, "utf8"), {
    document: { createElement: () => ({ getContext() {} }), querySelectorAll: () => [video], addEventListener: (_, call) => { click = call; } },
    navigator: { mediaSession: {} }, performance: { now: () => now }, HTMLMediaElement: { HAVE_FUTURE_DATA: 3 },
    setInterval: call => { tick = call; },
    GM_getValue: (key, usual) => stored[key] ?? usual,
    GM_setValue: (key, value) => { stored[key] = value; },
    GM_xmlhttpRequest: request => answer ? request.onload({ status: 404, responseHeaders: answer }) : request.onerror(),
  });
  return {
    stored, show, height: () => video.videoHeight, asked: () => asked,
    run(headers = "", times = 20) { answer = headers; for (; times; times--) { now += 500; video.currentTime += 0.5; tick(); } },
    next(height) { id += "!"; show(height); },
    pick(height) { click({ isTrusted: true, target: { closest: () => true } }); show(height); },
  };
}

const youtube = page();
youtube.run();
assert.equal(youtube.height(), 480, "480 without the player");
youtube.run("content-length: 0\r\nX-Limit: 1080\r\n");
assert.equal(youtube.height(), 1080, "goes up while the video plays");
assert.equal(youtube.stored.limit, 1080);
youtube.run("x-limit: 144\r\n");
assert.equal(youtube.height(), 144, "goes down");
youtube.run();
youtube.next(720);
youtube.run();
assert.equal(youtube.height(), 144, "stays for the next song when the player is closed");
youtube.pick(720);
youtube.run("x-limit: 144\r\n");
assert.equal(youtube.height(), 720, "a pick in YouTube's own menu stays");
youtube.run("x-limit: 360\r\n");
assert.equal(youtube.height(), 360, "until the setting changes");
const before = youtube.asked();
youtube.run("x-limit: 5\r\n");
youtube.run("no limit here\r\n");
assert.deepEqual([youtube.height(), youtube.stored.limit, youtube.asked()], [360, 360, before], "nonsense changes nothing");

const later = page({ limit: 240 });
later.run();
assert.equal(later.height(), 240, "remembered in a new tab");
console.log("ok");
