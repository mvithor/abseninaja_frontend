/** Tiruan bersama uji kop surat (klien HTTP dan canvas). Hanya dipakai berkas `*.test.js`, tidak ikut bundel. */

// PNG 1x1 sungguhan, supaya jsPDF asli dapat menempelnya.
export const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';

/** Klien yang menjawab satu bentuk kop dan mencatat alamat yang diminta. */
export const klienKop = (data) => {
  const klien = {
    diminta: [],
    get: async (jalur) => { klien.diminta.push(jalur); return { data: { success: true, data } }; },
  };
  return klien;
};

/** Canvas tiruan: tiap huruf selebar 10 piksel; mencatat teks, arahnya, dan logo yang digambar. */
export const kanvasTiruan = () => {
  const tulisan = [];
  const logo = [];
  const ctx = {
    measureText: (teks) => ({ width: teks.length * 10 }),
    fillText(teks) { tulisan.push({ teks, arah: this.direction }); },
    fillRect() {},
    drawImage: (...a) => logo.push(a),
  };
  return { tulisan, logo, getContext: () => ctx, toDataURL: () => LOGO };
};

export const lingkunganKanvas = (kanvas) => ({
  buatKanvas: () => kanvas,
  muatGambar: async () => ({ width: 100, height: 100 }),
});
