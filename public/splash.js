// The opening picture is shown once per visit, not on every reload.
try {
  if (sessionStorage.getItem("seen")) document.documentElement.classList.add("no-splash");
  sessionStorage.setItem("seen", "1");
} catch { /* storage blocked: the picture shows each time */ }
