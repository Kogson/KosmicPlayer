// Keeps YouTube at the quality from KosmicPlayer's settings. A quality picked in YouTube's own menu stays for that video.
(() => {
  const LEVELS = [[1080, "hd1080"], [720, "hd720"], [480, "large"], [360, "medium"], [240, "small"], [144, "tiny"]];
  let limit, fresh = false, song = "", picked = false, tries = 0, triedAt = -Infinity;

  // Comes twice a second from video.js, because YouTube starts the next song with its own idea of quality.
  document.addEventListener("kosmicplayer-limit", ({ target: video, detail }) => {
    if (detail !== limit) { // a new setting also counts for the video that is playing, up or down
      [fresh, picked, tries, triedAt] = [limit !== undefined, false, 0, -Infinity];
      limit = detail;
    }
    // The player around this very video: YouTube can keep an older, hidden one on the page with the same id.
    const player = video.closest(".html5-video-player");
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
  });

  document.addEventListener("click", event => {
    if (event.isTrusted && event.target.closest?.(".ytp-settings-menu")) picked = true;
  }, true);
})();
