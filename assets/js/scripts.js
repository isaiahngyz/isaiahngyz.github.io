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

    // PROJECTS: justified photo rows, planned like Google Photos / Flickr.
  // Instead of filling rows one at a time (which leaves a short last row),
  // try every way of splitting the photos into rows and pick the one where
  // every row's height is closest to the target height.
  const projectGrid = document.querySelector('.projects-grid');

  if (projectGrid) {
    const projects = [...projectGrid.querySelectorAll('.project')];
    let layoutFrame = null;

    function ratioOf(project) {
      const img = project.querySelector('img');
      return img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5;
    }

    // The target row height, in pixels, from the CSS --row-height value
    function targetRowHeight() {
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--row-height)';
      projectGrid.append(probe);
      const height = probe.offsetHeight;
      probe.remove();
      return height || 200;
    }

    function layoutProjects() {
      layoutFrame = null;
      const width = projectGrid.getBoundingClientRect().width;
      if (!projects.length || !width) return;
      const gap = parseFloat(getComputedStyle(projectGrid).columnGap) || 0;
      const target = targetRowHeight();

      const ratios = projects.map(ratioOf);
      const count = ratios.length;

      // Height a row needs so photos start..end-1 exactly fill the width
      function rowHeight(start, end) {
        let sum = 0;
        for (let i = start; i < end; i++) sum += ratios[i];
        return (width - gap * (end - start - 1)) / sum;
      }

      // Cost of stretching a row to fill the width: 0 when its height
      // matches the target, growing the further it is from the target
      function stretchCost(start, end) {
        return Math.log(rowHeight(start, end) / target) ** 2;
      }

      // The last row can instead stay at the target height, lined up on the
      // left. Its cost is how much of the width it leaves empty.
      function shortLastRowCost(start, end) {
        const gaps = gap * (end - start - 1);
        const usedWidth = (width - gaps) * (target / rowHeight(start, end)) + gaps;
        return 4 * (1 - usedWidth / width) ** 2;
      }

      // Leave the last row short only if filling it would make it more than
      // 1.5x the target height (when there aren't enough photos to fill it)
      const MAX_LAST_ROW_STRETCH = 1.5;
      function keepShort(start, end) {
        return end === count && rowHeight(start, end) > target * MAX_LAST_ROW_STRETCH;
      }

      function rowCost(start, end) {
        return keepShort(start, end) ? shortLastRowCost(start, end) : stretchCost(start, end);
      }

      // best[i] = lowest total cost of laying out the first i photos
      const best = new Array(count + 1).fill(Infinity);
      const breakAt = new Array(count + 1).fill(0);
      best[0] = 0;
      for (let end = 1; end <= count; end++) {
        for (let start = end - 1; start >= 0; start--) {
          const h = rowHeight(start, end);
          if (h < target * 0.4 && end - start > 1) break; // row is far too crowded
          const cost = best[start] + rowCost(start, end);
          if (cost < best[end]) {
            best[end] = cost;
            breakAt[end] = start;
          }
        }
      }

      // Walk back through the chosen breaks to get the rows
      const rows = [];
      for (let end = count; end > 0; end = breakAt[end]) rows.unshift([breakAt[end], end]);

      rows.forEach(([start, end]) => {
        const short = keepShort(start, end);
        const h = short ? target : rowHeight(start, end);
        for (let i = start; i < end; i++) {
          const project = projects[i];
          // Round widths down a hair so a row never wraps; the row's last
          // photo then grows to close the sub-pixel gap
          project.style.width = `${Math.floor(ratios[i] * h * 100) / 100}px`;
          project.style.height = `${h}px`;
          project.classList.toggle('row-end', i === end - 1 && !short);
        }
      });

      projectGrid.classList.add('is-planned');
    }

    function scheduleLayout() {
      if (layoutFrame === null) layoutFrame = requestAnimationFrame(layoutProjects);
    }

    // Re-plan when each photo's real shape becomes known, and on resize
    projects.forEach(project => {
      const img = project.querySelector('img');
      if (!img.complete) img.addEventListener('load', scheduleLayout, { once: true });
    });
    new ResizeObserver(scheduleLayout).observe(projectGrid);
    scheduleLayout();
  }

  // PROJECT POP-UP: clicking a photo copies that project's <template>
  // (written by Jekyll from projects.yml) into the pop-up and opens it.
  const projectDialog = document.querySelector('.project-dialog');

  if (projectGrid && projectDialog) {
    const dialogContent = projectDialog.querySelector('.project-dialog-content');

    projectGrid.addEventListener('click', (e) => {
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