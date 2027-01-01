// EXTRA 22: the masks for voice messages. A mask is only a recipe: pitch, speed
// and the kind of computer voice. No recording of a person exists anywhere.
export const MASKS = {
  baron: { name: 'The Baron', text: 'Deep and slow', pitch: 0.3, rate: 0.86, want: 'man' },
  courier: { name: 'The Courier', text: 'Calm and clear', pitch: 1, rate: 1, want: 'woman' },
  doll: { name: 'The Doll', text: 'High and strange', pitch: 1.9, rate: 1.06, want: 'woman' },
  machine: { name: 'The Machine', text: 'Flat, like a computer', pitch: 0.05, rate: 1.04, want: 'man' },
  professor: { name: 'The Professor', text: 'Older, takes his time', pitch: 0.72, rate: 0.78, want: 'man' },
  runner: { name: 'The Runner', text: 'Fast and out of breath', pitch: 1.3, rate: 1.42, want: 'woman' },
};
export const PLACES = { none: 'Silence', radio: 'Old radio', rain: 'Rain on a window', train: 'Night train' };
export const MAX_VOICE = 600;
