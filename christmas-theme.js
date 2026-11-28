{
  const now = Date.now();
  const christmasStarts = Date.parse("2026-11-27T05:00:00Z");
  const christmasEnds = Date.parse("2027-01-07T05:00:00Z");

  if (now >= christmasStarts && now < christmasEnds) {
    document.documentElement.classList.add("christmas-season");
    const themeColor = document.querySelector('meta[name="theme-color"]');
    themeColor?.setAttribute("content", "#171b16");
    const favicon = document.querySelector('link[rel="icon"]');
    favicon?.setAttribute("href", "/sacred-christmas-icon.webp");
    favicon?.setAttribute("type", "image/webp");
  }
}
