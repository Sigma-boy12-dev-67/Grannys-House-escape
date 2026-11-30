// Shared layout constants for the house.
// Floors are indexed 0..4 in code (0 = ground). The player sees them as Floor 1..5.
// Layout of every floor: 5 rooms in a row along X, each 10 wide (X) and 20 deep (Z).

export const FLOORS = 5;
export const ROOMS = 5;
export const ROOM_W = 10;
export const ROOM_D = 20;
export const FLOOR_H = 4;
export const SLAB_T = 0.3;
export const WALL_T = 0.3;
export const WALL_H = FLOOR_H - SLAB_T;
export const HOUSE_W = ROOMS * ROOM_W;

export const DOOR_W = 2.6;
export const DOOR_H = 2.7;
// Z centre of the doorway in the wall at x = k * ROOM_W (k = 1..4)
export const DOOR_Z = { 1: 13, 2: 5, 3: 15, 4: 5 };

// A staircase goes from floor `from` down to `from - 1`, inside room `room`.
export const STAIRS = [
  { from: 4, room: 4 },
  { from: 3, room: 0 },
  { from: 2, room: 4 },
  { from: 1, room: 0 }
];
// Ramp footprint relative to the room: starts dx from the room's left edge.
export const STAIR = { dx: 2, len: 6, z0: 17, z1: 19.4, steps: 20 };

// Front door in the south wall of the ground floor, room 2 (the hall)
export const FRONT_DOOR = { x0: 23.7, x1: 26.3 };

export const floorY = (f) => f * FLOOR_H;

export const ROOM_NAMES = [
  ['Garage', 'Kitchen', 'Entrance Hall', 'Dining Room', 'Pantry'],
  ['Stair Hall', 'Bathroom', 'Bedroom', 'Laundry', 'Cold Room'],
  ['Sewing Room', 'Dusty Study', 'Music Room', 'Linen Room', 'Playroom'],
  ['Library', 'Gallery', 'Guest Room', 'Portrait Hall', 'Sitting Room'],
  ['Attic Bedroom', 'Nursery', 'Master Bedroom', 'Study', 'Storage']
];

export const PLAYER_START = { x: 25, z: 11, floor: 4 };
// Granny starts on the ground floor, in the far room
export const GRANNY_START = { x: 45, z: 10, floor: 0 };
