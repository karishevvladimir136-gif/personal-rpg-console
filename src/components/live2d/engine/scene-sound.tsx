"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { EngineSceneState } from "@/lib/live2d/engine/scene-state";
import { soundPlan, type SoundClip } from "@/lib/live2d-gl/sounds";
import { themeOf } from "@/lib/live2d-gl/themes";

// ENGINE_2D_2 Part 5: the scene's sound — the place kind's bed in a seamless loop,
// its volume by the weather (rain louder, with a rain hiss drawn from noise, muffled
// indoors), a spot sound when a hotspot is pointed at. Off until the person turns it
// on (a click: nothing plays before a user gesture); the button mutes it again.

type Engine = { ctx: AudioContext; master: GainNode; buffers: Map<string, AudioBuffer>; bed: { url: string; source: AudioBufferSourceNode; gain: GainNode } | null;
  rain: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null };

/** The loop without the decoder's silent lead-in and tail (an mp3 carries a few ms of each). */
function audibleSpan(buffer: AudioBuffer): [number, number] {
  const data = buffer.getChannelData(0), limit = Math.min(data.length, Math.floor(buffer.sampleRate * 0.1));
  let start = 0, end = data.length - 1;
  while (start < limit && Math.abs(data[start]) < 1e-4) start++;
  while (end > data.length - limit && Math.abs(data[end]) < 1e-4) end--;
  return [start / buffer.sampleRate, (end + 1) / buffer.sampleRate];
}

export function SceneSound({ state, hover }: { state: EngineSceneState; hover: string | null }) {
  const [on, setOn] = useState(false);
  const [spots, setSpots] = useState(0);
  const engine = useRef<Engine | null>(null);
  const lastSpot = useRef({ at: 0, key: null as string | null, next: 0 });
  const inside = themeOf(state.placeKind).layout === "inside";
  const plan = soundPlan(state, inside);
  const ru = state.language === "ru";

  const load = useCallback(async (clip: SoundClip) => {
    const e = engine.current!;
    let buffer = e.buffers.get(clip.url);
    if (!buffer) {
      const bytes = await (await fetch(clip.url)).arrayBuffer();
      buffer = await e.ctx.decodeAudioData(bytes);
      e.buffers.set(clip.url, buffer);
    }
    return buffer;
  }, []);

  // The bed and the rain follow the scene on screen while the sound is on.
  useEffect(() => {
    const e = engine.current;
    if (!on || !e) return;
    let cancelled = false;
    const now = e.ctx.currentTime;
    const bed = plan.sounds?.bed ?? null;
    if (e.bed && e.bed.url !== bed?.url) { const old = e.bed; old.gain.gain.setTargetAtTime(0, now, 0.4); old.source.stop(now + 2); e.bed = null; }
    if (bed && !e.bed) {
      void load(bed).then((buffer) => {
        if (cancelled || engine.current !== e || e.bed) return;
        const source = e.ctx.createBufferSource(), gain = e.ctx.createGain();
        const [start, end] = audibleSpan(buffer);
        source.buffer = buffer; source.loop = true; source.loopStart = start; source.loopEnd = end;
        gain.gain.value = 0;
        source.connect(gain).connect(e.master);
        source.start(e.ctx.currentTime, start);
        gain.gain.setTargetAtTime(bed.gain * plan.volume, e.ctx.currentTime, 0.6);
        e.bed = { url: bed.url, source, gain };
      });
    } else if (bed && e.bed) e.bed.gain.gain.setTargetAtTime(bed.gain * plan.volume, now, 0.6);
    // rain: two seconds of noise in a loop, band-limited (low-passed further indoors)
    if (plan.rain > 0 && !e.rain) {
      const length = e.ctx.sampleRate * 2, buffer = e.ctx.createBuffer(1, length, e.ctx.sampleRate), data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      const source = e.ctx.createBufferSource(), filter = e.ctx.createBiquadFilter(), gain = e.ctx.createGain();
      source.buffer = buffer; source.loop = true; filter.type = "lowpass"; gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(e.master); source.start();
      e.rain = { source, gain, filter };
    }
    if (e.rain) {
      e.rain.filter.frequency.setTargetAtTime(plan.rainMuffled ? 700 : 4200, now, 0.2);
      e.rain.gain.gain.setTargetAtTime(plan.rain, now, 0.6);
    }
    return () => { cancelled = true; };
  }, [on, plan.sounds, plan.volume, plan.rain, plan.rainMuffled, load]);

  // A spot sound when a new hotspot is pointed at (at most one a second and a half), the place's two in turn.
  useEffect(() => {
    const e = engine.current;
    if (!on || !e || !hover || !plan.sounds) { lastSpot.current.key = hover; return; }
    const t = performance.now(), last = lastSpot.current;
    if (hover === last.key || t - last.at < 1500) { last.key = hover; return; }
    last.key = hover; last.at = t;
    const spot = plan.sounds.spots[last.next % 2];
    last.next++;
    void load(spot).then((buffer) => {
      if (engine.current !== e) return;
      const source = e.ctx.createBufferSource(), gain = e.ctx.createGain();
      source.buffer = buffer; gain.gain.value = spot.gain * 0.8;
      source.connect(gain).connect(e.master); source.start();
      setSpots((value) => value + 1);
    });
  }, [hover, on, plan.sounds, load]);

  useEffect(() => () => { void engine.current?.ctx.close(); engine.current = null; }, []);

  const toggle = () => {
    if (on) {
      const e = engine.current;
      if (e) { e.bed?.source.stop(); e.rain?.source.stop(); void e.ctx.close(); }
      engine.current = null;
      setOn(false);
      return;
    }
    // created inside the click: the browser lets a page make sound only after a gesture
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    engine.current = { ctx, master, buffers: new Map(), bed: null, rain: null };
    void ctx.resume();
    setOn(true);
  };

  return (
    <button type="button" onClick={toggle} aria-pressed={on} data-sound={on ? "on" : "off"} data-sound-bed={plan.sounds?.bed.url ?? ""} data-sound-volume={plan.volume}
      data-sound-rain={plan.rain} data-sound-spots={spots} style={{ font: "inherit", fontSize: 13, padding: "4px 10px", minHeight: 32 }}
      title={plan.sounds ? undefined : ru ? "У этого места нет звуков" : "This place has no sounds"}>
      {on ? (ru ? "Звук: вкл · выключить" : "Sound: on · mute") : (ru ? "Звук: выкл · включить" : "Sound: off · turn on")}
    </button>
  );
}
