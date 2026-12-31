import { IconCheck, IconCirclePlus, IconCircleX, IconClock, IconFileText, IconInfoCircle } from '@tabler/icons-react';

export const GAYA_STATUS = Object.freeze({
  hadir: { kelas: 'hadir', Ikon: IconCheck },
  telat: { kelas: 'telat', Ikon: IconClock },
  izin: { kelas: 'izin', Ikon: IconFileText },
  sakit: { kelas: 'sakit', Ikon: IconCirclePlus },
  tk: { kelas: 'alpa', Ikon: IconCircleX },
  lain: { kelas: '', Ikon: IconInfoCircle },
  libur: { kelas: '', Ikon: IconInfoCircle },
});
