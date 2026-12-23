// Pemilih semester (tombol dan dialog "Pilih semester") dan tingkat (kelompok radio). Daftar dari server; angka pekan pada kartu
// hanya untuk semester yang sedang terbuka, karena angka semester lain butuh satu permintaan tiap semester.
import PropTypes from 'prop-types';
import { useState } from 'react';
import {
  TEKS_STATUS_SEMESTER, angkaTampil, rentangSemesterSingkat, rentangTanggal, statusSemester,
} from '../../aturanLaporanKalender';
import DialogLaporan from '../DialogLaporan';
import IkonLaporan from '../IkonLaporan';
import { geserRadio } from './papanKetik';
import TagKalender from './TagKalender';

const TAG_STATUS = Object.freeze({
  aktif: { jenis: 'w', ikon: 'clock' },
  belum: { jenis: 'b', ikon: 'clock' },
  selesai: { jenis: 'i', ikon: 'okc' },
});
const tagStatus = (status) => ({ ...TAG_STATUS[status], teks: TEKS_STATUS_SEMESTER[status] });

const rentangKartu = (s) => (s.mulai && s.selesai ? rentangTanggal(s.mulai, s.selesai) : 'Tanggal belum diatur');

const KartuSemester = ({ semester, dipilih, hariIni, angka, onPilih }) => (
  <button
    type="button"
    className="lk-yc"
    role="radio"
    aria-checked={dipilih}
    tabIndex={dipilih ? 0 : -1}
    data-semester={semester.id}
    onClick={() => onPilih(semester.id)}
  >
    <span className="lk-yt">
      <span className="lk-yn">
        <b>{semester.label.split(' ')[0]}</b>
        {dipilih && <span className="lk-yk"><IkonLaporan nama="chk" s={16} w={3} /><i className="vh">Dipilih</i></span>}
      </span>
      <TagKalender tag={tagStatus(statusSemester(semester, hariIni))} />
    </span>
    <span className="lk-yd">{rentangKartu(semester)}</span>
    <span className="lk-ys">
      <span><small>Pekan efektif</small><b>{dipilih ? angkaTampil(angka.pekanEfektif) : '-'}</b></span>
      <span><small>Hari efektif</small><b>{dipilih ? angkaTampil(angka.hariEfektif) : '-'}</b></span>
    </span>
  </button>
);

KartuSemester.propTypes = {
  semester: PropTypes.shape({ id: PropTypes.string, label: PropTypes.string, mulai: PropTypes.string, selesai: PropTypes.string }).isRequired,
  dipilih: PropTypes.bool.isRequired,
  hariIni: PropTypes.string,
  angka: PropTypes.shape({ pekanEfektif: PropTypes.number, hariEfektif: PropTypes.number }).isRequired,
  onPilih: PropTypes.func.isRequired,
};

const TombolSemester = ({ semester, hariIni, onBuka, terbuka }) => (
  <div className="lk-cw">
    <span className="lk-cl">Semester</span>
    <button type="button" className="lk-sb" id="lk-sem" aria-haspopup="dialog" aria-expanded={terbuka} onClick={onBuka}>
      <span className="lk-si"><IkonLaporan nama="cal" s={20} w={1.8} /></span>
      <span className="lk-sx">
        <b>{semester.label}</b>
        <small>
          {`${TEKS_STATUS_SEMESTER[statusSemester(semester, hariIni)]}${semester.mulai && semester.selesai ? ` · ${rentangSemesterSingkat(semester.mulai, semester.selesai)}` : ''}`}
        </small>
      </span>
      <IkonLaporan nama="chev" s={18} w={2} />
    </button>
  </div>
);

TombolSemester.propTypes = {
  semester: PropTypes.shape({ label: PropTypes.string, mulai: PropTypes.string, selesai: PropTypes.string }).isRequired,
  hariIni: PropTypes.string,
  onBuka: PropTypes.func.isRequired,
  terbuka: PropTypes.bool.isRequired,
};

const KontrolKalender = ({
  semester, kelompok, hariIni, angka, tingkat, tingkatId, tanpaTingkat = false, onSemester, onTingkat,
}) => {
  const [buka, setBuka] = useState(false);
  const pilihSemester = (id) => {
    setBuka(false);
    onSemester(id);
  };
  return (
    <div className="lk-ctl">
      {semester && <TombolSemester semester={semester} hariIni={hariIni} terbuka={buka} onBuka={() => setBuka(true)} />}
      {!tanpaTingkat && (
        <div className="lk-cw">
          <span className="lk-cl" id="lk-tl">Tingkat</span>
          <div className="lk-sg" role="radiogroup" aria-labelledby="lk-tl" onKeyDown={geserRadio}>
            {[{ id: null, nama: 'Semua tingkat' }, ...tingkat].map((t) => (
              <button
                key={t.id ?? 'semua'}
                type="button"
                role="radio"
                aria-checked={tingkatId === t.id}
                tabIndex={tingkatId === t.id ? 0 : -1}
                onClick={() => onTingkat(t.id)}
              >
                {t.nama}
              </button>
            ))}
          </div>
        </div>
      )}
      {buka && (
        <DialogLaporan
          buka
          onTutup={() => setBuka(false)}
          judul="Pilih semester"
          keterangan="Semester yang punya kalender. Semester aktif ada di paling atas."
          lebar={680}
          kelasIsi="lk-dlg"
          kaki={(
            <>
              <span className="lk-fh">Semester berikutnya muncul setelah kalendernya diatur.</span>
              <button type="button" className="btn" onClick={() => setBuka(false)}>Tutup</button>
            </>
          )}
        >
          {kelompok.map((g) => (
            <section className="lk-yr" key={g.tahunAjaran} aria-label={`Tahun ajaran ${g.tahunAjaran}`}>
              <h3>{`Tahun ajaran ${g.tahunAjaran}`}</h3>
              <div className="lk-ygr" role="radiogroup" aria-label={`Semester tahun ajaran ${g.tahunAjaran}`} onKeyDown={geserRadio}>
                {g.semester.map((s) => (
                  <KartuSemester key={s.id} semester={s} dipilih={s.id === semester?.id} hariIni={hariIni} angka={angka} onPilih={pilihSemester} />
                ))}
              </div>
            </section>
          ))}
        </DialogLaporan>
      )}
    </div>
  );
};

KontrolKalender.propTypes = {
  semester: PropTypes.shape({ id: PropTypes.string, label: PropTypes.string }),
  kelompok: PropTypes.arrayOf(PropTypes.shape({ tahunAjaran: PropTypes.string, semester: PropTypes.array })).isRequired,
  hariIni: PropTypes.string,
  angka: PropTypes.shape({ pekanEfektif: PropTypes.number, hariEfektif: PropTypes.number }).isRequired,
  tingkat: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.number, nama: PropTypes.string })).isRequired,
  tingkatId: PropTypes.number,
  tanpaTingkat: PropTypes.bool,
  onSemester: PropTypes.func.isRequired,
  onTingkat: PropTypes.func.isRequired,
};

export default KontrolKalender;
