// Regression for the unfinished Rikka miss in a disposable live Play 7 run.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { outcomeVerdicts } from "../src/lib/gameplay/dm-loop/roll-outcome.ts";
import { tellsAttack } from "../src/lib/fight/told.ts";

const people = [{id:"hero",name:"Rowan"},{id:"g",name:"Grub"},{id:"r",name:"Rikka"}];
const card = {checkId:"sword",at:0,title:"Longsword charge at Rikka",extra:["Rikka","longsword"],
  blow: sentence => tellsAttack(sentence,{target:"Rikka",atHero:false,weapon:"longsword",people})};
const verdict = (text, c=card, lang="en") => outcomeVerdicts(text,[c],lang)[0];

test("a target mentioned after an attack is not its verdict",()=>{
  const v=verdict("You close on Rikka before she can nock another arrow. The blade comes down —");
  assert.equal(v.told,false);
  assert.equal(v.sentence,null);
  assert.equal(v.last,false);
});

test("a plainly narrated miss is told even without a weapon noun or pronoun",()=>{
  assert.equal(verdict("Rikka dodges.").told,true);
  assert.equal(verdict("Rikka dodges.").sentence,"Rikka dodges.");
});

test("a hit, an anonymous miss, and a handed-over finishing blow retain their behavior",()=>{
  assert.equal(verdict("The blade bites into her shoulder.").told,true);
  assert.equal(verdict("The blade misses her by an inch.").told,true);
  assert.equal(verdict("You raise the sword.",{...card,asked:true}).told,true);
  assert.equal(verdict("You close on Rikka.",{...card,quiet:true}).quiet,true);
});

test("the same missed outcome check applies to Russian cards; ordinary skill cards are unchanged",()=>{
  const ru={checkId:"ru",at:0,title:"Меч против Рикки",extra:["Рикка"],blow:sentence=>tellsAttack(sentence,{target:"Рикка",atHero:false,weapon:"меч",people:[{id:"r",name:"Рикка"}]})};
  assert.equal(verdict("Ты подбегаешь к Рикке.",ru,"ru").told,false);
  assert.equal(verdict("Рикка уклоняется.",ru,"ru").told,true);
  assert.equal(verdict("You see a key under the mat.",{checkId:"skill",at:0,title:"Search the mat"}).told,true);
});

test("the combat and roll tool descriptions agree on the canonical attack path",async()=>{
  const source=await readFile(new URL("../src/lib/gameplay/dm-loop/tools.ts",import.meta.url),"utf8");
  assert.doesNotMatch(source,/never roll an attack with roll when the fight has a grid/);
  assert.match(source,/weapon and ammunitionRef are NOT fields of combat\.attack/);
  assert.match(source,/Use one route only, never both for the same blow/);
  assert.match(source,/start \(only when no fight is active/);
});
