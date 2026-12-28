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

  // PROJECTS
  // Visitors can move it with the arrow buttons, scroll it sideways
  // (trackpad, Shift + mouse wheel, swipe) or drag it with the mouse.
  const projectStrip = document.querySelector('.projects-strip');

  if (projectStrip) {
    // The buttons start disabled in the HTML, so they do nothing if this
    // script doesn't run. Switch them on now.
    projectStrip.querySelectorAll('button:disabled').forEach(button => { button.disabled = false; });

    const track = projectStrip.querySelector('.projects-track');
    const originals = [...track.querySelectorAll('.project')];
    const count = originals.length;
    const phoneLayout = window.matchMedia('(max-width: 767px)'); // keep in step with projects.css
    const AUTO_SCROLL = true; // set to false to stop the strip moving on its own
    const SECONDS_PER_LOOP = 50; // time for every project to pass by once
    const RESUME_AFTER_MS = 3000; // after a swipe or scroll by hand, wait this long before moving again
    const ARROW_MS = 600; // how long an arrow-button slide takes
    const ARROW_STEP = 0.8; // how far one arrow click slides, as a share of the strip's width
    const TARGET_WIDTH = 0.7; // ideal column width, as a share of the strip's height
    const MAX_PER_COLUMN = 2; // most photos stacked in one column

    // The loop repeats a "set": one copy of every photo. The middle set holds
    // the real photos; the sets either side are copies.
    const sets = [];
    let columnCount = 0; // columns in one set
    let planKey = ''; // the current column plan, to spot when it changes
    let setWidth = 0; // width of one set in pixels (0 when there's no loop)
    let pos = 0; // how far the strip is scrolled, in pixels
    let shownAt = 0; // the scroll position we last set ourselves
    let glide = null; // the arrow-button slide in progress, if any

    function ratioOf(index) {
      const img = originals[index].querySelector('img');
      return img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 1.5;
    }

    // A copy of a photo for the loop. It can still be clicked, but the
    // keyboard and screen readers skip it, so each project is only met once.
    function copyOf(index) {
      const copy = originals[index].cloneNode(true);
      copy.tabIndex = -1;
      copy.setAttribute('aria-hidden', 'true');
      return copy;
    }

    function addSet(useOriginals) {
      sets.push(originals.map((photo, i) => (useOriginals ? photo : copyOf(i))));
    }

    function makeColumn(photos) {
      const column = document.createElement('div');
      column.className = 'project-column';
      column.append(...photos);
      return column;
    }

    // Decide which photos share a column. Try every way of splitting the
    // list into columns of 1 to MAX_PER_COLUMN photos, and pick the one where
    // every column's width is closest to the target width.
    function planColumns(height, gap) {
      const ratios = originals.map((photo, i) => ratioOf(i));
      const target = height * TARGET_WIDTH;

      // Width a column needs so photos start..end-1 exactly fill the height
      function columnWidth(start, end) {
        let total = 0;
        for (let i = start; i < end; i++) total += 1 / ratios[i];
        return (height - gap * (end - start - 1)) / total;
      }

      // best[i] = lowest total cost of placing the first i photos
      const best = new Array(count + 1).fill(Infinity);
      const breakAt = new Array(count + 1).fill(0);
      best[0] = 0;
      for (let end = 1; end <= count; end++) {
        for (let start = Math.max(0, end - MAX_PER_COLUMN); start < end; start++) {
          // 0 when the column is exactly the target width, growing the further off it is
          const cost = best[start] + Math.log(columnWidth(start, end) / target) ** 2;
          if (cost < best[end]) {
            best[end] = cost;
            breakAt[end] = start;
          }
        }
      }

      // Walk back through the chosen breaks to get the columns
      const columns = [];
      for (let end = count; end > 0; end = breakAt[end]) {
        columns.unshift({ start: breakAt[end], end, width: columnWidth(breakAt[end], end) });
      }
      return columns;
    }

    // Keep the view inside the second set: if it drifts out, jump back or
    // forward by exactly one set. The sets look identical, so you can't see it.
    function showPosition() {
      if (!setWidth) return;
      pos = setWidth + (((pos - setWidth) % setWidth) + setWidth) % setWidth;
      track.scrollLeft = pos;
      shownAt = track.scrollLeft;
    }

    // BIG SCREENS: plan the columns, build them if the plan changed, size
    // them, then measure one set.
    function layoutStrip() {
      // The photos fill the track's height minus its top and bottom padding
      // (the padding leaves room for the hover shadow)
      const style = getComputedStyle(track);
      const height = track.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const gap = parseFloat(style.columnGap) || 0;
      const columns = planColumns(height, gap);

      const key = columns.map(c => c.end).join(',');
      if (key !== planKey || track.children.length !== columns.length * sets.length) {
        planKey = key;
        columnCount = columns.length;
        track.replaceChildren(...sets.flatMap(set =>
          columns.map(({ start, end }) => makeColumn(set.slice(start, end)))));
      }

      [...track.children].forEach((column, n) => {
        column.style.width = `${columns[n % columnCount].width}px`;
        // Share out the height so each photo keeps its own shape
        // (a photo's height is its width divided by its ratio)
        [...column.children].forEach(photo => {
          photo.style.flexGrow = 1 / ratioOf(photo.dataset.project);
        });
      });

      const oldWidth = setWidth;
      setWidth = track.children[columnCount].offsetLeft - track.children[0].offsetLeft;

      // Safety check: if the strip has no proper size (for example its CSS
      // hasn't loaded), stop here instead of adding copies forever
      if (setWidth < 50) {
        setWidth = 0;
        return;
      }

      // There must be enough copies to fill the screen on both sides of the
      // second set. Add more if the screen is very wide (10 sets at most).
      if (sets.length < Math.min(2 + Math.ceil(track.clientWidth / setWidth), 10)) {
        addSet(false);
        layoutStrip();
        return;
      }

      // Stay on the same photos after a resize
      pos = oldWidth ? pos * (setWidth / oldWidth) : setWidth;
      showPosition();
    }

    // PHONES: one column without loop.
    function layoutGrid() {
      originals.forEach(photo => { photo.style.flexGrow = ''; });
      if (planKey !== 'phone') {
        planKey = 'phone';
        track.replaceChildren(makeColumn(originals));
      }
      setWidth = 0; // nothing to loop, so nothing moves
    }
    function layoutProjects() {
      if (phoneLayout.matches) layoutGrid();
      else layoutStrip();
    }

    // First set: copies. Second set: the real photos (so the keyboard tabs
    // through those). Third set: copies.
    if (count > 0) {
      addSet(false);
      addSet(true);
      addSet(false);
      layoutProjects();

      let layoutFrame = null;
      const scheduleLayout = () => {
        if (layoutFrame === null) {
          layoutFrame = requestAnimationFrame(() => {
            layoutFrame = null;
            layoutProjects();
          });
        }
      };
      // Re-plan when each photo's real shape becomes known, on resize, and
      // when the screen crosses between the phone and big-screen layouts
      originals.forEach(project => {
        const img = project.querySelector('img');
        if (!img.complete) img.addEventListener('load', scheduleLayout, { once: true });
      });
      new ResizeObserver(scheduleLayout).observe(track);
      phoneLayout.addEventListener('change', scheduleLayout);

      // Arrow buttons: slide smoothly by most of the strip's width.
      // Clicking again mid-slide adds another step on top.
      function slideBy(direction) {
        const distance = direction * track.clientWidth * ARROW_STEP;
        const target = glide ? glide.from + glide.distance + distance : pos + distance;
        glide = { from: pos, distance: target - pos, start: performance.now() };
      }
      projectStrip.querySelector('.strip-arrow-prev').addEventListener('click', () => slideBy(-1));
      projectStrip.querySelector('.strip-arrow-next').addEventListener('click', () => slideBy(1));

      // Scrolling by hand (trackpad, Shift + wheel, swipe)
      let lastManual = -Infinity; // when the visitor last moved the strip themselves
      track.addEventListener('scroll', () => {
        if (Math.abs(track.scrollLeft - shownAt) < 1) return; // our own movement
        glide = null;
        lastManual = performance.now();
        pos = track.scrollLeft;
        showPosition();
      }, { passive: true });

      // Dragging with the mouse
      let drag = null;
      let dragged = false;
      projectStrip.addEventListener('pointerdown', (e) => {
        dragged = false; // a new press, so forget any earlier drag
        if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('.strip-arrow')) return;
        glide = null;
        drag = { startX: e.clientX, startPos: pos };
      });
      window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const moved = e.clientX - drag.startX;
        if (Math.abs(moved) > 5) dragged = true; // a tiny wobble still counts as a click
        if (dragged) {
          pos = drag.startPos - moved;
          showPosition();
        }
      });
      window.addEventListener('pointerup', () => { drag = null; });
      // A drag shouldn't also open the pop-up when the mouse is let go
      projectStrip.addEventListener('click', (e) => {
        if (dragged) e.stopPropagation();
      }, true);
      // Stop the browser dragging the photo itself
      track.addEventListener('dragstart', (e) => e.preventDefault());
      // Clicking a copy shouldn't give it keyboard focus. Copies are hidden
      // from screen readers, and a hidden element mustn't have focus.
      track.addEventListener('mousedown', (e) => {
        if (e.target.closest('[aria-hidden="true"]')) e.preventDefault();
      });

      // Projects strip auto-scrolls unless the visitor is interacting with it
      const dialog = document.querySelector('.project-dialog');
      let hovered = false;
      let touching = false;
      let focused = false;
      let onScreen = true;

      projectStrip.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovered = true; });
      projectStrip.addEventListener('pointerleave', () => { hovered = false; });
      projectStrip.addEventListener('touchstart', () => { touching = true; }, { passive: true });
      ['touchend', 'touchcancel'].forEach(eventName => {
        projectStrip.addEventListener(eventName, () => {
          touching = false;
          lastManual = performance.now();
        });
      });
      projectStrip.addEventListener('focusin', (e) => { focused = e.target.matches(':focus-visible'); });
      projectStrip.addEventListener('focusout', () => { focused = false; });
      new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(projectStrip);

      function shouldMove() {
        return AUTO_SCROLL && !reduceMotion.matches && !hovered && !touching && !focused && onScreen &&
          !(dialog && dialog.open) && performance.now() - lastManual > RESUME_AFTER_MS;
      }

      let lastTime = null;
      function step(now) {
        if (glide) {
          // Arrow-button slide (instant if the visitor prefers less motion)
          const progress = reduceMotion.matches ? 1 : Math.min((now - glide.start) / ARROW_MS, 1);
          pos = glide.from + glide.distance * easeInOutCubic(progress);
          showPosition();
          if (progress === 1) glide = null;
        } else if (lastTime !== null && shouldMove()) {
          const seconds = Math.min(now - lastTime, 100) / 1000; // skip long gaps, e.g. after switching tabs
          pos += (setWidth / SECONDS_PER_LOOP) * seconds;
          showPosition();
        }
        lastTime = now;
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
  }

  // PROJECT POP-UP: clicking a photo copies that project's <template>
  // (written by Jekyll from projects.yml) into the pop-up and opens it.
  const projectDialog = document.querySelector('.project-dialog');

  if (projectStrip && projectDialog) {
    const dialogContent = projectDialog.querySelector('.project-dialog-content');

    projectStrip.addEventListener('click', (e) => {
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