/* Applies the saved or system colour theme before the page paints (loaded without defer).
   data-theme is always set to "light" or "dark", so CSS has one dark block to maintain. */
(function(){
  var choice = null;
  try { choice = localStorage.getItem('mn-theme'); } catch (e) { /* storage blocked: follow the system */ }
  var dark = choice ? choice === 'dark'
    : !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  document.documentElement.classList.add('js'); // CSS hides worked solutions only when script can open them
  // the browser's own toolbar matches the app bar
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#161c26' : '#fffefb');
})();
