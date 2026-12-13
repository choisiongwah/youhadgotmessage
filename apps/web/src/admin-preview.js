import './styles.css';
import { demoGame } from './player/demo-game.js';
import { createPlayerGame } from './player/create-game.js';
import { renderPlayerShell } from './player/player-ui.js';
const root=document.querySelector('#app');
let config=null;
try{config=JSON.parse(sessionStorage.getItem('yhm:preview')||'null');}catch{}
if(!config){root.textContent='No preview is available. Open Preview from the editor.';}
else{
 const page=config.pages[0];const game={...config,page};
 const ui=renderPlayerShell(root,game,{initialFoundIds:[],onProgress:()=>{},onNext:()=>({completed:true})});
 createPlayerGame({parent:'game-canvas',page,onFound:target=>ui.onFound(target),onMiss:()=>ui.onMiss(),onReady:scene=>ui.setScene(scene)});
}
