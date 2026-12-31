import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import PemilihTanggal from 'src/components/forms/pemilih/PemilihTanggal';
import PemilihJam from 'src/components/forms/pemilih/PemilihJam';
import { hmKeTanggal, jamKeHM } from 'src/components/forms/pemilih/formatPemilih';
import { formatTanggalYMD, parseTanggalYMD } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { hariIniSekolah } from 'src/utils/waktuSekolah';
import DialogWaka from '../../tampilan/DialogWaka.jsx';
import { jamTitik, namaHari, tambahHari, tglTampil } from '../../deadline/aturanTenggat.js';
import { GalatDialog, PratinjauBatas, TombolCepat } from '../../deadline/IsianTenggat.jsx';
import { urlSetujui } from './antreanBukaKunci.js';
import IkhtisarPermintaan from './IkhtisarPermintaan.jsx';
import { useKeputusan } from './useKeputusan';
import '../../deadline/tenggat.css';
import './bukaKunci.css';

const HARI_BAWAAN = 3;
const CEPAT = [[1, 'Besok'], [HARI_BAWAAN, '3 hari'], [7, '1 minggu']];
const CATATAN_SETUJU_MAKS = 255;

// Menyetujui satu permintaan = membuka kunci dokumennya sampai batas waktu yang dipilih Waka. `target` = butir antrean.
const DialogSetujui = ({ target, semester, timezone, onClose, onSelesai, onDitutup }) => {
  const zonaSekolah = useSchoolTimezone();
  const zona = timezone || zonaSekolah;
  const hariIni = hariIniSekolah(zona);
  const [tanggalIsian, setTanggal] = useState(() => parseTanggalYMD(tambahHari(hariIni, HARI_BAWAAN)));
  const [jam, setJam] = useState('23:59');
  const [catatan, setCatatan] = useState('');
  // Referensi Date stabil antar render selama jamnya sama (MUI membandingkan prop value dengan ===).
  const jamBatas = useMemo(() => hmKeTanggal(jam), [jam]);
  const hariIniTanggal = useMemo(() => parseTanggalYMD(hariIni), [hariIni]);

  const tanggal = formatTanggalYMD(tanggalIsian);
  const sah = Boolean(tanggal && jam && tanggal >= hariIni);

  const { kirim, galat, sibuk } = useKeputusan({
    url: urlSetujui(target.id),
    pesanSukses: 'Permintaan disetujui, akses unggah dibuka',
    // `onSelesai(judul, teks)`: dasbor Waka hanya memakai judulnya.
    onSelesai: () => onSelesai('Permintaan disetujui', `${target.guru?.nama || 'Guru'} bisa mengunggah sampai ${tglTampil(tanggal)}.`),
    onDitutup,
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    if (sah) kirim({ tanggal_batas: tanggal, jam_batas: jam, alasan: catatan.trim() || null });
  };

  const pratinjau = sah
    ? {
      awas: false,
      sebelum: 'Guru bisa mengunggah sampai ',
      tebal: `${namaHari(tanggal)}, ${tglTampil(tanggal)} pukul ${jamTitik(jam)}`,
      sesudah: '. Unggahan tetap ditandai Terlambat.',
    }
    : { awas: true, sebelum: 'Isi tanggal hari ini atau sesudahnya, beserta jamnya.' };

  return (
    <DialogWaka
      buka garis lebar={560} sibuk={sibuk} onTutup={onClose} kelas="wk-tg wk-bk"
      judul="Setujui buka kunci" sub={semester && `Semester ${semester}`}
      kaki={(
        <>
          <button type="button" className="dabt lunak" data-tutup onClick={onClose} disabled={sibuk}>Batal</button>
          <button type="submit" form="bk-setuju" className="dabt utama" disabled={!sah || sibuk}>
            {sibuk ? 'Menyimpan...' : 'Setujui'}
          </button>
        </>
      )}
    >
      <IkhtisarPermintaan butir={target} timezone={zona} />
      <form id="bk-setuju" className="tg-form" onSubmit={handleSubmit}>
        <div className="tg-bg" role="group" aria-labelledby="bk-h">
          <h3 id="bk-h">Dibuka sampai</h3>
          <div className="tg-2">
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="bk-tgl">Tanggal</label>
              <PemilihTanggal id="bk-tgl" name="tanggal_batas" value={tanggalIsian} onChange={setTanggal} minDate={hariIniTanggal} />
            </div>
            <div className="tg-fl wk-isian">
              <label className="tg-lb" htmlFor="bk-jam">Jam (waktu sekolah)</label>
              <PemilihJam id="bk-jam" name="jam_batas" value={jamBatas} onChange={(nilai) => setJam(jamKeHM(nilai) ?? '')} />
            </div>
          </div>
          <TombolCepat
            opsi={CEPAT}
            terpilih={CEPAT.find(([n]) => tambahHari(hariIni, n) === tanggal)?.[0] ?? null}
            onPilih={(n) => setTanggal(parseTanggalYMD(tambahHari(hariIni, n)))}
          />
          <PratinjauBatas isi={pratinjau} />
        </div>
        <div className="tg-bg">
          <h3><label htmlFor="bk-cat">Catatan</label> <small>opsional</small></h3>
          <textarea
            id="bk-cat" className="txa" rows={2} maxLength={CATATAN_SETUJU_MAKS} value={catatan}
            onChange={(e) => setCatatan(e.target.value)} placeholder="Contoh: guru sakit saat batas pengumpulan"
          />
        </div>
        <GalatDialog pesan={galat} />
      </form>
    </DialogWaka>
  );
};

DialogSetujui.propTypes = {
  target: PropTypes.shape({
    id: PropTypes.string.isRequired,
    alasan: PropTypes.string,
    guru: PropTypes.object,
    mapel: PropTypes.object,
    kelas: PropTypes.object,
    jenis: PropTypes.object,
    dokumen: PropTypes.object,
  }).isRequired,
  semester: PropTypes.string,
  timezone: PropTypes.string,
  onClose: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onDitutup: PropTypes.func.isRequired,
};

export default DialogSetujui;
