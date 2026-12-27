// Runs the extension with a pretend YouTube and a pretend player: node extension-test.js
const assert = require("assert"), fs = require("fs"), vm = require("vm");
const wait = () => new Promise(done => setImmediate(done));

function page(stored = {}) {
  const levels = { hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
  let id = "song", now = 0, tick, answer = null, asked = 0;
  const heard = {}, sent = [];
  const video = { paused: false, isConnected: true, currentTime: 0, readyState: 4, videoWidth: 1920, videoHeight: 1080 };
  const show = height => Object.assign(video, { videoWidth: height * 16 / 9, videoHeight: height });
  video.closest = () => ({
    getVideoData: () => ({ video_id: id }),
    getAvailableQualityLevels: () => Object.keys(levels),
    setPlaybackQualityRange: (low, high) => { assert.equal(low, high); asked++; show(levels[high]); },
  });
  video.dispatchEvent = event => heard[event.type]({ target: video, detail: event.detail });
  const shared = {
    document: {
      createElement: () => ({ getContext: () => ({ drawImage() {} }), toDataURL: () => "data:image/jpeg;base64,AAAA" }),
      querySelectorAll: () => [video],
      addEventListener: (type, call) => { heard[type] = call; },
    },
    performance: { now: () => now },
  };
  const run = (file, more) => vm.runInNewContext(fs.readFileSync(`${__dirname}/extension/${file}`, "utf8"), { ...shared, ...more });
  run("quality.js");
  run("video.js", {
    navigator: { mediaSession: { metadata: { title: "ä song" } } },
    HTMLMediaElement: { HAVE_CURRENT_DATA: 2, HAVE_FUTURE_DATA: 3 },
    CustomEvent: class { constructor(type, { detail }) { Object.assign(this, { type, detail }); } },
    setInterval: call => { tick = call; },
    chrome: {
      storage: { local: { get: async () => ({ ...stored }), set: async values => Object.assign(stored, values) } },
      runtime: { sendMessage: async message => {
        sent.push(message);
        return answer && { ...answer, wanted: answer.wanted > 0 && answer.wanted-- > 0 };
      } },
    },
  });
  return {
    stored, sent, video, height: () => video.videoHeight, asked: () => asked,
    async run(reply = null, times = 20) {
      answer = reply;
      for (await wait(); times; times--) { now += 500; video.currentTime += 0.5; tick(); await wait(); }
    },
    next(height) { id += "!"; show(height); },
    pick(height) { heard.click({ isTrusted: true, target: { closest: () => true } }); show(height); },
  };
}

(async () => {
  const youtube = page();
  await youtube.run();
  assert.deepEqual([youtube.height(), youtube.asked()], [1080, 0], "YouTube stays alone until there is a player");
  assert(youtube.sent.length === 20 && youtube.sent.every(message => !message.picture), "no pictures without the player");
  await youtube.run({ limit: 480 });
  assert.equal(youtube.height(), 480, "limited by the player");
  await youtube.run({ limit: 1080 });
  assert.equal(youtube.height(), 1080, "goes up while the video plays");
  assert.equal(youtube.stored.limit, 1080);
  await youtube.run({ limit: 144 });
  assert.equal(youtube.height(), 144, "goes down");
  await youtube.run();
  youtube.next(720);
  await youtube.run();
  assert.equal(youtube.height(), 144, "stays for the next song when the player is closed");
  youtube.pick(720);
  await youtube.run({ limit: 144 });
  assert.equal(youtube.height(), 720, "a pick in YouTube's own menu stays");
  await youtube.run({ limit: 360 });
  assert.equal(youtube.height(), 360, "until the setting changes");
  const before = youtube.asked();
  await youtube.run({ limit: 5 });
  await youtube.run({ limit: 0 });
  assert.deepEqual([youtube.height(), youtube.stored.limit, youtube.asked()], [360, 360, before], "nonsense changes nothing");

  youtube.sent.length = 0;
  await youtube.run({ limit: 360, wanted: 3 }, 1);
  assert.deepEqual(youtube.sent.map(message => !!message.picture), [false, true, true, true], "pictures as long as they are wanted");
  assert.equal(youtube.sent[1].title, "ä song");
  youtube.sent.length = 0;
  youtube.video.paused = true;
  await youtube.run({ limit: 360, wanted: 9 }, 1);
  assert.deepEqual(youtube.sent.map(message => [message.state, !!message.picture]), [["paused", false], ["paused", true]], "one still while paused");

  const later = page({ limit: 240 });
  await later.run();
  assert.equal(later.height(), 240, "remembered in a new tab");
  console.log("ok");
})();
