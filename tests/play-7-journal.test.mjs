import test from "node:test";
import assert from "node:assert/strict";
import {
  memoryScope, rememberFrame, visibleFrames, previousVisit, journalTurns,
  matchingMemories, readNotes, noteScope, editNote, markTurn, maxNote,
} from "../src/lib/ui/scene-memory.ts";

const turn = (id, narration, more = {}) => ({ id, input: "", narration, status: "committed", mode: "game", ...more });
const rows = [
  turn("gate","Ёлка у входа.", { inSight: [{ name: "Марта", kind: "person" }] }),
  turn("aside", "Marta’s other words", { mode:"companion" }),
  turn("blank","   "),
  turn("aborted","What really happened", { status:"cancelled" }),
  turn("below","A wet rung.", { input:"I take the ladder." }),
  turn("draft","The future", { status:"recording" }),
  turn("now","Rain on the hooks."),
];
const atGate = { id:"gate", place:"gate", picture:"day", title:"Бюро", party:[] };
const below = { id:"below", place:"stairs", picture:null, title:"Подъёмник", party:[] };
const back = { ...atGate, id:"now", picture:"night" };
const story = journalTurns(rows);

test("unpainted excursion separates two visits without assigning either one later art", () => {
  assert.deepEqual(story.map(t => t.id), ["now","below","gate"]);
  assert.equal(rows[0].id, "gate");
  const held = [atGate, below, back].reduce((a,t) => rememberFrame(a,t), []);
  const places = visibleFrames(JSON.stringify(held), new Set(story.map(t => t.id)));
  assert.equal(places[1].picture, null);
  assert.equal(rememberFrame(places, { ...below, picture:"later" }), places);
  assert.equal(previousVisit(story, places, "now").id, "gate");
  assert.equal(previousVisit(story, places, "gate"), null);
  assert.equal(previousVisit(story, [atGate,back], "now"), null);
});

test("investigation search is literal, bilingual, limited to the public source or the player's own margin", () => {
  const notes = editNote([], "now", "Что слышала Марта?");
  const ids = (q, only=false) => matchingMemories(story, [atGate,below,back], notes, q, only).map(t=>t.id);
  assert.deepEqual(ids("  елка    Бюро "), ["gate"]);
  assert.deepEqual(ids("подъемник LADDER"), ["below"]);
  assert.deepEqual(ids("марта"), ["now","gate"]);
  assert.deepEqual(ids("Марта", true), ["now"]);
  assert.deepEqual(ids("["), []);
  assert.deepEqual(ids("future"), []);
  assert.deepEqual(ids("other words"), []);
  assert.deepEqual(ids("happened"), []);
  assert.equal(rows.at(-1).narration, "Rain on the hooks.");
});

test("a note survives marking and unmarking, cannot be read on another branch or mistaken for a public frame", () => {
  const k = noteScope("c","t",1);
  for (const other of [noteScope("c","t",2),noteScope("c","u",1),noteScope("d","t",1),memoryScope("c","t",1)]) assert.notEqual(k,other);
  const mark = markTurn([], "gate");
  const marked = editNote(mark, "gate", "Maybe Nia heard it.");
  const loose = markTurn(marked, "gate");
  assert.equal(loose[0].text, marked[0].text);
  assert.equal(loose[0].marked, false);
  assert.deepEqual(editNote(loose,"gate",""),[]);
  assert.deepEqual(markTurn(mark,"gate"),[]);
  assert.equal(editNote([], "gate", "x".repeat(2000))[0].text.length,maxNote);
  const allowed = new Set(["gate"]);
  const saved = JSON.stringify([...loose,...loose, null, {id:"gate",text:2}, {id:"future",marked:true,text:"later"}]);
  assert.deepEqual(readNotes(saved,allowed),loose);
  assert.deepEqual(readNotes("{}",allowed),[]);
  assert.deepEqual(readNotes("{",allowed),[]);
  assert.deepEqual(visibleFrames(saved,allowed),[]);
});
