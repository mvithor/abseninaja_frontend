import { UNGU_TUA } from 'src/components/glass/gayaDasbor';

// Warna nada status [teks, latar] untuk mode terang. Mode gelap memakai teks putih di atas teks berwarna 38%.
export const WARNA = {
  sukses: ['#2B8A3E', '#EBFBEE'],
  peringatan: ['#C25E00', '#FFF4E6'],
  info: ['#1864AB', '#E7F5FF'],
  galat: ['#C92A2A', '#FFF5F5'],
  ungu: ['#5F3DC4', '#F3F0FF'],
  primer: [UNGU_TUA, '#EEEEFF'],
  netral: ['#5C6784', '#EEF0F6'],
};

export const warnaNada = (nada) => WARNA[nada] || WARNA.netral;
