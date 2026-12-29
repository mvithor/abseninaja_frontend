// Soket WhatsApp. TIDAK tersambung saat modul dimuat (`autoConnect: false`): `pakaiSoket` menyambungnya untuk konsumen aktif
// dan memutusnya saat konsumen terakhir lepas atau sesi berakhir (`utils/soketSesi.js`). Lihat `soketKonsumen.js`.
import { io } from 'socket.io-client'
import { store } from '../store/Store.js'
import { daftarkanPendengarGenerasi } from './cacheSesi.js'
import { logDev } from './konsolDev.js'
import { buatPengelolaSoket, opsiSoket } from './soketKonsumen.js'
import { daftarkanPemutusSoket } from './soketSesi.js'

// Token dibaca saat menyambung (bukan saat modul dimuat), jadi sambung ulang selalu membawa token sesi yang berlaku.
const ambilToken = () => store.getState().user.accessToken
const konfigurasi = opsiSoket(import.meta.env, ambilToken)

const pengelola = buatPengelolaSoket(
  () => io(konfigurasi.url, konfigurasi.opsi),
  (soket) => {
    soket.on('connect', () => logDev.info('[socket] connected', soket.id))
    soket.on('connect_error', (err) => logDev.error('[socket] connect_error', err.message))
    soket.io.on('reconnect_attempt', (n) => logDev.warn('[socket] reconnect_attempt', n))
  },
)

// Sesi berakhir: pendengar konsumen dilepas dan soket diputus tanpa menunggu layarnya dilepas.
daftarkanPemutusSoket(() => pengelola.putuskanSemua())
// Sekolah atau persona berganti pada akun yang sama hanya menaikkan generasi sesi. Ruang soket di server terikat token saat
// menyambung, jadi soket lama diputus; layar yang masih terpasang memasang pendengarnya lagi dan tersambung dengan token baru.
daftarkanPendengarGenerasi(() => pengelola.putuskanSemua())

/**
 * Memasang pendengar satu konsumen (nama peristiwa ke fungsi) dan menyambung soket bila ini konsumen pertama.
 * Tanpa sesi masuk tidak ada yang dipasang atau disambungkan.
 * @returns {() => void} pelepas; dipanggil saat konsumen dilepas
 */
export const pakaiSoket = (pendengar) => (ambilToken() ? pengelola.pakai(pendengar) : () => {})
/** Menyambungkan lagi soket yang ditolak atau diputus server, bila ada konsumen aktif. Lihat `soketKonsumen.js`. */
export const sambungkanLagi = () => pengelola.sambungkanLagi()
export const putuskanSoket = () => pengelola.putuskanSemua()
