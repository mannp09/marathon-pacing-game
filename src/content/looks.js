// How each race looks: the sky, the light, the land, and what stands beside the road.
// `beside` rows are [kind, every, from, to, sides, size]: one about every so many
// units, between two distances from the road.

export const LOOKS = {
  city: {
    sky: ['#05060d', '#141a38', '#4b3a63'], sun: '#ffd9a8', sunAt: [-0.5, 0.55, -0.5], sunPower: 1.5, disc: 0,
    air: '#6d7fc8', earth: '#1a1a26', airPower: 1.5, fog: '#1a1c36', near: 40, far: 250, stars: 1,
    land: ['#14161f', '#1b1e2a'], road: '#2b2d36', rough: 0, lit: 1,
    beside: [['tower', 4.4, 17, 52, 2, 1], ['tower', 5, 60, 120, 2, 1.9], ['lamp', 15, 5.2, 5.2, 2, 1], ['fan', 0.9, 4.7, 7, 2, 1]],
  },
  hills: {
    sky: ['#1c3a63', '#6f8fb0', '#ffc890'], sun: '#ffd2a0', sunAt: [-0.75, 0.42, -0.6], sunPower: 3.4, disc: 1,
    air: '#a9c4ea', earth: '#46522c', airPower: 1.25, fog: '#c4a78c', near: 60, far: 330, stars: 0,
    land: ['#4c6b2f', '#6f8a3a'], road: '#55565a', rough: 1, lit: 0,
    beside: [['oak', 5, 9, 60, 2, 1], ['pine', 6, 14, 90, 2, 1.1], ['post', 5, 4.9, 4.9, 2, 1], ['fan', 4.5, 5.4, 7, 2, 1]],
  },
  coast: {
    sky: ['#3f5f7f', '#8fa9bb', '#dfe6e6'], sun: '#fff3dc', sunAt: [0.7, 0.55, -0.45], sunPower: 2.7, disc: 0.5,
    air: '#cfe2f0', earth: '#51604f', airPower: 1.5, fog: '#b9c8cf', near: 50, far: 300, stars: 0,
    land: ['#6c7d55', '#8a9366'], road: '#54575b', rough: 0.55, lit: 0, sea: '#2d5a70',
    beside: [['rock', 8, 9, 34, -1, 1], ['house', 17, 14, 30, -1, 1], ['light', 260, 26, 26, 1, 1], ['post', 5, 4.9, 4.9, 2, 1], ['fan', 5, 5.4, 6.6, -1, 1]],
  },
  desert: {
    sky: ['#35507a', '#e09a5c', '#ffcf80'], sun: '#ffdca0', sunAt: [0.45, 0.4, -0.8], sunPower: 4, disc: 1.5,
    air: '#ffd7ae', earth: '#8a4b2a', airPower: 1.15, fog: '#e3a56c', near: 60, far: 340, stars: 0,
    land: ['#a9683c', '#c78a52'], road: '#5b5350', rough: 0.45, lit: 0,
    beside: [['cactus', 6, 8, 46, 2, 1], ['rock', 9, 9, 60, 2, 1.2], ['mesa', 42, 80, 140, 2, 1], ['fan', 6, 5.4, 7, 2, 1]],
  },
  alps: {
    sky: ['#0f2b57', '#4f7fb5', '#d6e6f4'], sun: '#fff4e0', sunAt: [-0.6, 0.6, -0.5], sunPower: 3.6, disc: 0.6,
    air: '#c4dcf6', earth: '#4d5a48', airPower: 1.35, fog: '#a9c3dc', near: 70, far: 360, stars: 0,
    land: ['#46683f', '#7a9063'], road: '#55585d', rough: 1.5, lit: 0, snow: 9,
    beside: [['pine', 2.6, 9, 80, 2, 1.2], ['peak', 34, 100, 170, 2, 1], ['rock', 12, 8, 40, 2, 1], ['fan', 5, 5.4, 7, 2, 1]],
  },
  finale: {
    sky: ['#0a0720', '#5a2260', '#ff8a5c'], sun: '#ffb27a', sunAt: [-0.35, 0.3, -0.9], sunPower: 2.8, disc: 1.4,
    air: '#c08ad8', earth: '#2a1c30', airPower: 1.35, fog: '#93466a', near: 50, far: 290, stars: 0.7,
    land: ['#2b2438', '#3d2f48'], road: '#38343f', rough: 0.7, lit: 0.8,
    beside: [['tower', 8, 24, 70, 2, 1.1], ['oak', 9, 9, 22, 2, 0.9], ['lamp', 17, 5.2, 5.2, 2, 1], ['fan', 0.75, 4.7, 7.2, 2, 1]],
  },
};

/** Kit colors: yours is white, everyone else gets one of these. */
export const KITS = ['#ff453a', '#ffb340', '#30d158', '#40c8e0', '#bf5af2', '#ff6fb1', '#5e8bff', '#ffd60a', '#ff8a4c', '#66d4cf', '#a2e04e'];
export const SKINS = ['#8d5a3b', '#f0c8a4', '#5b3a29', '#d9a273', '#f3d2b5', '#7a4a30', '#c68a5e'];
export const HAIRS = ['#17120f', '#3a2416', '#0d0b0a', '#6b4526', '#c79a54', '#241a15'];

/** The crowd wears quieter colors than the race, so the runners stand out. */
export const FANS = [
  { coat: '#5b6b86', legs: '#23262e', skin: SKINS[1], hair: HAIRS[3], cheer: 'up' },
  { coat: '#8a4a45', legs: '#2f3a52', skin: SKINS[0], hair: HAIRS[0], cheer: 'clap' },
  { coat: '#d8d2c6', legs: '#3b3f49', skin: SKINS[5], hair: HAIRS[2], cheer: 'wave' },
  { coat: '#39404f', legs: '#7d6f5c', skin: SKINS[4], hair: HAIRS[4], cheer: 'sign', sign: '#f5f0e2' },
  { coat: '#58735f', legs: '#262a33', skin: SKINS[3], hair: HAIRS[1], cheer: 'up' },
  { coat: '#b98a4a', legs: '#2f3a52', skin: SKINS[2], hair: HAIRS[2], cheer: 'wave' },
  { coat: '#7a6590', legs: '#2a2c34', skin: SKINS[6], hair: HAIRS[5], cheer: 'clap' },
  { coat: '#3e6a7d', legs: '#3b3f49', skin: SKINS[1], hair: HAIRS[1], cheer: 'sign', sign: '#ffd98a' },
];
