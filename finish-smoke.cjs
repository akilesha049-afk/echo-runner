const fs = require("fs");
const vm = require("vm");
let source = fs.readFileSync("D:\\echo-runner\\script.js", "utf8");
source = source.replace(
  "  loadStage(0);\n  requestAnimationFrame(loop);",
  "  globalThis.__test = { checkFinish, updateSwitches, get player(){return player}, get currentStage(){return currentStage}, get stageComplete(){return stageComplete}, set stageComplete(v){stageComplete=v}, get gate(){return currentStage.gate}, get paused(){return paused}, set paused(v){paused=v}, get startButton(){return startButton}, get startOverlay(){return startOverlay}, showMessage };\n  loadStage(0);\n  requestAnimationFrame(loop);"
);
const context = {
  document: { getElementById(id) {
    if (!this[id]) this[id] = {
      id, textContent: "", style: {}, onclick: null,
      classList: { add(){}, remove(){}, contains(){return false;} },
      addEventListener(){}, querySelector(){return this;},
      getContext(){return {
        createLinearGradient(){return {addColorStop(){}};},
        clearRect(){}, fillRect(){}, beginPath(){}, moveTo(){}, lineTo(){},
        stroke(){}, arc(){}, fill(){}, save(){}, restore(){}, translate(){},
        rotate(){}, fillText(){}
      };}
    };
    return this[id];
  }},
  window: { addEventListener(){} },
  requestAnimationFrame(){},
  setTimeout(){return 1;},
  clearTimeout(){},
  console, Math, Object
};
vm.createContext(context);
vm.runInContext(source, context);
const t = context.__test;
t.player.x = t.currentStage.finish.x + 1;
t.player.y = t.currentStage.finish.y + 1;
t.gate.open = true;
t.checkFinish();
console.log(JSON.stringify({
  finishOverlap: t.player.x < t.currentStage.finish.x + t.currentStage.finish.w &&
    t.player.x + t.player.w > t.currentStage.finish.x &&
    t.player.y < t.currentStage.finish.y + t.currentStage.finish.h &&
    t.player.y + t.player.h > t.currentStage.finish.y,
  stageComplete: t.stageComplete,
  paused: t.paused,
  overlayHidden: t.startOverlay.classList.contains("hidden")
}));
