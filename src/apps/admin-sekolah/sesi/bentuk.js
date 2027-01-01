// PropTypes model halaman Sesi Mengajar (hasil pemetaan di aturan.js), dipakai bersama semua komponennya.
import PropTypes from 'prop-types';

export const bentukSesi = PropTypes.shape({
  sesiId: PropTypes.string.isRequired,
  jamMulai: PropTypes.string,
  jamSelesai: PropTypes.string,
  jamKeAwal: PropTypes.number,
  jamKeAkhir: PropTypes.number,
  kelas: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nama: PropTypes.string, jurusan: PropTypes.string }).isRequired,
  mapel: PropTypes.shape({ id: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nama: PropTypes.string }).isRequired,
  guru: PropTypes.shape({ pegawaiId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), nama: PropTypes.string, alasan: PropTypes.string }),
  status: PropTypes.string.isRequired,
  menungguPengganti: PropTypes.bool,
  hadir: PropTypes.number,
  total: PropTypes.number,
  jurnalTerisi: PropTypes.bool,
  diingatkanPada: PropTypes.string,
  bisaDiingatkan: PropTypes.bool,
  bolehLagiPada: PropTypes.string,
  pengingatAntre: PropTypes.shape({ pada: PropTypes.string }),
  penggantian: PropTypes.shape({
    lengkap: PropTypes.bool.isRequired, pengganti: PropTypes.arrayOf(PropTypes.shape({ nama: PropTypes.string.isRequired })).isRequired,
  }),
});

export const bentukMeta = PropTypes.shape({
  tanggal: PropTypes.string.isRequired,
  hariIni: PropTypes.string.isRequired,
  zona: PropTypes.string.isRequired,
  zonaLabel: PropTypes.string,
  jamServer: PropTypes.string,
  keadaan: PropTypes.oneOf(['ada', 'libur', 'belum_ada_jadwal', 'tanpa_sesi']).isRequired,
  keteranganLibur: PropTypes.string,
  sumber: PropTypes.string,
  diperbaruiPada: PropTypes.string,
  menungguPengganti: PropTypes.number,
  jeda: PropTypes.arrayOf(PropTypes.shape({ nama: PropTypes.string, jamMulai: PropTypes.string, jamSelesai: PropTypes.string })),
});

/** Hasil `pesanGalatSesi`. */
export const bentukGalat = PropTypes.shape({
  pesan: PropTypes.string.isRequired,
  status: PropTypes.number,
  bisaUlang: PropTypes.bool,
  belumTersedia: PropTypes.bool,
  tanpaSemester: PropTypes.bool,
});
