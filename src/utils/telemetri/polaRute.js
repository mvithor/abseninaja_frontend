// Pola rute (`/siswa/:id`) dari hasil `matchRoutes`, supaya alamat asli (id, token, nama) tidak terkirim.

export const RUTE_TIDAK_DIKENAL = '/tidak-dikenal';

export function polaRute(cocok) {
  if (!cocok?.length || cocok.at(-1).route.path === '*') return RUTE_TIDAK_DIKENAL;
  const pola = cocok.reduce((induk, { route }) => {
    const jalur = route.path;
    if (!jalur) return induk;
    return jalur.startsWith('/') ? jalur : `${induk}/${jalur}`;
  }, '');
  return pola.replace(/\/{2,}/g, '/').replace(/(.)\/$/, '$1') || '/';
}

/** Daftar tertutup pola rute dari susunan rute aplikasi; hanya anggota daftar ini yang boleh dikirim. */
export function daftarPolaRute(rute) {
  const hasil = new Set([RUTE_TIDAK_DIKENAL]);
  const telusuri = (daftar, induk) => (daftar ?? []).forEach((satu) => {
    const rantai = [...induk, { route: satu }];
    hasil.add(polaRute(rantai));
    telusuri(satu.children, rantai);
  });
  telusuri(rute, []);
  return hasil;
}
