const prompt = document.querySelector("#support-prompt");
const now = Date.now();
const thanksgivingIsActive = now < Date.parse(prompt.dataset.thanksgivingUntil);

for (const item of document.querySelectorAll("[data-thanksgiving-support]")) {
  item.hidden = !thanksgivingIsActive;
}

prompt.addEventListener("click", (event) => {
  if (event.target === prompt || event.target.closest("a[data-support-payment]")) {
    prompt.close();
  }
});

const seenKey = "sacredcanvas-support-november-2026";
let seen = false;
try {
  seen = sessionStorage.getItem(seenKey) === "1";
} catch {
  // The support links still work if the browser blocks session storage.
}

if (!seen && !location.hash && now < Date.parse(prompt.dataset.promptUntil) &&
    typeof prompt.showModal === "function") {
  prompt.showModal();
  try {
    sessionStorage.setItem(seenKey, "1");
  } catch {
    // The prompt remains dismissible without session storage.
  }
}
