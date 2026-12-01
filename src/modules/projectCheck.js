/**
 * Checks of a project file (*.twr.json) beyond its JSON schema: ids unique,
 * routes between existing places, waypoints only as waypoints, goods known,
 * claims pointing at existing sources, story steps naming existing elements.
 *
 * Shared by the data validator (scripts/validate-data.js) and the editor, so a
 * project that passes in the editor also passes in CI. Pure: returns messages.
 *
 * ctx: { goodIds: Set, countryCodes: Set, registryIds: Set } (empty sets skip those checks)
 */
export function checkProject(project, { goodIds = new Set(), countryCodes = new Set(), registryIds = new Set() } = {}) {
  const errors = [];
  const fail = (id, msg) => errors.push({ id, msg });

  const sourceSet = new Set();
  for (const src of project.sources || []) {
    if (sourceSet.has(src.id)) fail(null, `duplicate source id "${src.id}"`);
    sourceSet.add(src.id);
    if (src.registryId && registryIds.size && !registryIds.has(src.registryId)) fail(null, `source "${src.id}": registryId "${src.registryId}" is not in the source registry`);
  }
  const projectGoods = new Set(Object.keys(project.goods || {}));
  const knownGood = (g) => !goodIds.size || goodIds.has(g) || projectGoods.has(g);
  for (const [id, good] of Object.entries(project.goods || {})) {
    if (good.parent && !knownGood(good.parent)) fail(null, `good "${id}": unknown parent "${good.parent}"`);
  }

  const nodes = new Map();
  const elementIds = new Set();
  const addId = (id) => {
    if (elementIds.has(id)) fail(id, `duplicate id "${id}"`);
    elementIds.add(id);
  };
  const checkClaims = (id, label, claims = []) => {
    for (const claim of claims) {
      for (const sid of claim.sourceIds || []) if (!sourceSet.has(sid)) fail(id, `${label}: unknown source "${sid}"`);
      if (claim.confidence === 'documented' && !(claim.sourceIds || []).length) fail(id, `${label}: a "documented" claim needs at least one source`);
    }
  };
  for (const node of project.nodes || []) {
    addId(node.id);
    nodes.set(node.id, node);
    const label = `node "${node.id}"`;
    if (node.country && countryCodes.size && !countryCodes.has(node.country)) fail(node.id, `${label}: country "${node.country}" is not a known country code`);
    for (const g of node.goods || []) if (!knownGood(g)) fail(node.id, `${label}: unknown good "${g}"`);
    for (const a of [...(node.process?.inputs || []), ...(node.process?.outputs || [])]) {
      if (!knownGood(a.good)) fail(node.id, `${label}: process uses unknown good "${a.good}"`);
    }
    checkClaims(node.id, label, node.claims);
  }
  for (const edge of project.edges || []) {
    addId(edge.id);
    const label = `edge "${edge.id}"`;
    for (const end of ['from', 'to']) {
      if (!nodes.get(edge[end])) fail(edge.id, `${label}: ${end} "${edge[end]}" is not a node`);
    }
    if (edge.from === edge.to) fail(edge.id, `${label}: starts and ends at the same node`);
    for (const via of edge.via || []) {
      if (typeof via !== 'string') continue;
      const node = nodes.get(via);
      if (!node) fail(edge.id, `${label}: via "${via}" is not a node`);
      else if (node.kind !== 'waypoint') fail(edge.id, `${label}: via "${via}" is a ${node.kind}, not a waypoint (split the route at that place instead)`);
    }
    for (const g of edge.goods || []) if (!knownGood(g)) fail(edge.id, `${label}: unknown good "${g}"`);
    checkClaims(edge.id, label, edge.claims);
  }
  for (const step of project.story?.steps || []) {
    const label = `story step "${step.id}"`;
    for (const key of ['reveal', 'hide', 'focus']) {
      for (const id of step[key] || []) if (!elementIds.has(id)) fail(null, `${label}: ${key} names unknown element "${id}"`);
    }
    for (const sid of step.sourceIds || []) if (!sourceSet.has(sid)) fail(null, `${label}: unknown source "${sid}"`);
  }
  return errors;
}
