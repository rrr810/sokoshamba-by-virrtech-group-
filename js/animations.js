/**
 * animations.js — Scroll reveal & Parallax interaction engine for SokoShamba by VirrTech
 */

export function initScrollReveals() {
  document.body.classList.add('js-reveal');

  if (typeof IntersectionObserver === 'undefined') {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, {
    threshold: 0.05,
    rootMargin: '0px 0px 50px 0px'
  });

  document.querySelectorAll('.reveal').forEach(el => {
    observer.observe(el);
  });
}

export function initHeroParallax() {
  const showcase = document.querySelector('.hero-glass-showcase') || document.querySelector('.hero__media');
  const heroSection = document.querySelector('.hero');
  if (!showcase || !heroSection || window.innerWidth < 900) return;

  // Mousemove subtle 3D tilt
  heroSection.addEventListener('mousemove', (e) => {
    const rect = heroSection.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;

    const tiltX = y * -6;
    const tiltY = x * 8;

    showcase.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) translateY(-2px)`;
  });

  heroSection.addEventListener('mouseleave', () => {
    showcase.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0)';
  });
}

// Auto-boot on load
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initScrollReveals();
      initHeroParallax();
    });
  } else {
    initScrollReveals();
    initHeroParallax();
  }
}
