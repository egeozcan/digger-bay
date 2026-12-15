// The same perimeter features are drawn in the scene and reserved by the route planner.
export const destinations = {
  sandpit: { name: 'Sunwheel Pier', edges: [[-20, 14], [22, 13], [-24, -14]] },
  pond: { name: 'Willow Marsh', edges: [[-22, 13], [24, 15], [2, -14]] },
  road: {
    name: 'Tramway City',
    edges: [[-26, 12], [14, -12], [14, 14]],
    benches: [[-24, -37, 0], [24, -37, 0], [-35, -26, Math.PI / 2], [35, -26, -Math.PI / 2]],
  },
  depot: { name: 'Skylark Airport', edges: [[-28, 16], [26, -12], [-6, 18]] },
  bridge: {
    name: 'Summit Pass',
    edges: [[-24, 14], [24, -14], [2, -13]],
    chalets: [[-38, 29, 2.6], [38, 29, -2.7], [-46, -24, 1.2]],
  },
  // Each edge stands at least 12 m from the Fire Station's homes, stock and crane berths.
  firehouse: { name: 'Maple Hill', edges: [[-24, -8], [22, 18], [24, -12]] },
}
