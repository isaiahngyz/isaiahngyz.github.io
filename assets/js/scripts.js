// Stop resize animations
let resizeTimer;

window.addEventListener("resize", () => {
  document.body.classList.add("resize-animation-stopper");
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    document.body.classList.remove("resize-animation-stopper");
  }, 400);
});

// Run setup once the page is ready. If the page has already finished loading
// by the time this script runs (some hosts and previewers load scripts late),
// run it straight away instead of waiting for an event that already happened.
function onReady(callback) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback);
  } else {
    callback();
  }
}

onReady(() => {
  const menuToggle = document.querySelector('.menu-toggle');
  const navMenu = document.querySelector('.nav-menu');
  const nav = document.querySelector('nav');

  const navLinks = [...navMenu.querySelectorAll('a[href^="#"]')];

  // Highlight the nav link for a section, e.g. setActiveLink('#about')
  function setActiveLink(hash) {
    navLinks.forEach(link => {
      link.classList.toggle('current', link.getAttribute('href') === hash);
    });
  }

  // Highlight the link that matches the address bar (used for Back/Forward)
  function updateActiveLink() {
    setActiveLink(window.location.hash || '#home');
  }

  // Scroll spy: highlight the section you're currently looking at.
  // A section counts as "current" once its top passes 40% of the way down
  // the screen. At the very bottom of the page, the last section wins, even
  // if it's too short to reach that line.
  const spySections = navLinks
    .map(link => document.querySelector(link.getAttribute('href')))
    .filter(Boolean);
  let spyPaused = false; // true while a nav-link click is animating the scroll
  let spyFrame = null;

  function currentSection() {
    const line = window.innerHeight * 0.4;
    let current = spySections[0];
    spySections.forEach(section => {
      if (section.getBoundingClientRect().top <= line) current = section;
    });
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    return atBottom ? spySections[spySections.length - 1] : current;
  }

  function updateFromScroll() {
    spyFrame = null;
    if (spyPaused || spySections.length === 0) return;
    setActiveLink(`#${currentSection().id}`);
  }

  // Check at most once per frame while scrolling or resizing
  function scheduleSpy() {
    if (spyFrame === null) spyFrame = requestAnimationFrame(updateFromScroll);
  }

  window.addEventListener('scroll', scheduleSpy, { passive: true });
  window.addEventListener('resize', scheduleSpy);

  // Run on page load
  updateFromScroll();

  // Listen for hash changes
  window.addEventListener('hashchange', updateActiveLink);

  // Toggle nav bar from top to side
  menuToggle.addEventListener('click', () => {
    navMenu.classList.toggle('show');
    menuToggle.classList.toggle('open');
  });

  // Hide Side Bar when List Clicked
  navMenu.addEventListener('click', (e) => {
    if (e.target.tagName === 'A') {
      navMenu.classList.remove('show');
      menuToggle.classList.remove('open');
    }
  });

  // Smooth scrolling for nav links.
  // Animates the scroll with an ease-in-out curve: starts gently, speeds up,
  // then slows down into the section. Longer jumps take a little longer.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let scrollFrame = null;

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function cancelSmoothScroll() {
    if (scrollFrame !== null) {
      cancelAnimationFrame(scrollFrame);
      scrollFrame = null;
    }
    // Hand control back to the scroll spy
    if (spyPaused) {
      spyPaused = false;
      scheduleSpy();
    }
  }

  function smoothScrollTo(targetY) {
    cancelSmoothScroll();
    const maxY = document.documentElement.scrollHeight - window.innerHeight;
    const endY = Math.max(0, Math.min(targetY, maxY));
    const startY = window.scrollY;
    const distance = endY - startY;

    // Jump straight there if the visitor has asked their device for less motion
    if (reduceMotion.matches || distance === 0) {
      window.scrollTo({ top: endY, behavior: 'instant' });
      return;
    }

    // 600ms for short jumps, up to 1100ms for long ones
    const duration = Math.min(1100, Math.max(600, Math.abs(distance) * 0.4));
    const startTime = performance.now();

    // Don't flicker through the sections the animation passes over
    spyPaused = true;

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      // 'instant' so the CSS smooth-scroll fallback doesn't smooth each frame again
      window.scrollTo({ top: startY + distance * easeInOutCubic(progress), behavior: 'instant' });
      if (progress < 1) {
        scrollFrame = requestAnimationFrame(step);
      } else {
        scrollFrame = null;
        spyPaused = false;
      }
    }

    scrollFrame = requestAnimationFrame(step);
  }

  // Let the visitor take over: stop the animation if they scroll or press a key
  ['wheel', 'touchstart', 'keydown'].forEach(eventName => {
    window.addEventListener(eventName, cancelSmoothScroll, { passive: true });
  });

  navMenu.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    const target = document.querySelector(hash);
    if (!target) return;

    e.preventDefault();
    smoothScrollTo(target.getBoundingClientRect().top + window.scrollY);
    // Update the address bar (so links can be shared and Back works) without jumping
    history.pushState(null, '', hash);
    setActiveLink(hash);
  });

  // Close the menu if clicking outside the menu
  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target) && navMenu.classList.contains('show') && !menuToggle.contains(e.target)) {
      navMenu.classList.remove('show');
      menuToggle.classList.remove('open');
    }
  });
});

// JavaScript to dynamically adjust the first sections padding based on header height
document.addEventListener('DOMContentLoaded', function () {
  const header = document.querySelector('header');
  const firstSection = document.querySelector('section');

  if (header && firstSection) {
    firstSection.style.paddingTop = `${header.offsetHeight}px`;
  }
});