/**
 * Stories as a timeline (vision assessment 1.2, switches W6 and W7).
 *
 * A story is the `story` part of a project file (*.twr.json, project-1.schema.json):
 * a list of steps, each with a camera, the ids it reveals, hides and focuses,
 * a title and text. This module turns (story, t) into what the picture shows at
 * time t, as a pure function. The live map calls it once per animation frame,
 * the image and video export once per output frame, so all of them show the
 * same picture (W7: no setTimeout or CSS animation decides what the map shows).
 *
 * No playback UI yet; that is stage C1.
 */

export const DEFAULT_STEP_MS = 5000;
/** Share of a step in which its camera moves and its new elements grow in. */
export const TRANSITION_SHARE = 0.4;

const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** Smooth start and end (cubic ease in/out). */
export const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

export const stepDuration = (step) => step.durationMs || DEFAULT_STEP_MS;

/** Start time of every step and the total length in ms. */
export function timeline(story) {
  const starts = [];
  let t = 0;
  for (const step of story.steps) {
    starts.push(t);
    t += stepDuration(step);
  }
  return { starts, total: t };
}

/** Index of the step that is on screen at time t (clamped to the story). */
export function stepIndexAt(story, t) {
  const { starts } = timeline(story);
  let i = 0;
  while (i + 1 < starts.length && starts[i + 1] <= t) i++;
  return i;
}

/** Start time of step i (for links like #map?story=…&step=3 and for "next"/"previous"). */
export const stepStart = (story, i) => timeline(story).starts[Math.max(0, Math.min(i, story.steps.length - 1))] ?? 0;

/** Camera in a comparable form: bounds [[w, s], [e, n]] or center + zoom. */
function cameraOf(step) {
  return step?.camera || null;
}

/** Linear blend of two cameras of the same kind (bounds or center/zoom); otherwise the target. */
export function blendCamera(from, to, k) {
  if (!from || !to || k >= 1) return to;
  const mix = (a, b) => a + (b - a) * k;
  if (from.bounds && to.bounds) {
    return { bounds: from.bounds.map((corner, i) => corner.map((v, j) => mix(v, to.bounds[i][j]))), padding: to.padding };
  }
  if (from.center && to.center) {
    return { center: from.center.map((v, i) => mix(v, to.center[i])), zoom: mix(from.zoom, to.zoom) };
  }
  return to;
}

/**
 * What the picture shows at time t (ms from the start of the story):
 *   step, stepIndex, progress  current step and how far it is (0–1)
 *   camera                     interpolated camera ('fly') or the step's camera ('cut')
 *   visible                    Map id → 0–1: how far each element has grown in
 *                              (elements of earlier steps are 1, new ones grow during the transition)
 *   focus                      Set of ids to highlight (empty = nothing dimmed)
 *   title, text, sourceIds     of the current step
 */
export function frameAt(story, t) {
  const steps = story?.steps || [];
  if (!steps.length) return null;
  const { starts, total } = timeline(story);
  const time = Math.max(0, Math.min(t, total));
  const index = stepIndexAt(story, time);
  const step = steps[index];
  const progress = clamp01((time - starts[index]) / stepDuration(step));
  const transition = ease(clamp01(progress / TRANSITION_SHARE));

  const visible = new Map();
  steps.slice(0, index).forEach(s => {
    (s.reveal || []).forEach(id => visible.set(id, 1));
    (s.hide || []).forEach(id => visible.delete(id));
  });
  (step.reveal || []).forEach(id => { if (!visible.has(id)) visible.set(id, transition); });
  (step.hide || []).forEach(id => {
    if (visible.has(id)) visible.set(id, 1 - transition);
    if (transition >= 1) visible.delete(id);
  });

  const camera = step.transition === 'cut' || index === 0
    ? cameraOf(step)
    : blendCamera(cameraOf(steps[index - 1]), cameraOf(step), transition);

  return {
    step,
    stepIndex: index,
    progress,
    camera,
    visible,
    focus: new Set(step.focus || []),
    title: step.title,
    text: step.text || '',
    sourceIds: step.sourceIds || []
  };
}
