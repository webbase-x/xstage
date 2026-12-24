if ("serviceWorker" in navigator) {window.addEventListener("load", () => {navigator.serviceWorker.register("/xstage/wcs/sw.js", {scope:"/xstage/wcs/",updateViaCache:"none"}).catch(()=>{});})}
