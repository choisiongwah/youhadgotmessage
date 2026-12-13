import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/database.js';
import { createEditorRepository, validateEditorDraft } from '../src/editor-data.js';
function validDraft(){return{id:'starter-game',title:'A game',startPageId:'page-1',pages:[{id:'page-1',title:'Page 1',scene:{mode:'single-image',asset:'/uploads/bg.png',width:720,height:960},targets:[{id:'apple',name:'Apple',required:true,hitArea:{type:'ellipse',x:100,y:100,radiusX:20,radiusY:30}}],completion:{heading:'Done',message:'Great',buttonLabel:'Next',action:{type:'complete_game'}}}]};}
test('validates required background and supported hit area geometry',()=>{const draft=validDraft();assert.deepEqual(validateEditorDraft(draft),[]);draft.pages[0].scene.asset='';assert.ok(validateEditorDraft(draft).some(e=>e.includes('background')));draft.pages[0].scene.asset='/uploads/bg.png';draft.pages[0].targets[0].hitArea={type:'polygon',points:[{x:1,y:2},{x:3,y:4}]};assert.ok(validateEditorDraft(draft).some(e=>e.includes('three points')));});
test('persists the editor draft through SQLite',()=>{const db=new Database(':memory:');try{runMigrations(db);const repo=createEditorRepository(db);const draft=validDraft();const saved=repo.saveDraft(draft);assert.equal(saved.pages[0].targets[0].id,'apple');assert.equal(repo.getDraft().title,'A game');}finally{db.close();}});
