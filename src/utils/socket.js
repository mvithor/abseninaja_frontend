// Soket WhatsApp. TIDAK tersambung saat modul dimuat (`autoConnect: false`): `pakaiSoket` menyambungnya untuk konsumen aktif
// dan memutusnya saat konsumen terakhir lepas atau sesi berakhir (`utils/soketSesi.js`). Lihat `soketKonsumen.js`.
import { io } from 'socket.io-client'
import { logDev } from './konsolDev.js'
import { buatPengelolaSoket, opsiSoket } from './soketKonsumen.js'
import { daftarkanPemutusSoket } from './soketSesi.js'

const konfigurasi = opsiSoket(import.meta.env)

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

/**
 * Memasang pendengar satu konsumen (nama peristiwa ke fungsi) dan menyambung soket bila ini konsumen pertama.
 * @returns {() => void} pelepas; dipanggil saat konsumen dilepas
 */
export const pakaiSoket = (pendengar) => pengelola.pakai(pendengar)
export const putuskanSoket = () => pengelola.putuskanSemua()
