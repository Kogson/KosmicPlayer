// Hands what a YouTube tab reports to the player on this PC, and the player's answer back to the tab.
// Pages cannot do that themselves: the player only listens to extensions.
async function report({ title, position, state, picture }) {
  const reply = await fetch("http://127.0.0.1:27815/", {
    method: "POST",
    headers: { "X-Title": encodeURIComponent(title), "X-Position": String(position), "X-State": state },
    body: picture && await (await fetch(picture)).blob(),
    credentials: "omit",
    signal: AbortSignal.timeout(3000),
  });
  return { wanted: reply.ok, limit: Number(reply.headers.get("X-Limit")) };
}

chrome.runtime.onMessage.addListener((message, _sender, answer) => {
  report(message).then(answer, () => answer(null)); // null: the player is closed
  return true; // the answer comes later
});
