(function () {
  var menuToggle = document.getElementById("mobileMenuToggle");
  var mobileDrawer = document.getElementById("mobileNavDrawer");

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", function () {
      var isOpen = mobileDrawer.classList.toggle("open");
      menuToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });

    var drawerLinks = mobileDrawer.querySelectorAll("a");
    drawerLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        mobileDrawer.classList.remove("open");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  // Interactive 5-screen real app screenshot carousel
  var slides = document.querySelectorAll("[data-shot-slide]");
  var thumbs = document.querySelectorAll("[data-shot-thumb]");
  var prevBtn = document.getElementById("shotPrevBtn");
  var nextBtn = document.getElementById("shotNextBtn");
  var captionTitle = document.getElementById("shotCaptionTitle");
  var captionDesc = document.getElementById("shotCaptionDesc");
  var stageWrap = document.getElementById("shotShowcase");

  if (slides.length && thumbs.length) {
    var currentIdx = 0;
    var autoTimer = null;
    var prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function showSlide(index) {
      var nextIdx = (index + slides.length) % slides.length;
      currentIdx = nextIdx;

      slides.forEach(function (slide, idx) {
        slide.classList.toggle("active", idx === nextIdx);
      });

      thumbs.forEach(function (thumb, idx) {
        thumb.setAttribute("aria-selected", idx === nextIdx ? "true" : "false");
      });

      var activeSlide = slides[nextIdx];
      if (activeSlide && captionTitle && captionDesc) {
        captionTitle.textContent = activeSlide.getAttribute("data-title") || "";
        captionDesc.textContent = activeSlide.getAttribute("data-desc") || "";
      }
    }

    thumbs.forEach(function (thumb, idx) {
      thumb.addEventListener("click", function () {
        showSlide(idx);
      });
    });

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        showSlide(currentIdx - 1);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        showSlide(currentIdx + 1);
      });
    }

    function startAuto() {
      if (prefersReduced || autoTimer) return;
      autoTimer = window.setInterval(function () {
        showSlide(currentIdx + 1);
      }, 4500);
    }

    function stopAuto() {
      if (autoTimer) {
        window.clearInterval(autoTimer);
        autoTimer = null;
      }
    }

    if (stageWrap) {
      stageWrap.addEventListener("mouseenter", stopAuto);
      stageWrap.addEventListener("mouseleave", startAuto);
      stageWrap.addEventListener("focusin", stopAuto);
      stageWrap.addEventListener("focusout", startAuto);
    }

    showSlide(0);
    startAuto();
  }

  var copyBtn = document.getElementById("copyEmailBtn");
  var copyStatus = document.getElementById("copyStatus");
  var emailAddr = "info.borcodemetakip@gmail.com";

  if (copyBtn && copyStatus) {
    copyBtn.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(emailAddr).then(
          function () {
            copyStatus.textContent = "E-posta adresi kopyalandı.";
          },
          function () {
            copyStatus.textContent = emailAddr;
          }
        );
      } else {
        copyStatus.textContent = emailAddr;
      }
    });
  }
})();
