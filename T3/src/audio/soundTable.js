export const SOUND_TABLE = {
   'player:fire': { sound: 'fire', volume: 0.6 },
   'player:hit': { sound: (e) => (e.shielded ? 'block' : 'hurt'), volume: 0.9 },
   'key:pickup': { sound: 'keyPickup', volume: 0.7 },
   'enemy:hit': { sound: (e) => `${e.kind}Hit`, positional: true, volume: 1 },
   'enemy:shoot': { sound: (e) => `${e.kind}Shoot`, positional: true, volume: 0.9 },
   'enemy:die': { sound: (e) => `${e.kind}Die`, positional: true, volume: 1 },
   'door:open': { sound: 'door', positional: true, volume: 0.7 },
   'portal:open': { sound: 'portalOpen', positional: true, volume: 1 },
   'portal:close': { sound: 'portalClose', volume: 0.9 },
   'key:placed': { sound: 'keyPlaced', positional: true, volume: 0.8 },
};
