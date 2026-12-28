// Smooth Scroll with  Lenis
let lenis = null;

if (window.Lenis && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  lenis = new Lenis({
    lerp: 0.08, // how quickly it catches up: lower is smoother and floatier (default 0.1)
  });

  function lenisFrame(time) {
    lenis.raf(time);
    requestAnimationFrame(lenisFrame);
  }
  requestAnimationFrame(lenisFrame);
}


// Stop resize animations
let resizeTimer;

window.addEventListener("resize", () => {
  document.body.classList.add("resize-animation-stopper");
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    document.body.classList.remove("resize-animation-stopper");
  }, 400);
});

// REVEAL ON SCROLL: each element with data-reveal gets the "is-revealed"
// class the first time it comes into view, which plays its CSS fly-in.
// Elements already on screen when the page opens animate straight away.
(function setUpReveal() {
  window.revealReady = true; // tells the <head> fallback the script is running
  const items = document.querySelectorAll('[data-reveal]');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-revealed');
      observer.unobserve(entry.target); // only animate once
    });
  }, { rootMargin: '0px 0px -10% 0px' }); // start once it's a little way above the bottom edge

  items.forEach(item => {
    if (item.dataset.revealDelay) {
      item.style.setProperty('--reveal-delay', `${item.dataset.revealDelay}ms`);
    }
    observer.observe(item);
  });
})();

// LETTER ROLL: splits each [data-roll] element's text into letters for the
// hover animation. Screen readers get the whole word from a hidden copy.
document.querySelectorAll('[data-roll]').forEach(el => {
  const text = el.textContent.trim();
  const roll = document.createElement('span');
  roll.className = 'roll';
  roll.setAttribute('aria-hidden', 'true');

  [...text].forEach((char, i) => {
    const letter = document.createElement('span');
    letter.className = 'roll-letter';
    letter.textContent = char;
    letter.dataset.char = char;
    letter.style.setProperty('--i', i);
    roll.append(letter);
  });

  const label = document.createElement('span');
  label.className = 'sr-only';
  label.textContent = text;

  el.replaceChildren(roll, label);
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

  // NAV BAR: add the "scrolled" class as soon as the page is scrolled down
  // so the CSS can make the nav stand out more
  const header = document.querySelector('header');
  const SCROLL_START = 1; // pixels scrolled before the nav changes

  function updateHeader() {
    header.classList.toggle('scrolled', window.scrollY > SCROLL_START);
  }

  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
  updateHeader();

  // Listen for hash changes
  window.addEventListener('hashchange', updateActiveLink);

  // Toggle nav bar from top to side
  menuToggle.addEventListener('click', () => {
    navMenu.classList.toggle('show');
    menuToggle.classList.toggle('open');
  });

  // Hide Side Bar when List Clicked
  navMenu.addEventListener('click', (e) => {
    if (e.target.closest('a')) {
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
    if (lenis) {
      spyPaused = true;
      lenis.scrollTo(target, {
        duration: 1.2, // seconds
        onComplete: () => {
          spyPaused = false;
          scheduleSpy();
        },
      });
    } else {
      smoothScrollTo(target.getBoundingClientRect().top + window.scrollY);
    }
    // Update the address bar (so links can be shared and Back works) without jumping
    history.pushState(null, '', hash);
    setActiveLink(hash);
  });

  // PROJECTS: scrolling down moves the projects sideways.
  // .projects-scroller is made tall enough to scroll through the whole row.
  // While it scrolls past, .projects-pin stays on screen (position: sticky)
  // and the row slides left by however far the page has scrolled into it.
  const projectsSection = document.querySelector('#projects');
  const projectsScroller = projectsSection && projectsSection.querySelector('.projects-scroller');

  if (projectsScroller) {
    const pin = projectsScroller.querySelector('.projects-pin');
    const viewport = projectsScroller.querySelector('.projects-viewport');
    const track = projectsScroller.querySelector('.projects-track');
    const progressBar = projectsScroller.querySelector('.projects-progress-bar');
    let distance = 0; // how far the row has to slide, in pixels
    let frame = null;

    // The buttons start disabled in the HTML, so they do nothing if this
    // script doesn't run. Switch them on now.
    track.querySelectorAll('.project:disabled').forEach(button => { button.disabled = false; });
    projectsSection.classList.add('is-pinned');

    function updateProjects() {
      frame = null;
      const scrolled = -projectsScroller.getBoundingClientRect().top;
      const progress = distance ? Math.min(Math.max(scrolled / distance, 0), 1) : 0;
      track.style.transform = `translate3d(${-progress * distance}px, 0, 0)`;
      progressBar.style.transform = `scaleX(${progress})`;
    }

    function scheduleProjects() {
      if (frame === null) frame = requestAnimationFrame(updateProjects);
    }

    // Work out how far the row slides, and make the scroller that much taller
    // than the screen, so one pixel scrolled down = one pixel slid sideways
    function measureProjects() {
      distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
      projectsScroller.style.height = `${pin.offsetHeight + distance}px`;
      updateProjects();
    }

    window.addEventListener('scroll', scheduleProjects, { passive: true });
    window.addEventListener('resize', measureProjects);
    new ResizeObserver(measureProjects).observe(track); // e.g. when the photos finish loading
    measureProjects();

    // Keyboard: tabbing to a project off to the side scrolls the page to
    // the point where that project has slid into view
    viewport.addEventListener('scroll', () => { viewport.scrollLeft = 0; }); // the row only moves by transform
    track.addEventListener('focusin', (e) => {
      const panel = e.target.closest('.project-panel');
      if (!panel || !distance) return;
      const slide = panel.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft);
      const progress = Math.min(Math.max(slide / distance, 0), 1);
      const y = projectsScroller.getBoundingClientRect().top + window.scrollY + progress * distance;
      if (lenis) lenis.scrollTo(y);
      else window.scrollTo({ top: y });
    });
  }

  // PROJECT POP-UP: clicking a photo copies that project's <template>
  // (written by Jekyll from projects.yml) into the pop-up and opens it.
  const projectDialog = document.querySelector('.project-dialog');

  if (projectsScroller && projectDialog) {
    const dialogContent = projectDialog.querySelector('.project-dialog-content');

    projectsScroller.addEventListener('click', (e) => {
      const project = e.target.closest('.project');
      if (!project) return;

      const details = document.querySelector(`.project-details[data-project="${project.dataset.project}"]`);
      if (details) {
        dialogContent.replaceChildren(details.content.cloneNode(true));
        // Screen readers announce the pop-up by the project's title
        const title = dialogContent.querySelector('.project-detail-title');
        projectDialog.setAttribute('aria-label', title ? title.textContent : 'Project details');
      }

      projectDialog.dataset.project = project.dataset.project;

      projectDialog.showModal();
      if (lenis) lenis.stop(); // the page behind stays still
      projectDialog.scrollTop = 0; // always start at the top
    });

    // Close when the X is clicked
    projectDialog.querySelector('.project-dialog-close').addEventListener('click', () => {
      projectDialog.close();
    });

    // Close when the dark area outside the pop-up is clicked
    projectDialog.addEventListener('click', (e) => {
      if (e.target === projectDialog) {
        const box = projectDialog.getBoundingClientRect();
        const inside = e.clientX >= box.left && e.clientX <= box.right &&
          e.clientY >= box.top && e.clientY <= box.bottom;
        if (!inside) projectDialog.close();
      }
    });
        // Let the page scroll again once the pop-up closes
    projectDialog.addEventListener('close', () => {
      if (lenis) lenis.start();
    });
    // The Esc key closes it automatically (built into <dialog>)
  }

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
    const matchHeaderHeight = () => {
      firstSection.style.paddingTop = `${header.offsetHeight}px`;
    };
    matchHeaderHeight();
    // Measure again once the fonts have loaded (the header is a few pixels
    // shorter while the fallback font is showing) and when the window resizes
    document.fonts.ready.then(matchHeaderHeight);
    window.addEventListener('resize', matchHeaderHeight);
  }
});