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

  var tabGroup = document.querySelectorAll("[data-stage-tab]");
  var paneGroup = document.querySelectorAll("[data-stage-pane]");

  if (tabGroup.length && paneGroup.length) {
    tabGroup.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var target = btn.getAttribute("data-stage-tab");
        tabGroup.forEach(function (item) {
          item.setAttribute("aria-selected", item === btn ? "true" : "false");
        });
        paneGroup.forEach(function (pane) {
          pane.classList.toggle("active", pane.getAttribute("data-stage-pane") === target);
        });
      });
    });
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
