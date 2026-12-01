/** Visible machine interfaces, in plant-local metres and independent of enclosure scale. */
export const PLANT_PIPE_LENGTH = 1.03;
export const PLANT_PIPE_CENTERS = {
  supply: [2.24, .7, .63],
  return: [2.24, .42, -.63],
} satisfies Record<string, [number, number, number]>;
export const PLANT_OUTLETS = {
  supply: [PLANT_PIPE_CENTERS.supply[0] + PLANT_PIPE_LENGTH / 2, .7, .63],
  return: [PLANT_PIPE_CENTERS.return[0] + PLANT_PIPE_LENGTH / 2, .42, -.63],
} satisfies Record<string, [number, number, number]>;
