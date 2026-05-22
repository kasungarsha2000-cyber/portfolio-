const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const htmlPath = path.resolve(__dirname, "../steel-design.html");
let htmlContent = fs.readFileSync(htmlPath, "utf8");

const dom = new JSDOM(htmlContent, {
  runScripts: "dangerously",
  resources: "usable",
  url: "file://" + htmlPath,
  beforeParse(window) {
    window.HTMLCanvasElement.prototype.getContext = () => ({
      fillRect: () => {},
      clearRect: () => {},
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData: () => {},
      createImageData: () => [],
      setTransform: () => {},
      drawImage: () => {},
      save: () => {},
      restore: () => {},
      beginPath: () => {},
      arc: () => {},
      fill: () => {},
      stroke: () => {},
      closePath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      clip: () => {},
      rect: () => {},
      scale: () => {},
      translate: () => {},
      rotate: () => {},
    });
    window.matchMedia = window.matchMedia || function() {
      return {
        matches: false,
        addListener: function() {},
        removeListener: function() {}
      };
    };
    window.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

dom.window.addEventListener("error", (event) => {
  console.error("WINDOW ERROR:", event.error);
});

const scriptPath = path.resolve(__dirname, "../steel-app/assets/app.js");
const scriptCode = fs.readFileSync(scriptPath, "utf8");

try {
  dom.window.eval(scriptCode);
  console.log("Script executed successfully!");
  
  setTimeout(() => {
    const root = dom.window.document.getElementById("root");
    console.log("Root element HTML length after 500ms:", root.innerHTML.length);
    console.log("Root element HTML snippet:", root.innerHTML.substring(0, 1000));
  }, 500);
} catch (err) {
  console.error("EXECUTION ERROR:", err);
}
