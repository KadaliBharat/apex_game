/**
 * Specifications for 6 distinct sports car classes populating the starting grid
 * and ready for Garage selection & Phase 2 Rapier3D physics tuning.
 */

export const SPORTS_CARS = Object.freeze([
  {
    id: 'apex-gtr',
    name: 'Apex GT-R',
    classLabel: 'GT3 PROTOTYPE',
    defaultColor: 0xd91c2b,
    wingStyle: 'gt-swan',
    exhaustCount: 4,
    length: 4.45,
    width: 1.96,
    wheelScale: 1.0,
    maxSpeedMs: 74,
    accelRate: 24,
  },
  {
    id: 'veloce-v8',
    name: 'Veloce V8',
    classLabel: 'EURO TOURING',
    defaultColor: 0x1d4ed8,
    wingStyle: 'lip',
    exhaustCount: 2,
    length: 4.35,
    width: 1.92,
    wheelScale: 0.98,
    maxSpeedMs: 71,
    accelRate: 23,
  },
  {
    id: 'solaris-spyder',
    name: 'Solaris Spyder',
    classLabel: 'TRACK COUPÉ',
    defaultColor: 0xd97706,
    wingStyle: 'gt-low',
    exhaustCount: 4,
    length: 4.3,
    width: 1.94,
    wheelScale: 0.96,
    maxSpeedMs: 73,
    accelRate: 25,
  },
  {
    id: 'kuro-rs',
    name: 'Kuro RS',
    classLabel: 'BRG ENDURANCE',
    defaultColor: 0x15803d,
    wingStyle: 'gt-swan',
    exhaustCount: 2,
    length: 4.4,
    width: 1.94,
    wheelScale: 1.0,
    maxSpeedMs: 72,
    accelRate: 23.5,
  },
  {
    id: 'aerox-proto',
    name: 'Aero-X LMP',
    classLabel: 'HYPER PRO',
    defaultColor: 0x6d28d9,
    wingStyle: 'gt-tall',
    exhaustCount: 2,
    length: 4.55,
    width: 2.02,
    wheelScale: 1.02,
    maxSpeedMs: 76,
    accelRate: 25.5,
  },
  {
    id: 'titan-cup',
    name: 'Titan Cup GT',
    classLabel: 'CLUBSPORT',
    defaultColor: 0xea580c,
    wingStyle: 'gt-low',
    exhaustCount: 4,
    length: 4.36,
    width: 1.95,
    wheelScale: 1.0,
    maxSpeedMs: 72.5,
    accelRate: 24,
  },
]);

export const PAINT_SWATCHES = Object.freeze([
  { id: 'crimson', label: 'Apex Crimson', hex: 0xd91c2b },
  { id: 'cobalt', label: 'Le Mans Blue', hex: 0x1d4ed8 },
  { id: 'amber', label: 'Solaris Gold', hex: 0xd97706 },
  { id: 'emerald', label: 'British Green', hex: 0x15803d },
  { id: 'silver', label: 'Titanium Silver', hex: 0x94a3b8 },
  { id: 'obsidian', label: 'Carbon Black', hex: 0x181c24 },
]);

export function getCarSpec(carId) {
  return SPORTS_CARS.find((c) => c.id === carId) || SPORTS_CARS[0];
}
