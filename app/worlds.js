// Registry that every world file adds itself to.
// Format of a world file: see tools/README-authoring.md
(function (root) {
  const WORLDS = [];
  const SQLG = {
    worlds: WORLDS,
    world(w) {
      WORLDS.push(w);
      WORLDS.sort((a, b) => a.id - b.id);
    },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = SQLG;
  root.SQLG = SQLG;
})(typeof window !== "undefined" ? window : globalThis);
