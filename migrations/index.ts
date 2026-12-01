import * as migration_20261201_034905_initial from './20261201_034905_initial';

export const migrations = [
  {
    up: migration_20261201_034905_initial.up,
    down: migration_20261201_034905_initial.down,
    name: '20261201_034905_initial'
  },
];
