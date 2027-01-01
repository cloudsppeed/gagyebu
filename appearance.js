'use strict';
// Safari may snapshot the touch icon when adding the Home Screen web app.
// Supply one unambiguous URL per appearance before the rest of the UI loads.
(() => {
  const light=matchMedia('(prefers-color-scheme: light)');
  function selectIcons(){
    const theme=light.matches?'light':'dark';
    document.querySelector('link[rel="apple-touch-icon"]').href=`./card-${theme}-180.png`;
    document.querySelector('link[rel="icon"]').href=`./card-${theme}-192.png`;
    document.querySelector('link[rel="manifest"]').href=light.matches?'./manifest-light.webmanifest':'./manifest.webmanifest';
  }
  selectIcons();
  light.addEventListener('change',selectIcons);
  window.addEventListener('pageshow',selectIcons);
})();
