// Facebook Privacy Guard - Popup Script (Complete)
const toggles = {
  profile: document.getElementById('profileToggle'),
  username: document.getElementById('usernameToggle'),
  images: document.getElementById('imagesToggle'),
  videos: document.getElementById('videosToggle')
};

const sliders = {
  profileBlur: document.getElementById('profileBlurSlider'),
  usernameBlur: document.getElementById('usernameBlurSlider'),
  imageBlur: document.getElementById('imageBlurSlider'),
  videoBlur: document.getElementById('videoBlurSlider'),
  transition: document.getElementById('transitionSlider')
};

const valueDisplays = {
  profileBlur: document.getElementById('profileBlurValue'),
  usernameBlur: document.getElementById('usernameBlurValue'),
  imageBlur: document.getElementById('imageBlurValue'),
  videoBlur: document.getElementById('videoBlurValue'),
  transition: document.getElementById('transitionValue')
};

const statusDiv = document.getElementById('status');
let saveTimeout;

// Show status message
function showStatus(message, isError = false) {
  statusDiv.textContent = message;
  statusDiv.style.color = isError ? '#f44336' : '#4caf50';
  
  setTimeout(() => {
    if (statusDiv.textContent === message) {
      statusDiv.textContent = '✓ Settings saved automatically';
      statusDiv.style.color = '#667eea';
    }
  }, 2000);
}

// Update value displays
function updateValueDisplays() {
  valueDisplays.profileBlur.textContent = `${sliders.profileBlur.value}px`;
  valueDisplays.usernameBlur.textContent = `${sliders.usernameBlur.value}px`;
  valueDisplays.imageBlur.textContent = `${sliders.imageBlur.value}px`;
  valueDisplays.videoBlur.textContent = `${sliders.videoBlur.value}px`;
  valueDisplays.transition.textContent = `${parseFloat(sliders.transition.value).toFixed(2)}s`;
}

// Save settings and update active tab
async function saveSettings() {
  const settings = {
    blurProfile: toggles.profile.checked,
    blurUsername: toggles.username.checked,
    blurImages: toggles.images.checked,
    blurVideos: toggles.videos.checked,
    autoUnblurVideo: true,
    profileBlurLevel: parseInt(sliders.profileBlur.value),
    usernameBlurLevel: parseInt(sliders.usernameBlur.value),
    imageBlurLevel: parseInt(sliders.imageBlur.value),
    videoBlurLevel: parseInt(sliders.videoBlur.value),
    transitionTime: parseFloat(sliders.transition.value)
  };
  
  // Save to storage
  await browser.storage.local.set(settings);
  
  // Send to content script of current tab
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  if (tabs[0] && tabs[0].url && tabs[0].url.includes('facebook.com')) {
    browser.tabs.sendMessage(tabs[0].id, {
      action: 'updateSettings',
      settings: settings
    }).catch(() => {
      console.log('Content script not ready');
    });
  }
  
  showStatus('✓ Settings saved!');
}

// Debounced save for sliders (saves after user stops sliding)
function debouncedSave() {
  clearTimeout(saveTimeout);
  updateValueDisplays();
  saveTimeout = setTimeout(() => {
    saveSettings();
  }, 300);
}

// Load current settings
async function loadSettings() {
  const result = await browser.storage.local.get([
    'blurProfile', 
    'blurUsername', 
    'blurImages', 
    'blurVideos',
    'profileBlurLevel',
    'usernameBlurLevel',
    'imageBlurLevel',
    'videoBlurLevel',
    'transitionTime'
  ]);
  
  // Load toggles
  toggles.profile.checked = result.blurProfile !== false;
  toggles.username.checked = result.blurUsername !== false;
  toggles.images.checked = result.blurImages !== false;
  toggles.videos.checked = result.blurVideos !== false;
  
  // Load sliders with defaults
  sliders.profileBlur.value = result.profileBlurLevel || 10;
  sliders.usernameBlur.value = result.usernameBlurLevel || 8;
  sliders.imageBlur.value = result.imageBlurLevel || 12;
  sliders.videoBlur.value = result.videoBlurLevel || 10;
  sliders.transition.value = result.transitionTime || 0.1;
  
  // Update value displays
  updateValueDisplays();
}

// Add event listeners for toggles
toggles.profile.addEventListener('change', saveSettings);
toggles.username.addEventListener('change', saveSettings);
toggles.images.addEventListener('change', saveSettings);
toggles.videos.addEventListener('change', saveSettings);

// Add event listeners for sliders
sliders.profileBlur.addEventListener('input', debouncedSave);
sliders.usernameBlur.addEventListener('input', debouncedSave);
sliders.imageBlur.addEventListener('input', debouncedSave);
sliders.videoBlur.addEventListener('input', debouncedSave);
sliders.transition.addEventListener('input', debouncedSave);

// Initialize
loadSettings();