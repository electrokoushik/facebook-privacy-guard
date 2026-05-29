// Facebook Privacy Guard - Background Script
browser.runtime.onInstalled.addListener(() => {
  // Initialize default settings with all blur levels
  browser.storage.local.set({
    blurProfile: true,
    blurUsername: true,
    blurImages: true,
    blurVideos: true,
    autoUnblurVideo: true,
    profileBlurLevel: 10,
    usernameBlurLevel: 8,
    imageBlurLevel: 12,
    videoBlurLevel: 10,
    transitionTime: 0.1
  });
});

// Optional: Add keyboard shortcut listener
browser.commands.onCommand.addListener((command) => {
  if (command === "toggle-all") {
    console.log("Toggle all blur settings");
  }
});