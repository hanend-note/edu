setTimeout(function () { var s = document.getElementById('splash'); if (!s) return; s.classList.add('out'); setTimeout(function () { s.remove(); }, 500); }, 2500);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
