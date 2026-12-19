export const levels = [
  {
    name: 'Pine Valley',
    grade: 'Easy',
    length: 2000,
    width: 20,
    count: 8,
    min: 40,
    max: 70,
    bend: 0.18,
    period: 105,
    change: 0,
  },
  {
    name: 'Skyline Run',
    grade: 'Medium',
    length: 4000,
    width: 18,
    count: 15,
    min: 60,
    max: 100,
    bend: 0.29,
    period: 78,
    change: 0.09,
  },
  {
    name: 'Summit Pass',
    grade: 'Hard',
    length: 6000,
    width: 16,
    count: 24,
    min: 80,
    max: 140,
    bend: 0.36,
    period: 61,
    change: 0.23,
  },
];
export const cars = {
  sport: { name: 'Apex GT', class: 'Sports', top: 264, power: 10, handling: 9, brake: 17, grip: 12 },
  muscle: { name: 'Torque V8', class: 'Muscle', top: 275, power: 11, handling: 7, brake: 15, grip: 10 },
  super: { name: 'Corsa S', class: 'Supercar', top: 312, power: 12, handling: 8, brake: 19, grip: 13 },
  rally: { name: 'Stage R', class: 'Rally', top: 239, power: 10.5, handling: 10, brake: 18, grip: 14 },
  suv: { name: 'Atlas X', class: 'SUV', top: 221, power: 8, handling: 6, brake: 14, grip: 9 },
};
export const step = 1 / 120;
export const laneX = (level, i) => ((i - 1.5) * (level.width - 1)) / 4;
