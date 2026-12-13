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
 const debugBar=document.createElement('div');debugBar.className='preview-debug-bar';debugBar.innerHTML='<label><input id="debug-hit-areas" type="checkbox"> Show hit areas</label>';
 root.querySelector('.player').insertBefore(debugBar,root.querySelector('.scene-section'));
 createPlayerGame({parent:'game-canvas',page,onFound:target=>ui.onFound(target),onMiss:()=>ui.onMiss(),onReady:scene=>{ui.setScene(scene);debugBar.querySelector('#debug-hit-areas').addEventListener('change',event=>scene.setDebugHitAreas(event.target.checked));},onInteraction:event=>ui.onInteraction(event)});
}
