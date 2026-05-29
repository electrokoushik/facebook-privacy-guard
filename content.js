// Facebook Privacy Guard - Complete (Fixed Image Blur)
let settings = {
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
};

let isUpdating = false;
let debounceTimer = null;

// Track playing videos
let playingVideos = new Set();

// ========== PROFILE PICTURE DETECTION ==========
function isStoryProfilePicture(element) {
  if (element.tagName !== 'IMG') return false;
  
  const src = element.src || '';
  const alt = element.alt || '';
  const width = element.width || element.getAttribute('width');
  const height = element.height || element.getAttribute('height');
  
  const isInStory = element.closest('.x1o0tod.x10l6tqk.x13vifvy, .x1vqgdyp.xl56j7k');
  if (!isInStory) return false;
  
  if (src && src.includes('s40x40')) return true;
  if (alt && alt.length > 0 && alt.length < 50) return true;
  if (width === 40 || height === 40) return true;
  
  return false;
}

function isReelOrContentImage(element) {
  if (element.tagName !== 'IMG') return false;
  
  const src = element.src || '';
  
  // Exclude reels
  if (element.closest('[aria-label="Video player"]')) return true;
  if (src.includes('/v/t15.5256-10/') || src.includes('_s960x960_')) return true;
  
  return false;
}

function findProfilePictures() {
  const profilePics = new Set();
  
  // SVG profile pictures
  const svgElements = document.querySelectorAll('svg');
  svgElements.forEach(svg => {
    const imageTag = svg.querySelector('image');
    if (imageTag) {
      const href = imageTag.getAttribute('xlink:href') || '';
      if (href && href.includes('s40x40')) {
        profilePics.add(svg);
      }
    }
  });
  
  // Story profile pictures
  const allImages = document.querySelectorAll('img');
  allImages.forEach(img => {
    if (isStoryProfilePicture(img)) {
      profilePics.add(img);
      return;
    }
    
    if (isReelOrContentImage(img)) return;
    
    const src = img.src || '';
    const alt = img.alt || '';
    const width = img.width || img.getAttribute('width');
    const height = img.height || img.getAttribute('height');
    
    // Profile picture indicators
    if (src && src.includes('s40x40')) {
      profilePics.add(img);
      return;
    }
    
    if (alt && alt.length > 0 && alt.length < 50 && 
        !alt.includes('image') && !alt.includes('photo')) {
      const isInPost = img.closest('[role="article"], .x1n2onr6');
      if (!isInPost) {
        profilePics.add(img);
        return;
      }
    }
    
    if ((width === 40 || height === 40)) {
      const isInPost = img.closest('[role="article"], .x1n2onr6');
      if (!isInPost) {
        profilePics.add(img);
        return;
      }
    }
  });
  
  return profilePics;
}

// ========== CONTENT IMAGE DETECTION (FIXED) ==========
function findContentImages() {
  const contentImages = new Set();
  
  const allImages = document.querySelectorAll('img');
  allImages.forEach(img => {
    // Skip if it's a profile picture
    if (isStoryProfilePicture(img)) return;
    
    const src = img.src || '';
    const width = img.width || img.getAttribute('width');
    const height = img.height || img.getAttribute('height');
    
    // Check if it's a content image (post image)
    // Content images have these characteristics:
    
    // 1. Has content image classes from your HTML
    if (img.classList.contains('x1ey2m1c') && img.classList.contains('x5yr21d')) {
      contentImages.add(img);
      return;
    }
    
    // 2. Has s960x960 or s590x590 in URL (content image sizes)
    if (src.includes('_s960x960_') || src.includes('_s590x590_')) {
      contentImages.add(img);
      return;
    }
    
    // 3. Is inside a post/article container and is large
    const isInPost = img.closest('[role="article"], .x1n2onr6, .x1ey2m1c');
    if (isInPost && (width > 100 || height > 100)) {
      contentImages.add(img);
      return;
    }
    
    // 4. Has data-imgperflogname attribute (Facebook content images)
    if (img.hasAttribute('data-imgperflogname')) {
      contentImages.add(img);
      return;
    }
    
    // 5. Has alt text that contains "image" or "photo" (content description)
    const alt = img.alt || '';
    if (alt.includes('image') || alt.includes('photo') || alt.includes('May be an image')) {
      contentImages.add(img);
      return;
    }
  });
  
  return contentImages;
}

// ========== USERNAME AND GROUP NAME DETECTION ==========
function findUsernamesAndGroups() {
  const nameElements = new Set();
  
  // Method 1: Usernames in h4 tags with specific structure
  const h4Elements = document.querySelectorAll('h4');
  h4Elements.forEach(h4 => {
    const usernameLinks = h4.querySelectorAll('a[role="link"]');
    usernameLinks.forEach(link => {
      const text = link.textContent || '';
      if (text && text.length > 0 && text.length < 100) {
        if (!text.includes('View all') && !text.includes('See more')) {
          nameElements.add(link);
        }
      }
    });
    
    const bTags = h4.querySelectorAll('b');
    bTags.forEach(b => {
      const span = b.querySelector('span.html-span');
      if (span) {
        const text = span.textContent || '';
        if (text && text.length > 0 && text.length < 100) {
          nameElements.add(span);
        }
      }
    });
  });
  
  // Method 2: Group names
  const groupLinks = document.querySelectorAll('a[href*="/groups/"]');
  groupLinks.forEach(link => {
    const text = link.textContent || '';
    const span = link.querySelector('span.html-span');
    if (span && text && text.length > 0 && text.length < 100) {
      nameElements.add(span);
    }
  });
  
  // Method 3: Direct a tags with role="link"
  const roleLinks = document.querySelectorAll('a[role="link"]');
  roleLinks.forEach(link => {
    const text = link.textContent || '';
    const href = link.href || '';
    if (text && text.length > 0 && text.length < 100 && 
        (href.includes('/profile.php') || href.includes('/groups/'))) {
      nameElements.add(link);
    }
  });
  
  return nameElements;
}

// ========== APPLY BLURS ==========
function blurProfilePictures() {
  if (!settings.blurProfile) {
    document.querySelectorAll('.fbpg-profile-blurred').forEach(el => {
      if (el.classList.contains('fbpg-profile-blurred')) {
        el.classList.remove('fbpg-profile-blurred');
      }
    });
    return;
  }
  
  if (isUpdating) return;
  isUpdating = true;
  
  const profilePictures = findProfilePictures();
  let blurCount = 0;
  
  profilePictures.forEach(profilePic => {
    if (!profilePic.classList.contains('fbpg-profile-blurred')) {
      profilePic.classList.add('fbpg-profile-blurred');
      blurCount++;
    }
  });
  
  const allBlurred = document.querySelectorAll('.fbpg-profile-blurred');
  allBlurred.forEach(blurred => {
    if (!profilePictures.has(blurred)) {
      blurred.classList.remove('fbpg-profile-blurred');
    }
  });
  
  if (blurCount > 0) {
    console.log(`[FB Privacy Guard] ✓ Blurred ${blurCount} profile pictures`);
  }
  
  isUpdating = false;
}

function blurContentImages() {
  if (!settings.blurImages) {
    document.querySelectorAll('.fbpg-image-blurred').forEach(el => {
      el.classList.remove('fbpg-image-blurred');
    });
    return;
  }
  
  const contentImages = findContentImages();
  let blurCount = 0;
  
  contentImages.forEach(img => {
    if (!img.classList.contains('fbpg-image-blurred')) {
      img.classList.add('fbpg-image-blurred');
      blurCount++;
    }
  });
  
  const allBlurred = document.querySelectorAll('.fbpg-image-blurred');
  allBlurred.forEach(blurred => {
    if (!contentImages.has(blurred)) {
      blurred.classList.remove('fbpg-image-blurred');
    }
  });
  
  if (blurCount > 0) {
    console.log(`[FB Privacy Guard] ✓ Blurred ${blurCount} content images`);
  }
}

function applyUsernameBlur() {
  if (!settings.blurUsername) {
    document.querySelectorAll('.fbpg-username-blurred').forEach(el => {
      el.classList.remove('fbpg-username-blurred');
    });
    return;
  }
  
  const nameElements = findUsernamesAndGroups();
  let blurCount = 0;
  
  nameElements.forEach(element => {
    if (!element.classList.contains('fbpg-username-blurred')) {
      element.classList.add('fbpg-username-blurred');
      blurCount++;
    }
  });
  
  const allBlurred = document.querySelectorAll('.fbpg-username-blurred');
  allBlurred.forEach(blurred => {
    if (!nameElements.has(blurred)) {
      blurred.classList.remove('fbpg-username-blurred');
    }
  });
  
  if (blurCount > 0) {
    console.log(`[FB Privacy Guard] ✓ Blurred ${blurCount} usernames/group names`);
  }
}

// ========== VIDEO HANDLERS ==========
function removeBlurFromVideo(video) {
  if (video) {
    video.classList.remove('fbpg-video-blurred');
    video.classList.add('fbpg-video-playing');
  }
}

function applyBlurToVideo(video) {
  if (video && !playingVideos.has(video) && settings.blurVideos) {
    video.classList.remove('fbpg-video-playing');
    video.classList.add('fbpg-video-blurred');
  }
}

function onVideoPlay(event) {
  const video = event.target;
  if (video.tagName === 'VIDEO' && settings.autoUnblurVideo) {
    playingVideos.add(video);
    removeBlurFromVideo(video);
  }
}

function onVideoPause(event) {
  const video = event.target;
  if (video.tagName === 'VIDEO') {
    playingVideos.delete(video);
    if (settings.blurVideos && settings.autoUnblurVideo) {
      applyBlurToVideo(video);
    }
  }
}

function onVideoEnded(event) {
  const video = event.target;
  if (video.tagName === 'VIDEO') {
    playingVideos.delete(video);
    if (settings.blurVideos && settings.autoUnblurVideo) {
      applyBlurToVideo(video);
    }
  }
}

function setupVideoListeners() {
  const videos = document.querySelectorAll('video');
  
  videos.forEach(video => {
    video.removeEventListener('play', onVideoPlay);
    video.removeEventListener('pause', onVideoPause);
    video.removeEventListener('ended', onVideoEnded);
    
    video.addEventListener('play', onVideoPlay);
    video.addEventListener('pause', onVideoPause);
    video.addEventListener('ended', onVideoEnded);
    
    video.classList.remove('fbpg-video-blurred', 'fbpg-video-playing');
    
    if (!video.paused) {
      playingVideos.add(video);
      video.classList.add('fbpg-video-playing');
    } else if (settings.blurVideos) {
      video.classList.add('fbpg-video-blurred');
    }
  });
}

// ========== CSS VARIABLES ==========
function updateCSSVariables() {
  const root = document.documentElement;
  root.style.setProperty('--fbpg-blur-profile', `${settings.profileBlurLevel}px`);
  root.style.setProperty('--fbpg-blur-username', `${settings.usernameBlurLevel}px`);
  root.style.setProperty('--fbpg-blur-image', `${settings.imageBlurLevel}px`);
  root.style.setProperty('--fbpg-blur-video', `${settings.videoBlurLevel}px`);
  root.style.setProperty('--fbpg-transition-time', `${settings.transitionTime}s`);
}

// ========== APPLY ALL BLURS ==========
function applyAllBlurs() {
  const body = document.body;
  if (!body) return;
  
  body.classList.remove('fbpg-profile-blur', 'fbpg-username-blur', 'fbpg-image-blur', 'fbpg-video-blur');
  
  if (settings.blurProfile) body.classList.add('fbpg-profile-blur');
  if (settings.blurUsername) body.classList.add('fbpg-username-blur');
  if (settings.blurImages) body.classList.add('fbpg-image-blur');
  if (settings.blurVideos) body.classList.add('fbpg-video-blur');
  
  blurProfilePictures();
  blurContentImages();
  applyUsernameBlur();
  setupVideoListeners();
  
  updateCSSVariables();
}

// ========== LOAD SETTINGS ==========
function loadSettings() {
  browser.storage.local.get(settings).then((result) => {
    settings = { ...settings, ...result };
    applyAllBlurs();
  });
}

// ========== DOM OBSERVER ==========
let observer = null;

function observeDOMChanges() {
  if (observer) observer.disconnect();
  
  observer = new MutationObserver(() => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      blurProfilePictures();
      blurContentImages();
      applyUsernameBlur();
      setupVideoListeners();
    }, 500);
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'src', 'href']
  });
}

// ========== MESSAGE LISTENER ==========
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'updateSettings') {
    settings = { ...settings, ...message.settings };
    browser.storage.local.set(settings);
    applyAllBlurs();
    sendResponse({ success: true });
  }
  if (message.action === 'getSettings') {
    sendResponse(settings);
  }
});

// ========== INITIALIZE ==========
loadSettings();
observeDOMChanges();

setInterval(() => {
  if (document.body) {
    blurProfilePictures();
    blurContentImages();
    applyUsernameBlur();
    setupVideoListeners();
  }
}, 5000);

console.log('[FB Privacy Guard] Extension loaded - Image blur fixed');