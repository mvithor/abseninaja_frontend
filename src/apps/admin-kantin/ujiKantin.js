// Tiruan bersama uji sambungan layar kantin. Hanya diimpor berkas *.test.js sehingga tidak ikut bundel.
import { cariSemua } from '../../utils/ujiKomponen.js';

export const TIRUAN_KANTIN = Object.freeze({
  '^react-router-dom$': `
    export const useOutletContext = () => globalThis.__uji.outlet;
    export const useNavigate = () => () => {};
  `,
  // Semua permintaan diteruskan ke `__uji.http` supaya metode, alamat, dan muatannya dapat diperiksa.
  '(^|/)axiosInstance$': `
    const kirim = (metode) => (url, data, opsi) => globalThis.__uji.http({ metode, url, data, ...opsi });
    export default {
      get: (url, opsi) => globalThis.__uji.http({ metode: 'get', url, params: opsi?.params }),
      post: kirim('post'), put: kirim('put'), patch: kirim('patch'), delete: kirim('delete'),
    };
  `,
  'useDebouncedValue$': 'export default (v) => v;',
  '^socket\\.io-client$': `
    export const io = () => ({
      on: () => {},
      emit: () => {},
      removeAllListeners: () => {},
      disconnect: () => {},
    });
  `,
  'TablePaginationActions$': 'export default function TablePaginationActions() { return null; }',
  'IsianTanggalString$': 'export default function IsianTanggalString() { return null; }',
});

/** Meniru urutan panggilan TanStack: onMutate, mutationFn, onSuccess atau onError, lalu onSettled. */
export const mutasiTiruan = (opsi) => ({
  isPending: false,
  mutate: (variabel) => {
    let konteks;
    Promise.resolve(opsi.onMutate?.(variabel))
      .then((isi) => { konteks = isi; return opsi.mutationFn(variabel); })
      .then(
        (hasil) => opsi.onSuccess?.(hasil, variabel, konteks),
        (galat) => opsi.onError?.(galat, variabel, konteks),
      )
      .finally(() => opsi.onSettled?.());
  },
});

/** Menunggu seluruh jawaban tiruan yang sedang berjalan selesai diproses. */
export const tunggu = () => new Promise((selesai) => { setTimeout(selesai, 0); });

export const satu = (r, nama) => cariSemua(r.render(), (_el, n) => n === nama)[0];
export const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

export const tombol = (r, teks) => cariSemua(
  r.render(),
  (el, n) => n === 'Button' && [].concat(el.props.children).includes(teks),
)[0];

export const isian = (r, id) => cariSemua(r.render(), (el) => el.props.id === id && el.props.onChange)[0];

export const ketik = (r, id, value) => isian(r, id).props.onChange({ target: { value } });

export const kirimFormulir = (r) => cariSemua(r.render(), (el) => el.props.component === 'form')[0]
  .props.onSubmit({ preventDefault: () => {} });
