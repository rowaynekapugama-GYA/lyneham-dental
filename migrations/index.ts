import * as migration_20261201_034905_initial from './20261201_034905_initial';
import * as migration_20261202_060956_enquiry_cc from './20261202_060956_enquiry_cc';
import * as migration_20261204_031500_gtm_container from './20261204_031500_gtm_container';

export const migrations = [
  {
    up: migration_20261201_034905_initial.up,
    down: migration_20261201_034905_initial.down,
    name: '20261201_034905_initial',
  },
  {
    up: migration_20261202_060956_enquiry_cc.up,
    down: migration_20261202_060956_enquiry_cc.down,
    name: '20261202_060956_enquiry_cc'
  },
  {
    up: migration_20261204_031500_gtm_container.up,
    down: migration_20261204_031500_gtm_container.down,
    name: '20261204_031500_gtm_container'
  },
];
