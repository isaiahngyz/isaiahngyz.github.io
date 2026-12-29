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
  // The dots underneath swell near the mouse, and a gold marker stretches
  // and shrinks between them in step with the row.
  const projectsSection = document.querySelector('#projects');
  const projectsScroller = projectsSection && projectsSection.querySelector('.projects-scroller');

  if (projectsScroller) {
    const pin = projectsScroller.querySelector('.projects-pin');
    const viewport = projectsScroller.querySelector('.projects-viewport');
    const track = projectsScroller.querySelector('.projects-track');
    const panels = [...track.querySelectorAll('.project-panel')];
    const dotsWrap = projectsScroller.querySelector('.projects-dots');
    const dots = [...dotsWrap.querySelectorAll('.projects-dot')];
    const marker = dotsWrap.querySelector('.projects-dot-marker');
    const phoneLayout = window.matchMedia('(max-width: 767px)'); // keep in step with projects.css

    const DOT = 0.625; // dot size at rest, in rem (match .projects-dot in projects.css)
    const DOT_MAX = 1.375; // dot size right under the mouse, in rem
    const REACH = 1.75; // how far the swelling spreads either side, in rem
    const SNAP_AT = 0.75; // how far towards the next dot the mouse must go before it switches
    const GLIDE = 0.18; // how quickly the swelling glides between dots each frame (0 to 1)

    let distance = 0; // how far the row has to slide, in pixels
    let stops = []; // how far the row has slid when each project reaches the left edge
    let reached = 0; // the project the row has reached
    let between = 0; // how far the row is from that project towards the next (0 to 1)
    let current = -1; // reached, as last shown to screen readers
    let lastSlid = null;
    let movingTimer = null;
    let frame = null;

    let rem = 16; // pixels per rem
    let restX = []; // each dot's centre on screen with every dot at rest size
    let targetX = null; // centre of the dot the swelling is on, or null when away
    let hoverDot = null; // index of that dot
    let focusX = null; // where the swelling is centred right now; glides to targetX
    let strength = 0; // 0 = no swelling, 1 = full; fades in and out
    let dotsFrame = null;

    // The buttons start disabled in the HTML, so they do nothing if this
    // script doesn't run. Switch them on now.
    projectsScroller.querySelectorAll('button:disabled').forEach(button => { button.disabled = false; });

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function updateProjects() {
      if (!distance) return; // phones: nothing moves
      frame = null;
      const scrolled = -projectsScroller.getBoundingClientRect().top;
      const slid = Math.min(Math.max(scrolled, 0), distance);
      track.style.transform = `translate3d(${-slid}px, 0, 0)`;

      // While the row is moving, turn the hover effects off (.is-moving),
      // so photos sliding under the mouse don't each start animating
      if (slid !== lastSlid) {
        lastSlid = slid;
        projectsSection.classList.add('is-moving');
        clearTimeout(movingTimer);
        movingTimer = setTimeout(() => projectsSection.classList.remove('is-moving'), 150);
      }

      // Find the project the row has reached, and how far it is towards the next
      reached = 0;
      between = 0;
      stops.forEach((stop, i) => {
        if (slid < stop - 2) return;
        reached = i;
        const next = stops[i + 1];
        between = next > stop ? Math.min((slid - stop) / (next - stop), 1) : 0;
      });
      drawMarker();

      // For screen readers: mark the current project's dot
      if (reached !== current) {
        current = reached;
        dots.forEach((dot, i) => dot.setAttribute('aria-current', i === current ? 'true' : 'false'));
      }
    }

    function scheduleProjects() {
      if (frame === null) frame = requestAnimationFrame(updateProjects);
    }

    // DOTS
    // The square part of a dot (inside its padding), relative to the dots row
    function squareOf(dot) {
      const box = dotsWrap.getBoundingClientRect();
      const r = dot.getBoundingClientRect();
      const size = parseFloat(dot.style.width) || DOT * rem;
      const left = r.left + (r.width - size) / 2 - box.left;
      const top = r.top + (r.height - size) / 2 - box.top;
      return { left, right: left + size, top, bottom: top + size };
    }

    // The gold marker: first its front edge stretches to the next dot, then
    // its back edge catches up. While stretched, it wraps the taller dot.
    function drawMarker() {
      if (!dots.length) return;
      const a = squareOf(dots[reached]);
      const b = squareOf(dots[Math.min(reached + 1, dots.length - 1)]);
      const front = easeInOutCubic(Math.min(between * 2, 1));
      const back = easeInOutCubic(Math.max(between * 2 - 1, 0));
      const left = lerp(a.left, b.left, back);
      const right = lerp(a.right, b.right, front);
      const top = lerp(lerp(a.top, Math.min(a.top, b.top), front), b.top, back);
      const bottom = lerp(lerp(a.bottom, Math.max(a.bottom, b.bottom), front), b.bottom, back);
      marker.style.transform = `translate(${left}px, ${top}px)`;
      marker.style.width = `${right - left}px`;
      marker.style.height = `${bottom - top}px`;
    }

    // Dots near the mouse swell, like the macOS dock. The swelling glides
    // from dot to dot, and fades in and out as the mouse enters and leaves.
    function sizeDots() {
      if (targetX !== null) {
        if (focusX === null) focusX = targetX; // entering: start on that dot
        focusX += (targetX - focusX) * GLIDE;
        strength += (1 - strength) * GLIDE;
      } else {
        strength += (0 - strength) * GLIDE;
        if (strength < 0.01) { strength = 0; focusX = null; }
      }
      dots.forEach((dot, i) => {
        let size = DOT;
        if (focusX !== null) {
          const d = (focusX - restX[i]) / (REACH * rem);
          size = DOT + (DOT_MAX - DOT) * strength * Math.exp(-d * d);
        }
        dot.style.width = dot.style.height = `${size * rem}px`;
      });
    }

    // Runs every frame only while the dots are swelling or shrinking
    function animateDots() {
      dotsFrame = null;
      sizeDots();
      drawMarker();
      if (targetX !== null || strength > 0) dotsFrame = requestAnimationFrame(animateDots);
    }

    function startDots() {
      if (dotsFrame === null) dotsFrame = requestAnimationFrame(animateDots);
    }

    // Measure where the dots sit at rest. The row widens as the dots swell,
    // so the mouse is always compared with these rest positions instead.
    function measureDots() {
      rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      dots.forEach(dot => { dot.style.width = dot.style.height = `${DOT * rem}px`; });
      restX = dots.map(dot => {
        const r = dot.getBoundingClientRect();
        return r.left + r.width / 2;
      });
      if (strength > 0) startDots(); // put any hover swelling back
    }

    dotsWrap.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || !restX.length) return; // touch screens don't hover
      const x = e.clientX;
      let nearest = 0;
      restX.forEach((centre, i) => {
        if (Math.abs(centre - x) < Math.abs(restX[nearest] - x)) nearest = i;
      });

      // Off past either end of the dots: no swelling
      const spacing = restX.length > 1 ? restX[1] - restX[0] : DOT * rem;
      if (Math.abs(restX[nearest] - x) > spacing * 1.5) {
        targetX = null;
        hoverDot = null;
        startDots();
        return;
      }

      // Stay on the current dot until the mouse is SNAP_AT of the way to another
      if (hoverDot === null) {
        hoverDot = nearest;
      } else if (nearest !== hoverDot) {
        const lead = Math.abs(x - restX[hoverDot]) - Math.abs(x - restX[nearest]);
        if (lead > (2 * SNAP_AT - 1) * spacing) hoverDot = nearest;
      }
      targetX = restX[hoverDot];
      startDots();
    });

    dotsWrap.addEventListener('pointerleave', () => {
      targetX = null;
      hoverDot = null;
      startDots();
    });

    // Work out how far the row slides, and make the scroller that much taller
    // than the screen, so one pixel scrolled down = one pixel slid sideways
    function measureProjects() {
      // Phones: a plain list that scrolls down with the page, no pinning
      const pinned = !phoneLayout.matches;
      projectsSection.classList.toggle('is-pinned', pinned);
      if (!pinned) {
        projectsScroller.style.height = '';
        track.style.transform = '';
        distance = 0;
        return;
      }

      distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
      projectsScroller.style.height = `${pin.offsetHeight + distance}px`;
      const padding = parseFloat(getComputedStyle(track).paddingLeft);
      stops = panels.map(panel => Math.min(Math.max(panel.offsetLeft - padding, 0), distance));

      // The last few projects can all fit on screen at the end, so they'd
      // share one stop. Spread them between the last separate stop and the
      // end, so every dot has its own position.
      const firstAtEnd = stops.findIndex(stop => stop >= distance - 1);
      if (firstAtEnd > 0 && firstAtEnd < stops.length - 1) {
        const from = stops[firstAtEnd - 1];
        const shared = stops.length - firstAtEnd;
        for (let k = 0; k < shared; k++) {
          stops[firstAtEnd + k] = from + (distance - from) * (k + 1) / shared;
        }
      }

      measureDots();
      updateProjects();
    }

    // Scroll the page to where a project has slid to the left edge
    function goToProject(index) {
      if (!distance) return;
      const y = projectsScroller.getBoundingClientRect().top + window.scrollY + stops[index];
      if (lenis) lenis.scrollTo(y, { duration: 1, easing: easeInOutCubic });
      else window.scrollTo({ top: y });
    }

    window.addEventListener('scroll', scheduleProjects, { passive: true });
    // With Lenis, move the row in the same frame Lenis moves the page
    if (lenis) lenis.on('scroll', updateProjects);
    window.addEventListener('resize', measureProjects);
    phoneLayout.addEventListener('change', measureProjects);
    new ResizeObserver(measureProjects).observe(track); // e.g. when the photos finish loading
    measureProjects();

    // Decode every project photo up front, so none of them stutters the
    // first time it slides into view
    track.querySelectorAll('img').forEach(img => {
      img.decode().catch(() => { }); // ignore photos that fail to load
    });

    // Dots: jump to that project
    dots.forEach((dot, i) => dot.addEventListener('click', () => goToProject(i)));

    // Keyboard: tabbing to a project that's off to the side brings it into
    // view. Mouse clicks and taps leave the page where it is.
    viewport.addEventListener('scroll', () => { viewport.scrollLeft = 0; }); // the row only moves by transform
    track.addEventListener('focusin', (e) => {
      if (!e.target.matches(':focus-visible')) return;
      const panel = e.target.closest('.project-panel');
      if (!panel) return;
      const box = panel.getBoundingClientRect();
      if (box.left >= 0 && box.right <= window.innerWidth) return; // already on screen
      goToProject(panels.indexOf(panel));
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
      dialogContent.scrollTop = 0; // always start at the top (phones scroll this box)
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