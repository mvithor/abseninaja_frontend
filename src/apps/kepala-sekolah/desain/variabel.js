// Variabel CSS rancangan (--m500, --t9, ...) diisi dari token desain, supaya gaya rancangan bisa dipakai apa adanya.
import {
  BAYANGAN_MENU, GARIS_HALUS, GRADASI_MEREK, GRADASI_MEREK_HOVER, LATAR_GELAP_DIALOG, MEREK, PERMUKAAN, RADIUS, STATUS,
  STATUS_LATAR, STATUS_TEKS, TEMBUS, TINTA,
} from '../../../theme/admin/token.js';

export const VARIABEL = Object.freeze({
  ...Object.fromEntries(Object.entries(MEREK).map(([tingkat, warna]) => [`--m${tingkat}`, warna])),
  '--t9': TINTA[900], '--t7': TINTA[700], '--t5': TINTA[500], '--t4': PERMUKAAN.garisKontrol, '--gr': PERMUKAAN.garis,
  '--kb': PERMUKAAN.kabut, '--pn': PERMUKAAN.penanda, '--kp': PERMUKAAN.kertas, '--garis-halus': GARIS_HALUS,
  '--hadir': STATUS.hadir, '--sakit': STATUS.sakit, '--izin': STATUS.izin, '--alpa': STATUS.alpa,
  '--telat': STATUS.terlambat, '--terlambat': STATUS.terlambat,
  ...Object.fromEntries(Object.keys(STATUS_LATAR).flatMap((k) => [[`--${k}-l`, STATUS_LATAR[k]], [`--${k}-t`, STATUS_TEKS[k]]])),
  '--g-merek': GRADASI_MEREK, '--g-hover': GRADASI_MEREK_HOVER, '--sh-menu': BAYANGAN_MENU, '--scrim': LATAR_GELAP_DIALOG,
  '--bayang-tipis': TEMBUS.bayangTipis, '--bayang': TEMBUS.bayang, '--kp-pudar': TEMBUS.kertasPudar,
  '--merek-kabur': TEMBUS.merekKabur, '--merek-samar': TEMBUS.merekSamar,
  '--r-tag': `${RADIUS.tag}px`, '--r-btn': `${RADIUS.tombol}px`, '--dur': '140ms', '--sab': '0px',
});
